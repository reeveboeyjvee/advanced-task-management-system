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
import { addAuditLog } from '../../api/auditApi';
import { createTaskDependency, deleteTaskDependency } from '../../api/taskDependencyApi';
import type { TaskScheduleDates } from '../../logic/dependencyRules';

// Reuse an empty array when a task has no checklist items.
// This avoids creating a new empty array every time the component renders.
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

    // Track comment updates so the comment list can refresh after a new comment is added.
    const [commentsRefreshKey, setCommentsRefreshKey] = useState(0);

    // Refresh the activity history after a dependency change is recorded.
    const [auditRefreshKey, setAuditRefreshKey] = useState(0);

    // Store temporary checklist status changes while they are being saved.
    // This allows the checkbox to reflect the selected status immediately.
    const [subtaskStatusOverrides, setSubtaskStatusOverrides] = useState<
        Record<string, Task['status']>
    >({});

    // Track which checklist items are currently being updated.
    // This prevents the same item from being updated multiple times at once.
    const [savingSubtaskIds, setSavingSubtaskIds] = useState<Set<string>>(() => new Set());

    // Store the currently selected project.
    // Use the existing task's project when editing, or the initial project when creating.
    const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
        () => task?.project_id ?? initialProjectId ?? null,
    );

    // Keep separate input values for checklist items belonging to different parent tasks.
    // Using the parent task ID as the key prevents one input from overwriting another.
    const [checklistTitles, setChecklistTitles] = useState<Record<string, string>>({});

    // Remember the ID of a newly created task.
    // This allows the remaining task details and tag assignments to be saved again
    // without accidentally creating another task if a later operation fails.
    const createdTaskId = useRef<string | null>(null);

    // Track which checklist item is currently being edited.
    const [editingChecklistId, setEditingChecklistId] = useState<string | null>(null);

    // Store the updated title while the user is editing a checklist item.
    const [editingChecklistTitle, setEditingChecklistTitle] = useState('');

    // Build checklist lookups whenever the shared task list changes.
    // Grouping the items here avoids repeatedly filtering the entire task list in the JSX.
    const { checklistItemsByParentId, checklistProgressByParentId } = useMemo(() => {
        const itemsByParentId = new Map<string, Task[]>();
        const progressCounts = new Map<string, { totalItems: number; completedItems: number }>();

        // Only include active checklist items.
        // Archived and deleted tasks should not appear in the active checklist or its progress.
        for (const item of tasks) {
            if (
                item.parent_task_id === null ||
                item.archived_at !== null ||
                item.deleted_at !== null
            ) {
                continue;
            }

            // Group each checklist item under its parent task ID.
            const parentId = item.parent_task_id;
            const parentItems = itemsByParentId.get(parentId) ?? [];

            parentItems.push(item);
            itemsByParentId.set(parentId, parentItems);

            // Keep track of the total and completed checklist items for each parent.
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

        // Convert the collected counts into checklist progress information.
        // The percentage is used by the progress indicator in the dialog.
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

    // Retrieve the selected task's checklist items and progress from the lookup Maps.
    // If there is no selected task or no checklist items, use the shared empty array.
    const subtasks = task
        ? (checklistItemsByParentId.get(task.id) ?? EMPTY_CHECKLIST_ITEMS)
        : EMPTY_CHECKLIST_ITEMS;

    const checklistProgress = task ? (checklistProgressByParentId.get(task.id) ?? null) : null;

    // Check whether the selected task is allowed to contain additional checklist items.
    // Only top-level active tasks can contain checklist items.
    const canAddSubtask = task ? canAddChecklistItem(task, tasks) : false;

    // Track the prerequisite task selected by the user when adding a dependency.
    const [selectedDependencyId, setSelectedDependencyId] = useState('');

    // Store validation errors when a dependency cannot be added.
    const [dependencyError, setDependencyError] = useState('');

    // Create a lookup Map so dependency task details can be retrieved using their IDs.
    // This avoids repeatedly searching through the task array.
    const tasksById = useMemo(() => new Map(tasks.map((item) => [item.id, item])), [tasks]);

    // Get the prerequisite tasks that the currently selected task depends on.
    const taskDependencies = useMemo(
        () => (task ? dependencies.filter((dependency) => dependency.task_id === task.id) : []),
        [task, dependencies],
    );

    // Find tasks that depend on the currently selected task.
    // These are displayed separately under the "Required By" section.
    const tasksDependingOnCurrentTask = useMemo(
        () =>
            task
                ? dependencies.filter((dependency) => dependency.depends_on_task_id === task.id)
                : [],
        [task, dependencies],
    );

    // Store the IDs of existing prerequisite tasks.
    // This prevents the user from adding the same dependency more than once.
    const existingDependencyIds = useMemo(
        () => new Set(taskDependencies.map((dependency) => dependency.depends_on_task_id)),
        [taskDependencies],
    );

    // Build the list of tasks that can be selected as prerequisites.
    // Dependencies are limited to active main tasks in the same project.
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

    // Close the dialog and discard the unsaved form draft when Escape is pressed.
    function handleDialogCancel(e: React.SyntheticEvent<HTMLDialogElement>) {
        e.preventDefault();

        // Use the current user's ID and task ID to identify the correct saved draft.
        const draftKey = getFormDraftKey(user?.id ?? 'anonymous', 'task', task?.id);
        clearFormDraft(draftKey);

        onClose();
    }

    // Keep keyboard focus within the open task dialog.
    function handleDialogKeyDown(e: React.KeyboardEvent<HTMLDialogElement>) {
        if (e.key !== 'Tab') return;

        const dialog = dialogRef.current;
        if (!dialog) return;

        // Get all visible, enabled elements that can receive keyboard focus.
        const focusableElements = Array.from(
            dialog.querySelectorAll<HTMLElement>(
                'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
            ),
        ).filter(
            (element) =>
                element.getAttribute('aria-hidden') !== 'true' &&
                element.getClientRects().length > 0,
        );

        // Keep focus on the dialog if it has no focusable controls.
        if (focusableElements.length === 0) {
            e.preventDefault();
            dialog.focus();
            return;
        }

        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];
        const activeElement = document.activeElement;

        // Move focus to the last control when Shift + Tab is pressed
        // on the dialog container, the first control, or outside the dialog.
        if (
            e.shiftKey &&
            (activeElement === dialog ||
                activeElement === firstElement ||
                !dialog.contains(activeElement))
        ) {
            e.preventDefault();
            lastElement.focus();
        }
        // Move focus to the first control when Tab is pressed
        // on the dialog container, the last control, or outside the dialog.
        else if (
            !e.shiftKey &&
            (activeElement === dialog ||
                activeElement === lastElement ||
                !dialog.contains(activeElement))
        ) {
            e.preventDefault();
            firstElement.focus();
        }
    }

    // Open the native dialog when the component is mounted.
    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        // Remember the element that opened the task dialog.
        const previousActiveElement = document.activeElement as HTMLElement;

        // Open the dialog as a modal.
        dialog.showModal();

        // Focus the dialog container instead of automatically selecting a form field.
        dialog.focus();

        // Close the dialog and restore focus when the component is removed.
        return () => {
            if (dialog.open) {
                dialog.close();
            }

            if (previousActiveElement.isConnected) {
                previousActiveElement.focus();
            }
        };
    }, []);

    // Add a prerequisite relationship to the selected task.
    async function handleAddDependency() {
        // Stop if the required information is missing or dependency data is unavailable.
        if (!task || !selectedDependencyId || isLoadingDependencies || sharedDependencyError) {
            return;
        }

        // Retrieve the prerequisite task's title before clearing the selection.
        const dependencyTitle = tasksById.get(selectedDependencyId)?.title ?? 'Unavailable task';

        // Prevent adding a prerequisite that is already linked to this task.
        if (existingDependencyIds.has(selectedDependencyId)) {
            setDependencyError('This task is already a dependency.');
            return;
        }

        try {
            // Create the dependency and check for circular relationships.
            const newDependency = await createTaskDependency(
                task.id,
                selectedDependencyId,
                dependencies,
            );

            // Update shared state so the new relationship appears immediately.
            addDependencyToState(newDependency);

            setSelectedDependencyId('');
            setDependencyError('');

            try {
                // Record the newly added dependency in the task's activity history.
                await addAuditLog({
                    entity: 'task',
                    entityId: task.id,
                    action: 'updated',
                    changes: {
                        dependency_added: {
                            old: null,
                            new: {
                                task_id: selectedDependencyId,
                                title: dependencyTitle,
                            },
                        },
                    },
                });

                // Refresh the activity history after the audit record is saved.
                setAuditRefreshKey((previous) => previous + 1);

                showToast('Task dependency added successfully.', 'success');
            } catch (auditError) {
                // Keep the dependency even if its activity record could not be saved.
                console.error('Unable to record added task dependency:', auditError);
                showToast('Dependency added, but its activity could not be recorded.', 'error');
            }
        } catch (error) {
            // Display the specific validation error when a circular dependency is detected.
            if (
                error instanceof Error &&
                error.message === 'This dependency would create a circular relationship.'
            ) {
                setDependencyError(error.message);
                return;
            }

            // Log unexpected errors and inform the user that the operation failed.
            console.error('Unable to add task dependency:', error);
            showToast('Unable to add this task dependency.', 'error');
        }
    }

    // Remove an existing prerequisite relationship from the selected task.
    async function handleRemoveDependency(dependencyId: string) {
        // Prevent changes while dependency data is loading or has failed to load.
        if (!task || isLoadingDependencies || sharedDependencyError) return;

        // Retrieve the dependency before deleting it so its task name can be recorded.
        const dependency = dependencies.find((item) => item.id === dependencyId);

        if (!dependency) return;

        const dependencyTitle =
            tasksById.get(dependency.depends_on_task_id)?.title ?? 'Unavailable task';

        try {
            // Delete the relationship from the database before updating shared state.
            await deleteTaskDependency(dependencyId);
            removeDependencyFromState(dependencyId);

            try {
                // Record the removed dependency in the task's activity history.
                await addAuditLog({
                    entity: 'task',
                    entityId: task.id,
                    action: 'updated',
                    changes: {
                        dependency_removed: {
                            old: {
                                task_id: dependency.depends_on_task_id,
                                title: dependencyTitle,
                            },
                            new: null,
                        },
                    },
                });

                // Refresh the activity history after the audit record is saved.
                setAuditRefreshKey((previous) => previous + 1);

                showToast('Task dependency removed successfully.', 'success');
            } catch (auditError) {
                // Keep the dependency removal even if its activity record could not be saved.
                console.error('Unable to record removed task dependency:', auditError);
                showToast('Dependency removed, but its activity could not be recorded.', 'error');
            }
        } catch (error) {
            console.error('Unable to remove task dependency:', error);
            showToast('Unable to remove this task dependency.', 'error');
        }
    }

    // Update the schedule of a dependent task when its dates need to be adjusted.
    async function handleRescheduleTask(
        taskId: string,
        dates: TaskScheduleDates,
    ): Promise<boolean> {
        // Disable the automatic refresh and success notification because this function
        // handles the result and displays its own message.
        const success = await editTask(taskId, dates, { refresh: false, showToast: false });

        if (success) {
            showToast('Dependent task rescheduled successfully.', 'success');
        } else {
            showToast('Unable to reschedule the dependent task.', 'error');
        }

        return success;
    }

    // Handle both task creation and task editing, including their tag assignments.
    async function handleSubmit({ tagIds, ...taskData }: TaskFormSubmitData): Promise<boolean> {
        let taskId: string;
        let success = true;

        const isEditingExistingTask = Boolean(task);
        const isRetryingCreation = !task && Boolean(createdTaskId.current);

        // Determine whether to use the existing task ID or create a new task.
        if (task) {
            taskId = task.id;
        } else if (createdTaskId.current) {
            // Reuse the previously created task ID when retrying a failed save.
            // This prevents duplicate task records.
            taskId = createdTaskId.current;
        } else {
            // Create the task first so its ID is available for saving tag assignments.
            const createdTask = await addTaskWithResult(taskData);
            if (!createdTask) return false;
            taskId = createdTask.id;
            createdTaskId.current = taskId;
        }

        let previousTagIds: string[] = [];
        let tagSaveAttempted = false;

        try {
            // Retrieve the current tag assignments before replacing them.
            // These IDs are needed if the new tag assignments have to be rolled back.
            previousTagIds = await getTaskTagIds(taskId);

            const previousTagIdSet = new Set(previousTagIds);
            const selectedTagIdSet = new Set(tagIds);

            // Compare the old and selected tag IDs to identify changes.
            const addedTagIds = tagIds.filter((id) => !previousTagIdSet.has(id));
            const removedTagIds = previousTagIds.filter((id) => !selectedTagIdSet.has(id));

            const additionalAuditChanges: Record<string, AuditChange> = {};

            // Record tag changes in the audit history when editing an existing task.
            // Initial task creation does not need these additional tag-change records.
            if (isEditingExistingTask && (addedTagIds.length > 0 || removedTagIds.length > 0)) {
                // Retrieve tag names so the audit history contains readable names instead of IDs.
                const changedTagIds = [...addedTagIds, ...removedTagIds];
                const changedTags = await getTagsByIds(changedTagIds);

                const tagNamesById = new Map(changedTags.map((tag) => [tag.id, tag.name]));

                // Record the names of tags added to the task.
                if (addedTagIds.length > 0) {
                    additionalAuditChanges.tags_added = {
                        old: null,
                        new: addedTagIds
                            .map((id) => tagNamesById.get(id))
                            .filter((name): name is string => typeof name === 'string'),
                    };
                }

                // Record the names of tags removed from the task.
                if (removedTagIds.length > 0) {
                    additionalAuditChanges.tags_removed = {
                        old: removedTagIds
                            .map((id) => tagNamesById.get(id))
                            .filter((name): name is string => typeof name === 'string'),
                        new: null,
                    };
                }
            }

            // Save the selected tag assignments before updating the task's remaining fields.
            // Keep track of the attempt so the previous assignments can be restored if needed.
            tagSaveAttempted = true;
            await saveTaskTagIds(taskId, tagIds);

            // Update the task when editing an existing record or retrying a previous creation.
            // A newly created task already received its initial task data above.
            if (isEditingExistingTask || isRetryingCreation) {
                success = await editTask(taskId, taskData, {
                    refresh: false,
                    additionalAuditChanges,
                });
            }

            // Restore the previous tag assignments if updating the task fields fails.
            if (!success) {
                await saveTaskTagIds(taskId, previousTagIds);
                return false;
            }

            // Notify other components that task tag assignments have changed.
            // This allows components using the shared tag state to refresh their data.
            notifyTaskTagsChanged();
        } catch (error) {
            console.error('Unable to save task or tag changes:', error);

            // Attempt to restore the previous tag assignments if saving was attempted.
            // This helps prevent the task from being left with partially updated tag data.
            if (tagSaveAttempted) {
                try {
                    await saveTaskTagIds(taskId, previousTagIds);
                } catch (rollbackError) {
                    // Log rollback failures separately because the original save has already failed.
                    console.error('Unable to restore previous task tags:', rollbackError);
                }
            }

            showToast('Task saved, but its tags could not be saved. Please try again.', 'error');
            return false;
        }

        // Close the dialog only after the task and its tag assignments have been saved successfully.
        onClose();
        return true;
    }

    // Add a checklist item under the specified parent task.
    async function handleAddChecklistItem(parentTask: Task) {
        const title = checklistTitles[parentTask.id] ?? '';

        // Check both the parent task's checklist rules and the entered title before creating the item.
        if (!canAddChecklistItem(parentTask, tasks) || !validateChecklistTitle(title)) {
            return;
        }

        // Create the checklist item as a task and inherit the parent's project and section.
        const success = await addTask({
            title: title.trim(),
            priority: 'Medium',
            status: 'To Do',
            parent_task_id: parentTask.id,
            project_id: parentTask.project_id,
            section_id: parentTask.section_id,
        });

        // Clear only the input belonging to this parent after successful creation.
        if (success) {
            setChecklistTitles((previous) => ({ ...previous, [parentTask.id]: '' }));
        }
    }

    // Toggle a checklist item's status between Done and To Do.
    async function handleSubtaskStatusChange(subtask: Task) {
        // Prevent another status update while the current request is still running.
        if (savingSubtaskIds.has(subtask.id)) return;

        const currentStatus = subtaskStatusOverrides[subtask.id] ?? subtask.status;
        const nextStatus = currentStatus === 'Done' ? 'To Do' : 'Done';

        // Update the checkbox immediately while the database request is being processed.
        setSubtaskStatusOverrides((previous) => ({ ...previous, [subtask.id]: nextStatus }));

        // Mark this checklist item as being saved so its checkbox cannot be changed again yet.
        setSavingSubtaskIds((previous) => new Set(previous).add(subtask.id));

        await editTask(subtask.id, { status: nextStatus }, { refresh: false });

        // Remove the temporary status override after the update request finishes.
        // The displayed status will then use the task data from shared state.
        setSubtaskStatusOverrides((previous) => {
            const updated = { ...previous };
            delete updated[subtask.id];
            return updated;
        });

        // Remove the task ID from the saving set so the checkbox becomes available again.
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

    // Cancel checklist editing and discard the unsaved title.
    function handleCancelEditingChecklistItem() {
        setEditingChecklistId(null);
        setEditingChecklistTitle('');
    }

    // Save the updated checklist title without closing the task dialog.
    async function handleSaveChecklistItem(itemId: string) {
        const trimmedTitle = editingChecklistTitle.trim();

        // Prevent saving an empty or invalid checklist title.
        if (!validateChecklistTitle(trimmedTitle)) {
            showToast('Checklist title cannot be empty.', 'error');
            return;
        }

        // Update only the checklist item's title.
        const success = await editTask(itemId, { title: trimmedTitle }, { refresh: false });

        // Exit editing mode only when the update succeeds.
        if (success) {
            setEditingChecklistId(null);
            setEditingChecklistTitle('');
        }
    }

    // Delete a checklist item and its nested items without closing the dialog.
    async function handleDeleteChecklistItem(itemId: string) {
        // Retrieve the nested items before deleting the selected checklist item.
        // This allows the component to check whether the item being edited is also being deleted.
        const nestedItems = checklistItemsByParentId.get(itemId) ?? EMPTY_CHECKLIST_ITEMS;

        const success = await removeTask(itemId);

        // Clear the editing state if the deleted item or one of its nested items was being edited.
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
            onKeyDown={handleDialogKeyDown}
            tabIndex={-1}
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
                            {/* Show completion progress for the selected task's direct checklist items. */}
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
                            {/* Display the input for adding a checklist item when the parent allows it. */}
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
                            {/* Display an empty-state message when the task has no active checklist items. */}
                            {subtasks.length === 0 ? (
                                <p>No checklist yet.</p>
                            ) : (
                                <ul className="subtask-list">
                                    {subtasks.map((subtask) => {
                                        // Retrieve the nested checklist items and progress for this subtask.
                                        const nestedItems =
                                            checklistItemsByParentId.get(subtask.id) ??
                                            EMPTY_CHECKLIST_ITEMS;
                                        const nestedProgress =
                                            checklistProgressByParentId.get(subtask.id) ?? null;

                                        // Check whether this subtask can contain another checklist level.
                                        const canAddNestedItem = canAddChecklistItem(
                                            subtask,
                                            tasks,
                                        );

                                        return (
                                            <li key={subtask.id}>
                                                {/* Level 2: Direct checklist item belonging to the main task. */}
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
                                                    {/* Show the title input and save controls when this item is being edited. */}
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
                                                        // Otherwise, display the checklist title and its available actions.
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

                                                {/* Show the completion progress of this subtask's nested checklist items. */}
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

                                                {/* Level 3: Nested checklist items belonging to the Level 2 item. */}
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
                                                                    {/* Allow the nested checklist item's title to be edited. */}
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
                                                                        // Display the nested item's title and editing/deletion actions.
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

                                                {/* Only Level 2 checklist items can contain Level 3 nested items. */}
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

                            {/* Inform the user while dependency information is being loaded. */}
                            {isLoadingDependencies && <p>Loading task dependencies...</p>}

                            {/* Display the shared dependency loading error and allow the user to retry. */}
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

                            {/* Allow the user to select and add an existing prerequisite task. */}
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

                            {/* Show validation errors, such as an attempt to create a circular dependency. */}
                            {dependencyError && (
                                <p className="task-form-error" role="alert">
                                    {dependencyError}
                                </p>
                            )}

                            {/* Display the prerequisite tasks or an empty-state message. */}
                            {taskDependencies.length === 0 ? (
                                <p>No dependencies added yet.</p>
                            ) : (
                                <ul className="dependency-list">
                                    {taskDependencies.map((dependency) => {
                                        // Retrieve the prerequisite task using its ID.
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
                                                                : dependencyTask.archived_at !==
                                                                    null
                                                                  ? `Archived and incomplete - ${dependencyTask.status}`
                                                                  : `Incomplete - ${dependencyTask.status}`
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

                            {/* Show tasks that have the selected task as their prerequisite. */}
                            {tasksDependingOnCurrentTask.length === 0 ? (
                                <p>No tasks depend on this task.</p>
                            ) : (
                                <ul className="dependency-list">
                                    {tasksDependingOnCurrentTask.map((dependency) => {
                                        // Retrieve the task that depends on the currently selected task.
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
                            {/* Display existing comments for the selected task. */}
                            <CommentList taskId={task.id} refreshKey={commentsRefreshKey} />

                            {/* Refresh the comment list after a new comment has been added. */}
                            <CommentForm
                                taskId={task.id}
                                onCommentAdded={() =>
                                    setCommentsRefreshKey((previous) => previous + 1)
                                }
                            />
                        </section>

                        <section className="task-dialog-history">
                            {/* Display the audit history of changes made to the selected task. */}
                            <AuditHistoryPanel
                                entity="task"
                                entityId={task.id}
                                refreshKey={auditRefreshKey}
                            />
                        </section>
                    </div>
                )}
            </TaskForm>
        </dialog>
    );
}
