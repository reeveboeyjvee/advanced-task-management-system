import { isBefore } from 'date-fns';
import { formatDateOnly, parseDateOnly } from '../../utils/dateUtils';
import { useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import type {
    Task,
    TaskPriority,
    TaskStatus,
    TaskRecurrence,
    TaskDependency,
} from '../../types/task';
import {
    getTaskScheduleConflicts,
    getDependentTaskScheduleConflicts,
    shiftTaskScheduleToStart,
    type TaskScheduleDates,
} from '../../logic/dependencyRules';
import type { Project } from '../../types/project';
import type { CreateTaskInput } from '../../api/taskApi';
import type { Section } from '../../types/section';
import { useAuth } from '../../hooks/useAuth';
import {
    clearFormDraft,
    getFormDraftKey,
    readFormDraft,
    saveFormDraft,
} from '../../utils/formDraft';
import { getUsers } from '../../api/userApi';
import type { UserProfile } from '../../types/user';
import TagSelect from './TagSelect';
import { getTaskTagIds } from '../../api/tagApi';

export type TaskFormSubmitData = CreateTaskInput & { tagIds: string[] };

interface TaskFormProps {
    task?: Task | null;
    initialProjectId?: string | null;
    projects: Project[];
    sections: Section[];
    tasks: Task[];
    dependencies: TaskDependency[];
    onRescheduleTask: (taskId: string, dates: TaskScheduleDates) => Promise<boolean>;
    onSubmit: (task: TaskFormSubmitData) => Promise<boolean>;
    onCancel: () => void;
    children?: ReactNode;
}

interface TaskFormValues {
    projectId: string;
    sectionId: string;
    assigneeId: string;
    title: string;
    description: string;
    priority: TaskPriority;
    status: TaskStatus;
    startDate: string;
    dueDate: string;
    recurrence: TaskRecurrence | '';

    // Store the IDs of tags selected for this task.
    // Optional so older saved drafts remain valid.
    tagIds?: string[];
}

function isTaskFormValues(value: unknown): value is TaskFormValues {
    if (typeof value !== 'object' || value === null) return false;

    const formValues = value as Partial<TaskFormValues>;
    return (
        typeof formValues.projectId === 'string' &&
        typeof formValues.sectionId === 'string' &&
        typeof formValues.assigneeId === 'string' &&
        typeof formValues.title === 'string' &&
        typeof formValues.description === 'string' &&
        ['Low', 'Medium', 'High', 'Urgent'].includes(formValues.priority ?? '') &&
        ['Backlog', 'To Do', 'In Progress', 'In Review', 'Done'].includes(
            formValues.status ?? '',
        ) &&
        typeof formValues.startDate === 'string' &&
        typeof formValues.dueDate === 'string' &&
        (formValues.tagIds === undefined ||
            (Array.isArray(formValues.tagIds) &&
                formValues.tagIds.every((id) => typeof id === 'string')))
    );
}

function getTaskFormValues(task?: Task | null, initialProjectId?: string | null): TaskFormValues {
    return {
        projectId: task?.project_id ?? initialProjectId ?? '',
        sectionId: task?.section_id ?? '',
        assigneeId: task?.assignee_id ?? '',
        title: task?.title ?? '',
        description: task?.description ?? '',
        priority: task?.priority ?? 'Medium',
        status: task?.status ?? 'To Do',
        startDate: task?.start_date ?? '',
        dueDate: task?.due_date ?? '',
        recurrence: task?.recurrence ?? '',
    };
}

export default function TaskForm({
    task,
    initialProjectId,
    projects,
    sections,
    tasks,
    dependencies,
    onRescheduleTask,
    onSubmit,
    onCancel,
    children,
}: TaskFormProps) {
    const { user } = useAuth();
    const draftKey = getFormDraftKey(user?.id ?? 'anonymous', 'task', task?.id);
    const [formValues, setFormValues] = useState(() =>
        readFormDraft(draftKey, getTaskFormValues(task, initialProjectId), isTaskFormValues),
    );

    const [error, setError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [isCreating, setIsCreating] = useState(false);
    const [reschedulingTaskIds, setReschedulingTaskIds] = useState<Set<string>>(() => new Set());
    const [scheduleActionError, setScheduleActionError] = useState<string | null>(null);

    // Check whether this task starts before any prerequisite task is due.
    const scheduleConflicts = task
        ? getTaskScheduleConflicts(task.id, formValues.startDate, tasks, dependencies)
        : [];

    // Check whether changing this task's due date affects dependent tasks.
    const dependentScheduleConflicts = task
        ? getDependentTaskScheduleConflicts(task.id, formValues.dueDate, tasks, dependencies)
        : [];

    // Store the registered user profiles available for task assignment.
    const [users, setUsers] = useState<UserProfile[]>([]);

    // Track whether user profiles are still being retrieved.
    const [isLoadingUsers, setIsLoadingUsers] = useState<boolean>(true);

    // Store an error if retrieving user profiles fails.
    const [userLoadError, setUserLoadError] = useState<string | null>(null);

    // Retrieve registered users when the task form is opened.
    useEffect(() => {
        let isActive = true;

        async function loadUsers() {
            try {
                const userProfiles = await getUsers(); // Retrieves registered profiles from Supabase.
                if (isActive) {
                    setUsers(userProfiles); // Stores the retrieved profiles.
                }
            } catch (error) {
                if (isActive) {
                    setUserLoadError('Unable to load registered users.');
                    console.error('Unable to load users:', error);
                }
            } finally {
                if (isActive) {
                    // To stop the loading indicator whether the request succeeds or fails.
                    setIsLoadingUsers(false);
                }
            }
        }

        loadUsers();

        // Prevent state updates if the form is closed before loading finishes.
        return () => {
            isActive = false;
        };
    }, []);

    // Retrieve previously assigned tags when editing an existing task.
    useEffect(() => {
        if (!task) return;

        const taskId = task.id;
        let isActive = true;

        async function loadTaskTags() {
            try {
                const tagIds = await getTaskTagIds(taskId);

                if (isActive) {
                    setFormValues((currentValues) => ({
                        ...currentValues,
                        // Preserve tags from a saved draft if they already exist.
                        tagIds: currentValues.tagIds ?? tagIds,
                    }));
                }
            } catch (error) {
                console.error('Unable to load task tags:', error);
            }
        }

        loadTaskTags();

        return () => {
            isActive = false;
        };
    }, [task]);

    useEffect(() => {
        saveFormDraft(draftKey, formValues);
    }, [draftKey, formValues]);

    function updateFormValues(updates: Partial<TaskFormValues>) {
        setFormValues((currentValues) => ({ ...currentValues, ...updates }));
    }

    function handleCancel() {
        clearFormDraft(draftKey);
        onCancel();
    }

    function rescheduleCurrentTask() {
        const latestRequiredDueDate = scheduleConflicts.reduce(
            (latestDate, conflict) =>
                conflict.dependencyTask.due_date && conflict.dependencyTask.due_date > latestDate
                    ? conflict.dependencyTask.due_date
                    : latestDate,
            formValues.startDate,
        );
        const dates = shiftTaskScheduleToStart(
            formValues.startDate,
            formValues.dueDate || null,
            latestRequiredDueDate,
        );

        if (!dates) {
            setScheduleActionError('Unable to calculate a safe schedule for this task.');
            return;
        }

        setScheduleActionError(null);
        updateFormValues({ startDate: dates.start_date, dueDate: dates.due_date ?? '' });
    }

    async function rescheduleDependentTask(dependentTask: Task) {
        if (
            !formValues.dueDate ||
            !dependentTask.start_date ||
            reschedulingTaskIds.has(dependentTask.id)
        ) {
            return;
        }

        const dates = shiftTaskScheduleToStart(
            dependentTask.start_date,
            dependentTask.due_date,
            formValues.dueDate,
        );

        if (!dates) {
            setScheduleActionError(
                `Unable to calculate a safe schedule for "${dependentTask.title}".`,
            );
            return;
        }

        setScheduleActionError(null);
        setReschedulingTaskIds((previous) => new Set(previous).add(dependentTask.id));
        try {
            const success = await onRescheduleTask(dependentTask.id, dates);
            if (!success) {
                setScheduleActionError(`Unable to reschedule "${dependentTask.title}".`);
            }
        } finally {
            setReschedulingTaskIds((previous) => {
                const updated = new Set(previous);
                updated.delete(dependentTask.id);
                return updated;
            });
        }
    }

    // Validate the form and send the task details to TaskDialog.
    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();

        // Ensure the due date does not come before the start date.
        if (formValues.startDate && formValues.dueDate) {
            const startDate = parseDateOnly(formValues.startDate);
            const dueDate = parseDateOnly(formValues.dueDate);

            if (!startDate || !dueDate) {
                setError('Please enter valid dates.');
                return;
            }

            if (isBefore(dueDate, startDate)) {
                setError('Due date cannot be earlier than start date.');
                return;
            }
        }

        const trimmedTitle = formValues.title.trim();

        // Prevent users from saving a task without a title.
        if (!trimmedTitle) {
            setError('Task title is required.');
            return;
        }

        setError(null);
        setIsCreating(!task);
        setIsSaving(true);

        try {
            // Convert empty optional fields into null values for the database.
            const saved = await onSubmit({
                project_id: formValues.projectId || null,
                section_id: formValues.sectionId || null,
                assignee_id: formValues.assigneeId || null,
                title: trimmedTitle,
                description: formValues.description.trim() || null,
                priority: formValues.priority,
                status: formValues.status,
                start_date: formValues.startDate || null,
                due_date: formValues.dueDate || null,
                recurrence: formValues.recurrence || null,
                tagIds: formValues.tagIds ?? [],
            });
            if (saved) clearFormDraft(draftKey);
        } finally {
            setIsSaving(false);
            setIsCreating(false);
        }
    }

    return (
        <form className="task-form" onSubmit={handleSubmit}>
            <h2 id="task-dialog-title" className="task-form-title">
                {task ? 'Edit Task' : 'Create Task'}
            </h2>

            <div className="task-form-group">
                <label htmlFor="task-title">Task Title</label>
                <input
                    id="task-title"
                    type="text"
                    value={formValues.title}
                    onChange={(e) => updateFormValues({ title: e.target.value })}
                    required
                />
                <label htmlFor="task-description">Description</label>
                <textarea
                    id="task-description"
                    value={formValues.description}
                    onChange={(e) => updateFormValues({ description: e.target.value })}
                />
                <label htmlFor="task-project">Project</label>
                <select
                    id="task-project"
                    value={formValues.projectId}
                    onChange={(e) => {
                        updateFormValues({ projectId: e.target.value, sectionId: '' });
                    }}
                >
                    <option value="">No Project</option>
                    {projects.map((project) => (
                        <option key={project.id} value={project.id}>
                            {project.name}
                        </option>
                    ))}
                </select>
                <label htmlFor="task-section">Section</label>
                <select
                    id="task-section"
                    value={formValues.sectionId}
                    onChange={(e) => updateFormValues({ sectionId: e.target.value })}
                >
                    <option value="">No Section</option>
                    {sections
                        .filter((section) => section.project_id === formValues.projectId)
                        .map((section) => (
                            <option key={section.id} value={section.id}>
                                {section.name}
                            </option>
                        ))}
                </select>
                <label htmlFor="task-priority">Priority</label>
                <select
                    id="task-priority"
                    value={formValues.priority}
                    onChange={(e) => updateFormValues({ priority: e.target.value as TaskPriority })}
                >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Urgent">Urgent</option>
                </select>
                <label htmlFor="task-status">Status</label>
                <select
                    id="task-status"
                    value={formValues.status}
                    onChange={(e) => updateFormValues({ status: e.target.value as TaskStatus })}
                >
                    <option value="Backlog">Backlog</option>
                    <option value="To Do">To Do</option>
                    <option value="In Progress">In Progress</option>
                    <option value="In Review">In Review</option>
                    <option value="Done">Done</option>
                </select>
                <label htmlFor="task-assignee">Assignee</label>
                <select
                    id="task-assignee"
                    value={formValues.assigneeId}
                    onChange={(e) => updateFormValues({ assigneeId: e.target.value })}
                    disabled={isLoadingUsers || !!userLoadError}
                >
                    <option value="">Unassigned</option>

                    {users.map((user) => (
                        <option key={user.id} value={user.id}>
                            {user.name}
                        </option>
                    ))}
                </select>

                {isLoadingUsers && <p>Loading users...</p>}

                {userLoadError && (
                    <p className="task-form-error" role="alert">
                        {userLoadError}
                    </p>
                )}

                <label htmlFor="task-start-date">Start Date</label>
                <input
                    id="task-start-date"
                    type="date"
                    value={formValues.startDate}
                    onChange={(e) => updateFormValues({ startDate: e.target.value })}
                />
                <label htmlFor="task-end-date">Due Date</label>
                <input
                    id="task-end-date"
                    type="date"
                    value={formValues.dueDate}
                    onChange={(e) => updateFormValues({ dueDate: e.target.value })}
                />
                {scheduleConflicts.length > 0 && (
                    <div className="task-schedule-warning" role="status">
                        <strong>Schedule Conflict</strong>
                        <p>This task starts before the following prerequisite task is due:</p>
                        <ul>
                            {scheduleConflicts.map((conflict) => (
                                <li key={conflict.dependencyTask.id}>
                                    {conflict.dependencyTask.title} - Due:{' '}
                                    <span>{formatDateOnly(conflict.dependencyTask.due_date)}</span>
                                </li>
                            ))}
                        </ul>
                        <button type="button" onClick={rescheduleCurrentTask}>
                            Move this task after its prerequisites
                        </button>
                    </div>
                )}
                {dependentScheduleConflicts.length > 0 && (
                    <div className="task-schedule-warning" role="status">
                        <strong>Schedule Conflict</strong>
                        <p>
                            This task's due date is later than the start date of the following
                            dependent tasks:
                        </p>
                        <ul>
                            {dependentScheduleConflicts.map((dependentTask) => (
                                <li key={dependentTask.id}>
                                    {dependentTask.title} - Start:{' '}
                                    {formatDateOnly(dependentTask.start_date)}
                                    <button
                                        type="button"
                                        onClick={() => void rescheduleDependentTask(dependentTask)}
                                        disabled={reschedulingTaskIds.has(dependentTask.id)}
                                    >
                                        {reschedulingTaskIds.has(dependentTask.id)
                                            ? 'Rescheduling...'
                                            : `Reschedule ${dependentTask.title}`}
                                    </button>
                                </li>
                            ))}
                        </ul>
                        <p>Rescheduling a dependent task saves its shifted dates immediately.</p>
                    </div>
                )}
                {scheduleActionError && (
                    <p className="task-form-error" role="alert">
                        {scheduleActionError}
                    </p>
                )}
                <label htmlFor="task-recurrence">Repeat</label>
                <select
                    id="task-recurrence"
                    value={formValues.recurrence}
                    onChange={(e) =>
                        updateFormValues({ recurrence: e.target.value as TaskRecurrence | '' })
                    }
                >
                    <option value="">No Repeat</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                </select>
                {/* Allow users to select multiple tags for this task. */}
                <TagSelect
                    selectedTagIds={formValues.tagIds ?? []}
                    onChange={(tagIds) => updateFormValues({ tagIds })}
                />
            </div>

            {error && (
                <p className="task-form-error" role="alert">
                    {error}
                </p>
            )}

            {children}

            <div className="task-form-actions">
                <button
                    type="button"
                    onClick={handleCancel}
                    disabled={isSaving}
                    className="task-form-cancel"
                >
                    Cancel
                </button>
                <button
                    type="submit"
                    disabled={isSaving || isLoadingUsers || !!userLoadError}
                    className="task-form-submit"
                >
                    {/* While waiting for the request, show whether I'm creating or editing.
                        When it isn't saving, show the action I can take next. */}
                    {isSaving
                        ? isCreating
                            ? 'Creating...'
                            : 'Saving...'
                        : task
                          ? 'Save Changes'
                          : 'Create Task'}
                </button>
            </div>
        </form>
    );
}
