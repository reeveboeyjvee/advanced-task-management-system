import { useEffect, useRef, useState, useMemo } from 'react';
import type { Task } from '../../types/task';
import { useTasks } from '../../hooks/useTasks';
import { useTaskState, useProjectState, useDependencyState } from '../../state/StateContext';
import { useToast } from '../../state/ToastContext';
import { useAuth } from '../../hooks/useAuth';
import { clearFormDraft, getFormDraftKey } from '../../utils/formDraft';
import TaskForm, { type TaskFormSubmitData } from './TaskForm';
import CommentForm from './CommentForm';
import CommentList from './CommentList';
import AuditHistoryPanel from './AuditHistoryPanel';
import {
    canAddChecklistItem,
    validateChecklistTitle,
    type ChecklistProgress,
} from '../../logic/checklistRules';
import { getTaskTagIds, getTagsByIds, saveTaskTagIds } from '../../api/tagApi';
import type { AuditChange } from '../../types/audit';
import { createTaskDependency, deleteTaskDependency } from '../../api/taskDependencyApi';
import type { TaskScheduleDates } from '../../logic/dependencyRules';

// Reuse an empty array when a task has no checklist items.
const EMPTY_CHECKLIST_ITEMS: Task[] = [];

interface TaskDialogProps {
    task?: Task | null;
    initialProjectId?: string | null;
    onClose: () => void;
}

export default function TaskDialog({ task, initialProjectId, onClose }: TaskDialogProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const { user } = useAuth();
    const { tasks, notifyTaskTagsChanged } = useTaskState();
    const { projects, sections } = useProjectState();
    const {
        dependencies,
        isLoadingDependencies,
        dependencyError: sharedDependencyError,
        refreshDependencies,
        addDependencyToState,
        removeDependencyFromState,
    } = useDependencyState();
    const { addTask, addTaskWithResult, editTask, removeTask } = useTasks();
    const { showToast } = useToast();
    const [commentsRefreshKey, setCommentsRefreshKey] = useState(0);
    const [subtaskStatusOverrides, setSubtaskStatusOverrides] = useState<
        Record<string, Task['status']>
    >({});
    const [savingSubtaskIds, setSavingSubtaskIds] = useState<Set<string>>(() => new Set());
    const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
        () => task?.project_id ?? initialProjectId ?? null,
    );

    // Store input text separately for each checklist item's parent.
    const [checklistTitles, setChecklistTitles] = useState<Record<string, string>>({});
    const createdTaskId = useRef<string | null>(null);

    // Track the checklist item currently being edited.
    const [editingChecklistId, setEditingChecklistId] = useState<string | null>(null);

    // Store the edited checklist item title.
    const [editingChecklistTitle, setEditingChecklistTitle] = useState('');

    // Build checklist lookups once whenever the shared task list changes.
    const { checklistItemsByParentId, checklistProgressByParentId } = useMemo(() => {
        const itemsByParentId = new Map<string, Task[]>();
        const progressCounts = new Map<string, { totalItems: number; completedItems: number }>();

        // Group active checklist items by their parent and count completed items.
        for (const item of tasks) {
            if (
                item.parent_task_id === null ||
                item.archived_at !== null ||
                item.deleted_at !== null
            ) {
                continue;
            }

            const parentId = item.parent_task_id;
            const parentItems = itemsByParentId.get(parentId) ?? [];

            parentItems.push(item);
            itemsByParentId.set(parentId, parentItems);

            const counts = progressCounts.get(parentId) ?? {
                totalItems: 0,
                completedItems: 0,
            };

            counts.totalItems++;

            if (item.status === 'Done') {
                counts.completedItems++;
            }

            progressCounts.set(parentId, counts);
        }

        // Calculate each parent's completion percentage from the grouped counts.
        const progressByParentId = new Map<string, ChecklistProgress>();

        for (const [parentId, counts] of progressCounts) {
            progressByParentId.set(parentId, {
                ...counts,
                percentage: Math.round((counts.completedItems / counts.totalItems) * 100),
            });
        }

        return {
            checklistItemsByParentId: itemsByParentId,
            checklistProgressByParentId: progressByParentId,
        };
    }, [tasks]);

    // Retrieve the selected task's checklist information from the lookups.
    const subtasks = task
        ? (checklistItemsByParentId.get(task.id) ?? EMPTY_CHECKLIST_ITEMS)
        : EMPTY_CHECKLIST_ITEMS;

    const checklistProgress = task ? (checklistProgressByParentId.get(task.id) ?? null) : null;

    // Only top-level active tasks can contain checklist items.
    const canAddSubtask = task ? canAddChecklistItem(task, tasks) : false;

    // Store dependency relationships for the selected task.
    const [selectedDependencyId, setSelectedDependencyId] = useState('');
    const [dependencyError, setDependencyError] = useState('');

    // Create a task lookup Map for efficient dependency lookups.
    const tasksById = useMemo(() => new Map(tasks.map((item) => [item.id, item])), [tasks]);

    // Get dependencies belonging to the currently selected task.
    const taskDependencies = useMemo(
        () => (task ? dependencies.filter((dependency) => dependency.task_id === task.id) : []),
        [task, dependencies],
    );

    const tasksDependingOnCurrentTask = useMemo(
        () =>
            task
                ? dependencies.filter((dependency) => dependency.depends_on_task_id === task.id)
                : [],
        [task, dependencies],
    );

    // Store existing prerequisite task IDs for efficient membership checks.
    const existingDependencyIds = useMemo(
        () => new Set(taskDependencies.map((dependency) => dependency.depends_on_task_id)),
        [taskDependencies],
    );

    // Only allow dependencies between main tasks in the same project.
    const availableDependencyTasks = useMemo(
        () =>
            task
                ? tasks.filter(
                      (candidate) =>
                          candidate.parent_task_id === null &&
                          candidate.archived_at === null &&
                          candidate.deleted_at === null &&
                          candidate.id !== task.id &&
                          candidate.project_id === selectedProjectId &&
                          !existingDependencyIds.has(candidate.id),
                  )
                : [],
        [task, tasks, existingDependencyIds, selectedProjectId],
    );

    // Close the dialog and discard unsaved form changes when Escape is pressed.
    function handleDialogCancel(e: React.SyntheticEvent<HTMLDialogElement>) {
        e.preventDefault();

        const draftKey = getFormDraftKey(user?.id ?? 'anonymous', 'task', task?.id);
        clearFormDraft(draftKey);

        onClose();
    }

    // Open the dialog when this component appears and close it when it is removed.
    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        dialog.showModal();

        return () => {
            if (dialog.open) dialog.close();
        };
    }, []);

    // Add a dependency to the selected task.
    async function handleAddDependency() {
        if (!task || !selectedDependencyId || isLoadingDependencies || sharedDependencyError) {
            return;
        }

        try {
            const newDependency = await createTaskDependency(
                task.id,
                selectedDependencyId,
                dependencies,
            );
            addDependencyToState(newDependency);
            setSelectedDependencyId('');
            setDependencyError('');
            showToast('Task dependency added successfully.', 'success');
        } catch (error) {
            if (
                error instanceof Error &&
                error.message === 'This dependency would create a circular relationship.'
            ) {
                setDependencyError(error.message);
                return;
            }

            console.error('Unable to add task dependency:', error);
            showToast('Unable to add this task dependency.', 'error');
        }
    }

    // Remove a dependency from the selected task.
    async function handleRemoveDependency(dependencyId: string) {
        if (isLoadingDependencies || sharedDependencyError) return;

        try {
            await deleteTaskDependency(dependencyId);
            removeDependencyFromState(dependencyId);
            showToast('Task dependency removed successfully.', 'success');
        } catch (error) {
            console.error('Unable to remove task dependency:', error);
            showToast('Unable to remove this task dependency.', 'error');
        }
    }

    async function handleRescheduleTask(
        taskId: string,
        dates: TaskScheduleDates,
    ): Promise<boolean> {
        const success = await editTask(taskId, dates, { refresh: false, showToast: false });

        if (success) {
            showToast('Dependent task rescheduled successfully.', 'success');
        } else {
            showToast('Unable to reschedule the dependent task.', 'error');
        }

        return success;
    }

    // Decide whether to create a new task or update the selected task.
    async function handleSubmit({ tagIds, ...taskData }: TaskFormSubmitData): Promise<boolean> {
        let taskId: string;
        let success = true;

        const isEditingExistingTask = Boolean(task);
        const isRetryingCreation = !task && Boolean(createdTaskId.current);

        // Create the task or retrieve the task being edited.
        if (task) {
            taskId = task.id;
        } else if (createdTaskId.current) {
            // Retry saving the task that was created previously.
            taskId = createdTaskId.current;
        } else {
            const createdTask = await addTaskWithResult(taskData);
            if (!createdTask) return false;
            taskId = createdTask.id;
            createdTaskId.current = taskId;
        }

        let previousTagIds: string[] = [];
        let tagSaveAttempted = false;

        try {
            // Retrieve the existing tag assignments before replacing them.
            previousTagIds = await getTaskTagIds(taskId);

            const previousTagIdSet = new Set(previousTagIds);
            const selectedTagIdSet = new Set(tagIds);

            // Identify tags added to and removed from this task.
            const addedTagIds = tagIds.filter((id) => !previousTagIdSet.has(id));
            const removedTagIds = previousTagIds.filter((id) => !selectedTagIdSet.has(id));

            const additionalAuditChanges: Record<string, AuditChange> = {};

            // Record tag changes only when editing an existing task.
            if (isEditingExistingTask && (addedTagIds.length > 0 || removedTagIds.length > 0)) {
                // Retrieve the names of all affected tags.
                const changedTagIds = [...addedTagIds, ...removedTagIds];
                const changedTags = await getTagsByIds(changedTagIds);

                const tagNamesById = new Map(changedTags.map((tag) => [tag.id, tag.name]));

                // Include newly added tag names in the task audit record.
                if (addedTagIds.length > 0) {
                    additionalAuditChanges.tags_added = {
                        old: null,
                        new: addedTagIds
                            .map((id) => tagNamesById.get(id))
                            .filter((name): name is string => typeof name === 'string'),
                    };
                }

                // Include removed tag names in the same task audit record.
                if (removedTagIds.length > 0) {
                    additionalAuditChanges.tags_removed = {
                        old: removedTagIds
                            .map((id) => tagNamesById.get(id))
                            .filter((name): name is string => typeof name === 'string'),
                        new: null,
                    };
                }
            }

            // Save tag assignments before updating the task and recording its audit.
            tagSaveAttempted = true;
            await saveTaskTagIds(taskId, tagIds);

            // Update task fields after the tag assignments have been saved.
            if (isEditingExistingTask || isRetryingCreation) {
                success = await editTask(taskId, taskData, {
                    refresh: false,
                    additionalAuditChanges,
                });
            }

            // Restore the previous tag assignments if the task update fails.
            if (!success) {
                await saveTaskTagIds(taskId, previousTagIds);
                return false;
            }

            // Notify the application after both operations succeed.
            notifyTaskTagsChanged();
        } catch (error) {
            console.error('Unable to save task or tag changes:', error);

            // Attempt to restore the original tag assignments if saving was attempted.
            if (tagSaveAttempted) {
                try {
                    await saveTaskTagIds(taskId, previousTagIds);
                } catch (rollbackError) {
                    console.error('Unable to restore previous task tags:', rollbackError);
                }
            }

            showToast('Task saved, but its tags could not be saved. Please try again.', 'error');
            return false;
        }

        onClose();
        return true;
    }

    // Add a checklist item under the selected parent task.
    async function handleAddChecklistItem(parentTask: Task) {
        const title = checklistTitles[parentTask.id] ?? '';

        // Check whether the parent can contain another checklist level.
        if (!canAddChecklistItem(parentTask, tasks) || !validateChecklistTitle(title)) {
            return;
        }

        const success = await addTask({
            title: title.trim(),
            priority: 'Medium',
            status: 'To Do',
            parent_task_id: parentTask.id,
            project_id: parentTask.project_id,
            section_id: parentTask.section_id,
        });

        // Clear only the input belonging to this parent.
        if (success) {
            setChecklistTitles((previous) => ({ ...previous, [parentTask.id]: '' }));
        }
    }

    async function handleSubtaskStatusChange(subtask: Task) {
        if (savingSubtaskIds.has(subtask.id)) return;

        const currentStatus = subtaskStatusOverrides[subtask.id] ?? subtask.status;
        const nextStatus = currentStatus === 'Done' ? 'To Do' : 'Done';
        setSubtaskStatusOverrides((previous) => ({ ...previous, [subtask.id]: nextStatus }));
        setSavingSubtaskIds((previous) => new Set(previous).add(subtask.id));

        await editTask(subtask.id, { status: nextStatus }, { refresh: false });

        setSubtaskStatusOverrides((previous) => {
            const updated = { ...previous };
            delete updated[subtask.id];
            return updated;
        });
        setSavingSubtaskIds((previous) => {
            const updated = new Set(previous);
            updated.delete(subtask.id);
            return updated;
        });
    }

    // Start editing a checklist item's title.
    function handleStartEditingChecklistItem(item: Task) {
        setEditingChecklistId(item.id);
        setEditingChecklistTitle(item.title);
    }

    // Cancel editing and discard the unsaved title.
    function handleCancelEditingChecklistItem() {
        setEditingChecklistId(null);
        setEditingChecklistTitle('');
    }

    // Save the updated checklist item title without reloading the task data.
    async function handleSaveChecklistItem(itemId: string) {
        const trimmedTitle = editingChecklistTitle.trim();

        if (!validateChecklistTitle(trimmedTitle)) {
            showToast('Checklist title cannot be empty.', 'error');
            return;
        }

        const success = await editTask(itemId, { title: trimmedTitle }, { refresh: false });

        if (success) {
            setEditingChecklistId(null);
            setEditingChecklistTitle('');
        }
    }

    // Delete a checklist item and its nested items without closing the dialog.
    async function handleDeleteChecklistItem(itemId: string) {
        const nestedItems = checklistItemsByParentId.get(itemId) ?? EMPTY_CHECKLIST_ITEMS;
        const success = await removeTask(itemId);

        if (
            success &&
            (editingChecklistId === itemId ||
                nestedItems.some((item) => item.id === editingChecklistId))
        ) {
            handleCancelEditingChecklistItem();
        }
    }

    return (
        <dialog
            ref={dialogRef}
            className="task-dialog"
            aria-labelledby="task-dialog-title"
            onCancel={handleDialogCancel}
        >
            <TaskForm
                key={task?.id ?? 'new'}
                task={task}
                projects={projects}
                sections={sections}
                tasks={tasks}
                dependencies={dependencies}
                initialProjectId={initialProjectId}
                onProjectChange={setSelectedProjectId}
                onRescheduleTask={handleRescheduleTask}
                onSubmit={handleSubmit}
                onCancel={onClose}
            >
                {task && (
                    <div>
                        <section className="task-dialog-subtasks">
                            <h3>Subtasks</h3>
                            {/* Show progress for the selected task's direct checklist items. */}
                            {checklistProgress && (
                                <div className="subtask-progress">
                                    <p>
                                        {checklistProgress.completedItems} /{' '}
                                        {checklistProgress.totalItems} completed —{' '}
                                        {checklistProgress.percentage}%
                                    </p>
                                    <progress value={checklistProgress.percentage} max="100" />
                                </div>
                            )}
                            {/* Allow adding checklist items under the selected task. */}
                            {canAddSubtask && (
                                <div className="subtask-input-group">
                                    <input
                                        type="text"
                                        id={`checklist-new-item-${task.id}`}
                                        name={`checklist-new-item-${task.id}`}
                                        value={checklistTitles[task.id] ?? ''}
                                        onChange={(e) =>
                                            setChecklistTitles((previous) => ({
                                                ...previous,
                                                [task.id]: e.target.value,
                                            }))
                                        }
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault();
                                            }
                                        }}
                                        placeholder="New checklist"
                                        aria-label="New checklist"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => handleAddChecklistItem(task)}
                                        disabled={
                                            !validateChecklistTitle(checklistTitles[task.id] ?? '')
                                        }
                                    >
                                        Add
                                    </button>
                                </div>
                            )}
                            {subtasks.length === 0 ? (
                                <p>No checklist yet.</p>
                            ) : (
                                <ul className="subtask-list">
                                    {subtasks.map((subtask) => {
                                        // Retrieve the nested items belonging to this subtask.
                                        const nestedItems =
                                            checklistItemsByParentId.get(subtask.id) ??
                                            EMPTY_CHECKLIST_ITEMS;
                                        const nestedProgress =
                                            checklistProgressByParentId.get(subtask.id) ?? null;
                                        const canAddNestedItem = canAddChecklistItem(
                                            subtask,
                                            tasks,
                                        );

                                        return (
                                            <li key={subtask.id}>
                                                {/* Level 2: Subtask */}
                                                <div className="checklist-item">
                                                    <input
                                                        type="checkbox"
                                                        id={`checklist-complete-${subtask.id}`}
                                                        name={`checklist-complete-${subtask.id}`}
                                                        checked={
                                                            (subtaskStatusOverrides[subtask.id] ??
                                                                subtask.status) === 'Done'
                                                        }
                                                        disabled={savingSubtaskIds.has(subtask.id)}
                                                        onChange={() =>
                                                            handleSubtaskStatusChange(subtask)
                                                        }
                                                        aria-label={`Mark ${subtask.title} complete`}
                                                    />
                                                    {editingChecklistId === subtask.id ? (
                                                        <div>
                                                            <input
                                                                type="text"
                                                                className="checklist-action-button"
                                                                id={`checklist-edit-title-${subtask.id}`}
                                                                name={`checklist-edit-title-${subtask.id}`}
                                                                value={editingChecklistTitle}
                                                                onChange={(e) =>
                                                                    setEditingChecklistTitle(
                                                                        e.target.value,
                                                                    )
                                                                }
                                                                aria-label="Edit checklist title"
                                                                onKeyDown={(e) => {
                                                                    if (e.key === 'Enter') {
                                                                        e.preventDefault();
                                                                    }
                                                                }}
                                                                autoFocus
                                                            />
                                                            <button
                                                                type="button"
                                                                className="checklist-action-button"
                                                                onClick={() =>
                                                                    handleSaveChecklistItem(
                                                                        subtask.id,
                                                                    )
                                                                }
                                                                disabled={
                                                                    !validateChecklistTitle(
                                                                        editingChecklistTitle,
                                                                    )
                                                                }
                                                            >
                                                                Save
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="checklist-action-button"
                                                                onClick={
                                                                    handleCancelEditingChecklistItem
                                                                }
                                                            >
                                                                Cancel
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <div>
                                                            <span>{subtask.title}</span>
                                                            <button
                                                                type="button"
                                                                className="checklist-action-button"
                                                                onClick={() =>
                                                                    handleStartEditingChecklistItem(
                                                                        subtask,
                                                                    )
                                                                }
                                                            >
                                                                Edit
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="checklist-action-button"
                                                                onClick={() =>
                                                                    handleDeleteChecklistItem(
                                                                        subtask.id,
                                                                    )
                                                                }
                                                            >
                                                                Delete
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                                {/* Show progress for this subtask's nested items. */}
                                                {nestedProgress && (
                                                    <div className="subtask-progress nested-progress">
                                                        <p>
                                                            {nestedProgress.completedItems} /{' '}
                                                            {nestedProgress.totalItems} completed —{' '}
                                                            {nestedProgress.percentage}%
                                                        </p>
                                                        <progress
                                                            value={nestedProgress.percentage}
                                                            max="100"
                                                        />
                                                    </div>
                                                )}
                                                {/* Level 3: Nested checklist items */}
                                                {nestedItems.length > 0 && (
                                                    <ul className="nested-checklist-list">
                                                        {nestedItems.map((nestedItem) => (
                                                            <li key={nestedItem.id}>
                                                                <div className="checklist-item">
                                                                    <input
                                                                        type="checkbox"
                                                                        id={`checklist-complete-${nestedItem.id}`}
                                                                        name={`checklist-complete-${nestedItem.id}`}
                                                                        checked={
                                                                            (subtaskStatusOverrides[
                                                                                nestedItem.id
                                                                            ] ??
                                                                                nestedItem.status) ===
                                                                            'Done'
                                                                        }
                                                                        disabled={savingSubtaskIds.has(
                                                                            nestedItem.id,
                                                                        )}
                                                                        onChange={() =>
                                                                            handleSubtaskStatusChange(
                                                                                nestedItem,
                                                                            )
                                                                        }
                                                                        aria-label={`Mark ${nestedItem.title} complete`}
                                                                    />
                                                                    {editingChecklistId ===
                                                                    nestedItem.id ? (
                                                                        <div>
                                                                            <input
                                                                                type="text"
                                                                                id={`checklist-edit-title-${nestedItem.id}`}
                                                                                name={`checklist-edit-title-${nestedItem.id}`}
                                                                                value={
                                                                                    editingChecklistTitle
                                                                                }
                                                                                onChange={(e) =>
                                                                                    setEditingChecklistTitle(
                                                                                        e.target
                                                                                            .value,
                                                                                    )
                                                                                }
                                                                                aria-label="Edit nested checklist title"
                                                                                onKeyDown={(e) => {
                                                                                    if (
                                                                                        e.key ===
                                                                                        'Enter'
                                                                                    ) {
                                                                                        e.preventDefault();
                                                                                    }
                                                                                }}
                                                                                autoFocus
                                                                            />
                                                                            <button
                                                                                type="button"
                                                                                className="checklist-action-button"
                                                                                onClick={() =>
                                                                                    handleSaveChecklistItem(
                                                                                        nestedItem.id,
                                                                                    )
                                                                                }
                                                                                disabled={
                                                                                    !validateChecklistTitle(
                                                                                        editingChecklistTitle,
                                                                                    )
                                                                                }
                                                                            >
                                                                                Save
                                                                            </button>
                                                                            <button
                                                                                type="button"
                                                                                className="checklist-action-button"
                                                                                onClick={
                                                                                    handleCancelEditingChecklistItem
                                                                                }
                                                                            >
                                                                                Cancel
                                                                            </button>
                                                                        </div>
                                                                    ) : (
                                                                        <div>
                                                                            <span>
                                                                                {nestedItem.title}
                                                                            </span>
                                                                            <button
                                                                                type="button"
                                                                                className="checklist-action-button"
                                                                                onClick={() =>
                                                                                    handleStartEditingChecklistItem(
                                                                                        nestedItem,
                                                                                    )
                                                                                }
                                                                            >
                                                                                Edit
                                                                            </button>
                                                                            <button
                                                                                type="button"
                                                                                className="checklist-action-button"
                                                                                onClick={() =>
                                                                                    handleDeleteChecklistItem(
                                                                                        nestedItem.id,
                                                                                    )
                                                                                }
                                                                            >
                                                                                Delete
                                                                            </button>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                )}
                                                {/* Only Level 2 items can contain Level 3 items. */}
                                                {canAddNestedItem && (
                                                    <div className="subtask-input-group nested-input-group">
                                                        <input
                                                            type="text"
                                                            id={`checklist-new-nested-${subtask.id}`}
                                                            name={`checklist-new-nested-${subtask.id}`}
                                                            value={
                                                                checklistTitles[subtask.id] ?? ''
                                                            }
                                                            onChange={(e) =>
                                                                setChecklistTitles((previous) => ({
                                                                    ...previous,
                                                                    [subtask.id]: e.target.value,
                                                                }))
                                                            }
                                                            onKeyDown={(e) => {
                                                                if (e.key === 'Enter') {
                                                                    e.preventDefault();
                                                                }
                                                            }}
                                                            placeholder="New nested item"
                                                            aria-label="New nested checklist"
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                handleAddChecklistItem(subtask)
                                                            }
                                                            disabled={
                                                                !validateChecklistTitle(
                                                                    checklistTitles[subtask.id] ??
                                                                        '',
                                                                )
                                                            }
                                                        >
                                                            Add
                                                        </button>
                                                    </div>
                                                )}
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </section>
                        <section className="task-dialog-dependencies">
                            <h3>Depends On</h3>
                            {isLoadingDependencies && <p>Loading task dependencies...</p>}
                            {sharedDependencyError && (
                                <div>
                                    <p className="task-form-error" role="alert">
                                        {sharedDependencyError}
                                    </p>
                                    <button type="button" onClick={() => refreshDependencies()}>
                                        Retry
                                    </button>
                                </div>
                            )}
                            <div className="dependency-input-group">
                                <select
                                    id="task-dependency"
                                    name="task-dependency"
                                    aria-label="Depends on"
                                    value={selectedDependencyId}
                                    onChange={(e) => {
                                        setSelectedDependencyId(e.target.value);
                                        setDependencyError('');
                                    }}
                                    disabled={isLoadingDependencies || !!sharedDependencyError}
                                >
                                    <option value="">None</option>
                                    {availableDependencyTasks.map((candidate) => (
                                        <option key={candidate.id} value={candidate.id}>
                                            {candidate.title}
                                        </option>
                                    ))}
                                </select>
                                <button
                                    type="button"
                                    onClick={handleAddDependency}
                                    disabled={
                                        !selectedDependencyId ||
                                        isLoadingDependencies ||
                                        !!sharedDependencyError
                                    }
                                >
                                    Add
                                </button>
                            </div>
                            {dependencyError && (
                                <p className="task-form-error" role="alert">
                                    {dependencyError}
                                </p>
                            )}
                            {taskDependencies.length === 0 ? (
                                <p>No dependencies added yet.</p>
                            ) : (
                                <ul className="dependency-list">
                                    {taskDependencies.map((dependency) => {
                                        const dependencyTask = tasksById.get(
                                            dependency.depends_on_task_id,
                                        );
                                        return (
                                            <li key={dependency.id}>
                                                <div>
                                                    <strong>
                                                        {dependencyTask?.title ??
                                                            'Unavailable task'}
                                                    </strong>
                                                    <span>
                                                        {dependencyTask
                                                            ? dependencyTask.status === 'Done'
                                                                ? 'Completed'
                                                                : `Not completed - ${dependencyTask.status}`
                                                            : 'This task is unavailable'}
                                                    </span>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleRemoveDependency(dependency.id)
                                                    }
                                                    disabled={
                                                        isLoadingDependencies ||
                                                        !!sharedDependencyError
                                                    }
                                                >
                                                    Remove
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </section>
                        <section className="task-dialog-dependencies">
                            <h3>Required By</h3>

                            {tasksDependingOnCurrentTask.length === 0 ? (
                                <p>No tasks depend on this task.</p>
                            ) : (
                                <ul className="dependency-list">
                                    {tasksDependingOnCurrentTask.map((dependency) => {
                                        const dependentTask = tasksById.get(dependency.task_id);
                                        return (
                                            <li key={dependency.id}>
                                                <div>
                                                    <strong>
                                                        {dependentTask?.title ?? 'Unavailable task'}
                                                    </strong>

                                                    <span>
                                                        {dependentTask
                                                            ? `Status: ${dependentTask.status}`
                                                            : 'This task is unavailable'}
                                                    </span>
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </section>
                        <section className="task-dialog-comments">
                            <CommentList taskId={task.id} refreshKey={commentsRefreshKey} />
                            <CommentForm
                                taskId={task.id}
                                onCommentAdded={() =>
                                    setCommentsRefreshKey((previous) => previous + 1)
                                }
                            />
                        </section>
                        <section className="task-dialog-history">
                            <AuditHistoryPanel entity="task" entityId={task.id} />
                        </section>
                    </div>
                )}
            </TaskForm>
        </dialog>
    );
}
