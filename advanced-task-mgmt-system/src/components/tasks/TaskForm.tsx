import { isBefore } from 'date-fns';
import {
    dateInputToUtcTimestamp,
    formatDateOnly,
    getNextUtcStartTimestamp,
    parseUtcDateTime,
    toDateInputValue,
} from '../../utils/dateUtils';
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
import type { UserListItem } from '../../types/user';
import TagSelect from './TagSelect';
import { getTaskTagIds } from '../../api/tagApi';
import { getTeamMembers } from '../../api/teamMemberApi';

// The form returns task details together with the selected tag IDs.
export type TaskFormSubmitData = CreateTaskInput & { tagIds: string[] };

interface TaskFormProps {
    // Existing task data is supplied when editing; otherwise the form creates a new task.
    task?: Task | null;
    initialProjectId?: string | null;
    projects: Project[];
    sections: Section[];
    tasks: Task[];
    dependencies: TaskDependency[];

    // Notify the parent when the selected project changes.
    onProjectChange?: (projectId: string | null) => void;

    // These callbacks allow the parent component to handle saving and schedule updates.
    onRescheduleTask: (taskId: string, dates: TaskScheduleDates) => Promise<boolean>;
    onSubmit: (task: TaskFormSubmitData) => Promise<boolean>;
    onCancel: () => void;
    children?: ReactNode;
}

interface TaskFormValues {
    // Keep form field names separate from the database column names.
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

    // Store selected tag IDs as part of the form state.
    // Optional so drafts saved by an older version of the form remain compatible.
    tagIds?: string[];
}

// Validate saved draft data before treating it as TaskFormValues.
// A TypeScript type guard checks the runtime data and narrows its type.
function isTaskFormValues(value: unknown): value is TaskFormValues {
    if (typeof value !== 'object' || value === null) return false;

    // Partial allows the properties to be checked individually before confirming the full type.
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

// Convert an existing task or initial project selection into the form's field values.
function getTaskFormValues(task?: Task | null, initialProjectId?: string | null): TaskFormValues {
    return {
        projectId: task ? (task.project_id ?? '') : (initialProjectId ?? ''),
        sectionId: task?.section_id ?? '',
        assigneeId: task?.assignee_id ?? '',
        title: task?.title ?? '',
        description: task?.description ?? '',
        priority: task?.priority ?? 'Medium',
        status: task?.status ?? 'To Do',
        // Date inputs require yyyy-MM-dd values rather than full timestamp strings.
        startDate: toDateInputValue(task?.start_date ?? null),
        dueDate: toDateInputValue(task?.due_date ?? null),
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
    onProjectChange,
    onRescheduleTask,
    onSubmit,
    onCancel,
    children,
}: TaskFormProps) {
    // Retrieve the signed-in user so drafts and assignment options can be user-specific.
    const { user } = useAuth();

    // Use a separate draft key for each user and task to avoid mixing saved form data.
    const draftKey = getFormDraftKey(user?.id ?? 'anonymous', 'task', task?.id);

    // Initialise the form from a valid saved draft, or use the task's original values.
    const [formValues, setFormValues] = useState(() =>
        readFormDraft(draftKey, getTaskFormValues(task, initialProjectId), isTaskFormValues),
    );

    // Store validation or submission errors for display in the form.
    const [error, setError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [isCreating, setIsCreating] = useState(false);

    // Track dependent tasks currently being rescheduled to prevent repeated actions.
    const [reschedulingTaskIds, setReschedulingTaskIds] = useState<Set<string>>(() => new Set());
    const [scheduleActionError, setScheduleActionError] = useState<string | null>(null);

    // Convert date input values into UTC timestamps before checking task dependencies.
    // Start dates use Malaysia midnight, while due dates use 23:59 Malaysia time.
    const taskStartTimestamp = dateInputToUtcTimestamp(formValues.startDate);
    const taskDueTimestamp = dateInputToUtcTimestamp(formValues.dueDate, true);

    // Check whether the task starts before any prerequisite task is due.
    // New tasks have no existing dependency conflicts to check.
    const scheduleConflicts = task
        ? getTaskScheduleConflicts(task.id, taskStartTimestamp ?? '', tasks, dependencies)
        : [];

    // Check whether moving this task's due date would conflict with dependent tasks.
    const dependentScheduleConflicts = task
        ? getDependentTaskScheduleConflicts(task.id, taskDueTimestamp ?? '', tasks, dependencies)
        : [];

    // Store the users who are allowed to be assigned to this task.
    const [users, setUsers] = useState<UserListItem[]>([]);

    // Track the loading state of the assignee options.
    const [isLoadingUsers, setIsLoadingUsers] = useState<boolean>(true);

    // Store an error if the eligible users cannot be retrieved.
    const [userLoadError, setUserLoadError] = useState<string | null>(null);

    // Keep the original tag IDs so the form can detect whether tag assignments changed.
    const [originalTagIds, setOriginalTagIds] = useState<string[]>([]);

    // Existing tasks need their tag assignments loaded before saving changes.
    const [isTaskTagsLoaded, setIsTaskTagsLoaded] = useState(!task);

    // Find the team associated with the currently selected project.
    const selectedProjectTeamId =
        projects.find((project) => project.id === formValues.projectId)?.team_id ?? null;

    // Load the users who are eligible to be assigned based on the selected project.
    useEffect(() => {
        // This flag prevents an outdated request from updating state after cleanup.
        let isActive = true;

        async function loadEligibleUsers() {
            setIsLoadingUsers(true);
            setUserLoadError(null);

            try {
                let eligibleUsers: UserListItem[];

                if (selectedProjectTeamId) {
                    // Team projects can be assigned to their team members.
                    eligibleUsers = await getTeamMembers(selectedProjectTeamId);
                } else {
                    // Personal projects and tasks without a team are limited to the current user.
                    const registeredUsers = await getUsers();
                    eligibleUsers = registeredUsers.filter((profile) => profile.id === user?.id);
                }

                if (isActive) {
                    setUsers(eligibleUsers);

                    // Remove the current assignee if they are no longer eligible for this project.
                    setFormValues((currentValues) => ({
                        ...currentValues,
                        assigneeId: eligibleUsers.some(
                            (eligibleUser) => eligibleUser.id === currentValues.assigneeId,
                        )
                            ? currentValues.assigneeId
                            : '',
                    }));
                }
            } catch (error) {
                if (isActive) {
                    setUserLoadError('Unable to load eligible assignees.');
                    console.error('Unable to load eligible assignees:', error);
                }
            } finally {
                // Only update the loading state if this effect is still active.
                if (isActive) {
                    setIsLoadingUsers(false);
                }
            }
        }

        loadEligibleUsers();

        // Cleanup prevents an older request from affecting the form after dependencies change.
        return () => {
            isActive = false;
        };
    }, [formValues.projectId, selectedProjectTeamId, user?.id]);

    // Retrieve the existing tag assignments when editing a task.
    useEffect(() => {
        if (!task) return;

        const taskId = task.id;
        let isActive = true;

        async function loadTaskTags() {
            try {
                const tagIds = await getTaskTagIds(taskId);

                if (isActive) {
                    // Keep the database assignments as the original values for change detection.
                    setOriginalTagIds(tagIds);

                    setFormValues((currentValues) => ({
                        ...currentValues,
                        // A saved draft takes priority over the task's original tag assignments.
                        tagIds: currentValues.tagIds ?? tagIds,
                    }));

                    setIsTaskTagsLoaded(true);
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

    // Save the latest form values so unfinished work can be restored later.
    useEffect(() => {
        saveFormDraft(draftKey, formValues);
    }, [draftKey, formValues]);

    // Update only the supplied fields while preserving the rest of the form state.
    function updateFormValues(updates: Partial<TaskFormValues>) {
        setFormValues((currentValues) => ({ ...currentValues, ...updates }));
    }

    // Compare the current values with the original task to detect unsaved changes.
    const hasChanges = task
        ? (() => {
              const originalValues = getTaskFormValues(task);

              // Sort tag IDs so the comparison checks membership, not selection order.
              const currentTagIds = [...(formValues.tagIds ?? [])].sort();
              const originalTags = [...originalTagIds].sort();

              return (
                  formValues.projectId !== originalValues.projectId ||
                  formValues.sectionId !== originalValues.sectionId ||
                  formValues.assigneeId !== originalValues.assigneeId ||
                  formValues.title.trim() !== originalValues.title ||
                  formValues.description.trim() !== originalValues.description ||
                  formValues.priority !== originalValues.priority ||
                  formValues.status !== originalValues.status ||
                  formValues.startDate !== originalValues.startDate ||
                  formValues.dueDate !== originalValues.dueDate ||
                  formValues.recurrence !== originalValues.recurrence ||
                  currentTagIds.length !== originalTags.length ||
                  currentTagIds.some((id, index) => id !== originalTags[index])
              );
          })()
        : true;

    // Discard the saved draft when the user cancels the form.
    function handleCancel() {
        clearFormDraft(draftKey);
        onCancel();
    }

    // Move the current task after its latest prerequisite while keeping its duration.
    function rescheduleCurrentTask() {
        // Find the latest due timestamp among the conflicting prerequisite tasks.
        const latestRequiredDueDate = scheduleConflicts.reduce<string | null>(
            (latestDate, conflict) => {
                const currentDueDate = conflict.dependencyTask.due_date;

                if (!currentDueDate) return latestDate;

                const parsedCurrentDate = parseUtcDateTime(currentDueDate);
                const parsedLatestDate = parseUtcDateTime(latestDate);

                // Compare parsed timestamps so the latest prerequisite is selected correctly.
                if (
                    parsedCurrentDate &&
                    (!parsedLatestDate || parsedCurrentDate.getTime() > parsedLatestDate.getTime())
                ) {
                    return currentDueDate;
                }

                return latestDate;
            },
            null,
        );

        // The next task starts on the following Malaysia calendar day.
        // This avoids overlapping a prerequisite that finishes at 23:59.
        const newStartDate = getNextUtcStartTimestamp(latestRequiredDueDate);

        if (!newStartDate) {
            setScheduleActionError('Unable to calculate a safe schedule for this task.');
            return;
        }

        // Shift both dates together so the task's original duration is preserved.
        const dates = shiftTaskScheduleToStart(
            taskStartTimestamp ?? '',
            taskDueTimestamp,
            newStartDate,
        );

        if (!dates) {
            setScheduleActionError('Unable to calculate a safe schedule for this task.');
            return;
        }

        setScheduleActionError(null);

        // Convert the calculated UTC timestamps back into values accepted by date inputs.
        updateFormValues({
            startDate: toDateInputValue(dates.start_date),
            dueDate: toDateInputValue(dates.due_date),
        });
    }

    // Reschedule a dependent task if its start date conflicts with this task's new due date.
    async function rescheduleDependentTask(dependentTask: Task) {
        if (
            !taskDueTimestamp ||
            !dependentTask.start_date ||
            reschedulingTaskIds.has(dependentTask.id)
        ) {
            return;
        }

        // Calculate the next Malaysia midnight after the current task finishes.
        const newStartDate = getNextUtcStartTimestamp(taskDueTimestamp);

        if (!newStartDate) {
            setScheduleActionError(
                `Unable to calculate a safe schedule for "${dependentTask.title}".`,
            );
            return;
        }

        // Shift the dependent task's schedule while preserving its original duration.
        const dates = shiftTaskScheduleToStart(
            dependentTask.start_date,
            dependentTask.due_date,
            newStartDate,
        );

        if (!dates) {
            setScheduleActionError(
                `Unable to calculate a safe schedule for "${dependentTask.title}".`,
            );
            return;
        }

        setScheduleActionError(null);

        // Add the task ID to the set so its reschedule button can show a loading state.
        setReschedulingTaskIds((previous) => new Set(previous).add(dependentTask.id));

        try {
            // The parent handles the actual database update.
            const success = await onRescheduleTask(dependentTask.id, dates);

            if (!success) {
                setScheduleActionError(`Unable to reschedule "${dependentTask.title}".`);
            }
        } finally {
            // Remove the task ID from the loading set, even if the request fails.
            setReschedulingTaskIds((previous) => {
                const updated = new Set(previous);
                updated.delete(dependentTask.id);
                return updated;
            });
        }
    }

    // Validate the form and submit the prepared task data to the parent component.
    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        // Prevent the browser's default form submission and page reload.
        e.preventDefault();

        // Convert the date input values into UTC timestamps for validation and saving.
        const startDate = dateInputToUtcTimestamp(formValues.startDate);
        const dueDate = dateInputToUtcTimestamp(formValues.dueDate, true);

        // Only compare dates when both fields have been filled in.
        if (formValues.startDate && formValues.dueDate) {
            const parsedStartDate = parseUtcDateTime(startDate);
            const parsedDueDate = parseUtcDateTime(dueDate);

            if (!parsedStartDate || !parsedDueDate) {
                setError('Please enter valid dates.');
                return;
            }

            // Compare the actual timestamps to ensure the due date is not earlier than the start.
            if (isBefore(parsedDueDate, parsedStartDate)) {
                setError('Due date cannot be earlier than start date.');
                return;
            }
        }

        // Remove leading and trailing whitespace before checking or saving the title.
        const trimmedTitle = formValues.title.trim();

        // A task must have a meaningful title before it can be submitted.
        if (!trimmedTitle) {
            setError('Task title is required.');
            return;
        }

        setError(null);
        setIsCreating(!task);
        setIsSaving(true);

        try {
            // Convert empty optional fields into null so the database receives consistent values.
            const saved = await onSubmit({
                project_id: formValues.projectId || null,
                section_id: formValues.sectionId || null,
                assignee_id: formValues.assigneeId || null,
                title: trimmedTitle,
                description: formValues.description.trim() || null,
                priority: formValues.priority,
                status: formValues.status,
                start_date: startDate,
                due_date: dueDate,
                recurrence: formValues.recurrence || null,
                tagIds: formValues.tagIds ?? [],
            });

            // Remove the draft only after the parent confirms that saving succeeded.
            if (saved) clearFormDraft(draftKey);
        } finally {
            // Reset the submission state regardless of whether saving succeeds or fails.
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
                    // Controlled inputs keep the displayed value synchronised with React state.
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
                        const projectId = e.target.value;

                        // Reset the section and assignee because they may belong to the previous project.
                        updateFormValues({
                            projectId,
                            sectionId: '',
                            assigneeId: '',
                        });

                        // Notify the parent so it can update any project-dependent data.
                        onProjectChange?.(projectId || null);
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
                        // Only show sections that belong to the currently selected project.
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
                    // The assertion matches the selected value to the defined priority type.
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
                    // Prevent assignment while the eligible user list is unavailable.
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
                {/* Allow users to select multiple tags and keep their IDs in the form state. */}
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

            {/* The parent can insert additional task-related controls into the form. */}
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
                    disabled={
                        isSaving ||
                        isLoadingUsers ||
                        !!userLoadError ||
                        (Boolean(task) && (!hasChanges || !isTaskTagsLoaded))
                    }
                    className="task-form-submit"
                >
                    {/* Show progress text while submitting, otherwise show the available action. */}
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
