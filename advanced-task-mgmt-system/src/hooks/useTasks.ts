import {
    createTask,
    getTasks,
    updateTask,
    deleteTask,
    restoreTask,
    duplicateTask as duplicateTaskApi,
    archiveTask as archiveTaskApi,
    restoreArchivedTask as restoreArchivedTaskApi,
    getRecurringOccurrence,
    createRecurringOccurrence,
} from '../api/taskApi';
import { getNextRecurrenceDate } from '../logic/recurrenceRules';
import type { CreateTaskInput, UpdateTaskInput } from '../api/taskApi';
import type { Task, TaskDependency } from '../types/task';
import type { AuditChange } from '../types/audit';
import { useTaskState, useAppStatus } from '../state/StateContext';
import { useToast } from '../state/ToastContext';
import { canAddChecklistItem, validateChecklistTitle, getTaskDepth } from '../logic/checklistRules';
import { getTaskDependencies } from '../api/taskDependencyApi';
import { orderTasksByDependencies } from '../logic/dependencyRules';
import { useCallback } from 'react';

export function useTasks() {
    // Access the shared task state and dispatch function for updating task data.
    const { tasks, dispatch } = useTaskState();
    const { refreshData } = useAppStatus();

    // Display success and error notifications after task operations.
    const { showToast } = useToast();

    // Determine the task's label from its position in the task hierarchy.
    // useCallback keeps the same function reference between renders unless its dependencies change.
    const getTaskLabel = useCallback(
        (task: Task): string => {
            const depth = getTaskDepth(task, tasks);

            if (depth === 2) return 'Subtask';
            if (depth === 3) return 'Checklist';

            return 'Task';
        },
        [tasks],
    );

    // Determine the label of a new task based on the depth of its parent.
    const getNewTaskLabel = useCallback(
        (parentTaskId?: string | null): string => {
            if (!parentTaskId) return 'Task';

            const parentTask = tasks.find((item) => item.id === parentTaskId);
            const depth = parentTask ? getTaskDepth(parentTask, tasks) + 1 : 2;

            if (depth === 2) return 'Subtask';
            if (depth === 3) return 'Checklist';

            return 'Task';
        },
        [tasks],
    );

    // Create a task and return its saved record, including its generated database ID.
    const addTaskWithResult = useCallback(
        async (task: CreateTaskInput): Promise<Task | null> => {
            const taskLabel = getNewTaskLabel(task.parent_task_id);

            // Validate checklist items before sending them to Supabase.
            if (task.parent_task_id) {
                const parentTask = tasks.find((item) => item.id === task.parent_task_id);

                // Ensure the parent exists and allows another level of nesting.
                // This prevents checklist items from exceeding the supported hierarchy depth.
                if (!parentTask || !canAddChecklistItem(parentTask, tasks)) {
                    showToast(
                        `Unable to add ${taskLabel.toLowerCase()}. Invalid parent task.`,
                        'error',
                    );
                    return null;
                }

                // Reject titles containing only whitespace so checklist items have meaningful names.
                if (!validateChecklistTitle(task.title)) {
                    showToast(`${taskLabel} title cannot be empty.`, 'error');
                    return null;
                }
            }

            try {
                // Save the new task in Supabase through the API function.
                const createdTask = await createTask(task);

                // Add nested tasks to the existing list, while placing normal tasks at the beginning.
                if (createdTask.parent_task_id) {
                    dispatch({ type: 'ADD_TASK', payload: createdTask });
                } else {
                    dispatch({ type: 'PREPEND_TASK', payload: createdTask });
                }

                showToast(`${taskLabel} "${createdTask.title}" created successfully.`, 'success');
                return createdTask;
            } catch (error) {
                // Log the original error for debugging while displaying a simpler message to the user.
                console.error(`Unable to create task ${taskLabel.toLowerCase()}:`, error);
                showToast(`Failed to create ${taskLabel.toLowerCase()} "${task.title}".`, 'error');
                return null;
            }
        },
        [tasks, dispatch, showToast, getNewTaskLabel],
    );

    // Provide a boolean result for components that only need to know whether creation succeeded.
    const addTask = useCallback(
        async (task: CreateTaskInput): Promise<boolean> => {
            return (await addTaskWithResult(task)) !== null;
        },
        [addTaskWithResult],
    );

    // Update an existing task using its ID and the fields that need to change.
    const editTask = useCallback(
        async (
            taskId: string,
            updates: UpdateTaskInput,
            options: {
                refresh?: boolean;
                showToast?: boolean;
                completedDependencyTaskIds?: ReadonlySet<string>;
                additionalAuditChanges?: Record<string, AuditChange>;
            } = {},
        ): Promise<boolean> => {
            const currentTask = tasks.find((task) => task.id === taskId);
            const taskTitle = updates.title ?? currentTask?.title ?? 'Task';
            const taskLabel = currentTask ? getTaskLabel(currentTask) : 'Task';

            try {
                // Check task dependencies before allowing a task to be marked as Done.
                if (updates.status === 'Done') {
                    const allDependencies = await getTaskDependencies();
                    const currentTasks = await getTasks();

                    // Find required tasks that are still incomplete.
                    const unresolvedDependencies = allDependencies.filter((dependency) => {
                        if (dependency.task_id !== taskId) return false;

                        // During bulk updates, treat dependencies completed earlier in the same
                        // operation as completed even if the original task data is not refreshed.
                        if (
                            options.completedDependencyTaskIds?.has(dependency.depends_on_task_id)
                        ) {
                            return false;
                        }

                        const requiredTask = currentTasks.find(
                            (task) => task.id === dependency.depends_on_task_id,
                        );

                        return !requiredTask || requiredTask.status !== 'Done';
                    });

                    // Prevent completion when at least one required task is unfinished.
                    if (unresolvedDependencies.length > 0) {
                        const requiredTaskTitle =
                            currentTasks.find((task) =>
                                unresolvedDependencies.some(
                                    (dependency) => dependency.depends_on_task_id === task.id,
                                ),
                            )?.title ?? 'the required task';

                        if (options.showToast !== false) {
                            showToast(
                                `Cannot complete this yet. Finish "${requiredTaskTitle}" first.`,
                                'error',
                            );
                        }

                        return false;
                    }
                }

                // Save the task changes and include any additional audit information.
                const updatedTask = await updateTask(
                    taskId,
                    updates,
                    options.additionalAuditChanges,
                );

                // Update the shared task state with the saved database record.
                dispatch({ type: 'UPDATE_TASK', payload: updatedTask });

                // Generate the next recurring occurrence only when the task changes
                // from an unfinished status to Done, not on every subsequent edit.
                const newlyCompleted =
                    currentTask?.status !== 'Done' && updatedTask.status === 'Done';

                if (newlyCompleted && updatedTask.recurrence) {
                    try {
                        // Check whether the next occurrence already exists to avoid duplicates.
                        const existingOccurrence = await getRecurringOccurrence(updatedTask.id);

                        if (!existingOccurrence) {
                            // Retrieve the latest tasks and follow the recurrence source links
                            // to find the original task in the recurrence series.
                            const allTasks = await getTasks();
                            let originalTask = updatedTask;

                            while (originalTask.recurrence_source_id) {
                                const parentTask = allTasks.find(
                                    (task) => task.id === originalTask.recurrence_source_id,
                                );
                                if (!parentTask) break;
                                originalTask = parentTask;
                            }

                            // Calculate the next start and due dates using the recurrence rules.
                            // The original day of the month is supplied to preserve the intended schedule.
                            const nextStartDate = updatedTask.start_date
                                ? getNextRecurrenceDate(
                                      updatedTask.start_date,
                                      updatedTask.recurrence,
                                      originalTask.start_date
                                          ? Number(originalTask.start_date.slice(8, 10))
                                          : undefined,
                                  )
                                : null;

                            const nextDueDate = updatedTask.due_date
                                ? getNextRecurrenceDate(
                                      updatedTask.due_date,
                                      updatedTask.recurrence,
                                      originalTask.due_date
                                          ? Number(originalTask.due_date.slice(8, 10))
                                          : undefined,
                                  )
                                : null;

                            // Prepare the next task with the same main details but a fresh
                            // status and a link to the task that generated this occurrence.
                            const nextOccurrence: CreateTaskInput = {
                                title: updatedTask.title,
                                description: updatedTask.description,
                                priority: updatedTask.priority,
                                status: 'To Do',
                                project_id: updatedTask.project_id,
                                section_id: updatedTask.section_id,
                                assignee_id: updatedTask.assignee_id,
                                start_date: nextStartDate,
                                due_date: nextDueDate,
                                recurrence: updatedTask.recurrence,
                                recurrence_source_id: updatedTask.id,
                            };

                            // Create the next occurrence in Supabase and add it to shared state.
                            const createdOccurrence = await createRecurringOccurrence(
                                updatedTask,
                                nextOccurrence,
                            );

                            dispatch({
                                type: 'PREPEND_TASK',
                                payload: createdOccurrence,
                            });
                        }
                    } catch (recurrenceError) {
                        // Keep the completed task saved even if creating its next occurrence fails.
                        console.error('Unable to create the next recurring task:', recurrenceError);

                        if (options.showToast !== false) {
                            showToast(
                                'Task completed, but its next recurring occurrence could not be created.',
                                'error',
                            );
                        }
                    }
                }

                // Refresh shared application data unless the caller is managing updates itself.
                if (options.refresh !== false) {
                    await refreshData();
                }

                if (options.showToast !== false) {
                    const updatedTaskLabel = getTaskLabel(updatedTask);

                    // Use a different message when the task title has also changed.
                    if (updates.title !== undefined && currentTask?.title !== updatedTask.title) {
                        showToast(
                            `${updatedTaskLabel} "${currentTask?.title}" updated to "${updatedTask.title}" successfully.`,
                            'success',
                        );
                    } else {
                        showToast(
                            `${updatedTaskLabel} "${updatedTask.title}" updated successfully.`,
                            'success',
                        );
                    }
                }

                return true;
            } catch (error) {
                console.error('Unable to update task:', error);

                if (options.showToast !== false) {
                    showToast(
                        `Failed to update ${taskLabel.toLowerCase()} "${taskTitle}".`,
                        'error',
                    );
                }

                return false;
            }
        },
        [tasks, dispatch, refreshData, showToast, getTaskLabel],
    );

    // Restore a soft-deleted task and its nested checklist items.
    const undoDeleteTask = useCallback(
        async (taskId: string): Promise<void> => {
            try {
                // Restore the task and its descendants in Supabase.
                const restoredTasks = await restoreTask(taskId);

                // Find the restored parent task for the success notification.
                const restoredTask = restoredTasks.find((task) => task.id === taskId);

                if (!restoredTask) {
                    throw new Error('Unable to find the restored task.');
                }

                // Update all restored records in shared state so the task hierarchy is displayed again.
                dispatch({ type: 'RESTORE_TASKS', payload: restoredTasks });

                showToast(`Task "${restoredTask.title}" restored successfully.`, 'success');
            } catch (error) {
                console.error('Unable to restore task:', error);
                showToast(
                    `Failed to restore task "${tasks.find((task) => task.id === taskId)?.title ?? 'task'}".`,
                    'error',
                );
            }
        },
        [tasks, dispatch, showToast],
    );

    // Duplicate an existing task as a separate database record.
    const duplicateTask = useCallback(
        async (task: Task): Promise<boolean> => {
            try {
                // Create the duplicate through the API and add it to the beginning of the task list.
                const duplicatedTask = await duplicateTaskApi(task);
                dispatch({ type: 'PREPEND_TASK', payload: duplicatedTask });

                showToast(`Task "${task.title}" duplicated successfully.`, 'success');
                return true;
            } catch (error) {
                console.error('Unable to duplicate task:', error);
                showToast(`Failed to duplicate task "${task.title}".`, 'error');
                return false;
            }
        },
        [dispatch, showToast],
    );

    // Restore a previously archived task without permanently deleting its record.
    const restoreArchivedTask = useCallback(
        async (taskId: string): Promise<boolean> => {
            try {
                // Restore the archived task through the API and update shared state.
                const restoredTask = await restoreArchivedTaskApi(taskId);
                dispatch({ type: 'UPDATE_TASK', payload: restoredTask });

                showToast(`Task "${restoredTask.title}" restored successfully.`, 'success');
                return true;
            } catch (error) {
                console.error('Unable to restore archived task:', error);
                showToast(
                    `Failed to restore task "${tasks.find((task) => task.id === taskId)?.title ?? 'task'}".`,
                    'error',
                );
                return false;
            }
        },
        [tasks, dispatch, showToast],
    );

    // Archive a task so it is removed from the active task view but can still be restored.
    const archiveTask = useCallback(
        async (taskId: string): Promise<boolean> => {
            try {
                // Update the task's archive state in Supabase and synchronize shared state.
                const archivedTask = await archiveTaskApi(taskId);
                dispatch({ type: 'UPDATE_TASK', payload: archivedTask });

                // Provide an Undo action that restores the archived task.
                showToast(`Task "${archivedTask.title}" archived.`, 'success', {
                    label: 'Undo',
                    onClick: () => {
                        restoreArchivedTask(taskId);
                    },
                });

                return true;
            } catch (error) {
                console.error('Unable to archive task:', error);
                showToast(
                    `Failed to archive task "${tasks.find((task) => task.id === taskId)?.title ?? 'task'}".`,
                    'error',
                );
                return false;
            }
        },
        [tasks, dispatch, showToast, restoreArchivedTask],
    );

    // Update multiple selected tasks while reusing the validation and saving logic in editTask.
    const bulkEditTasks = useCallback(
        async (
            taskIds: string[],
            updates: UpdateTaskInput,
        ): Promise<{ updatedCount: number; failedCount: number }> => {
            let updatedCount = 0;
            let failedCount = 0;
            let taskIdsInDependencyOrder = taskIds;

            // When completing multiple tasks, process them in dependency order so
            // required tasks can be completed before the tasks that depend on them.
            if (updates.status === 'Done') {
                let dependencies: TaskDependency[];
                try {
                    dependencies = await getTaskDependencies();
                } catch (error) {
                    console.error('Unable to load dependencies for bulk completion:', error);
                    showToast(
                        'Unable to verify task dependencies. No tasks were updated.',
                        'error',
                    );
                    return { updatedCount: 0, failedCount: taskIds.length };
                }

                taskIdsInDependencyOrder = orderTasksByDependencies(taskIds, dependencies);
            }

            // Track tasks successfully completed during this bulk operation.
            const completedTaskIds = new Set<string>();

            // Update tasks one by one so each task keeps its existing
            // Supabase saving, audit history and recurring-task behaviour.
            for (const taskId of taskIdsInDependencyOrder) {
                const success = await editTask(taskId, updates, {
                    refresh: false,
                    showToast: false,
                    completedDependencyTaskIds: completedTaskIds,
                });

                if (success) {
                    updatedCount++;
                    if (updates.status === 'Done') {
                        completedTaskIds.add(taskId);
                    }
                } else {
                    failedCount++;
                }
            }

            // Display one summary notification after all selected tasks have been processed.
            if (failedCount === 0) {
                showToast(`${updatedCount} tasks updated successfully.`, 'success');
            } else {
                showToast(`${updatedCount} tasks updated. ${failedCount} tasks failed.`, 'error');
            }

            return { updatedCount, failedCount };
        },
        [editTask, showToast],
    );

    // Soft-delete a task so it can still be recovered instead of permanently removing its record.
    const removeTask = useCallback(
        async (taskId: string): Promise<boolean> => {
            const currentTask = tasks.find((task) => task.id === taskId);
            const taskLabel = currentTask ? getTaskLabel(currentTask) : 'Task';

            try {
                // Record the deletion in Supabase.
                const deletedTask = await deleteTask(taskId);

                // Remove the task from the current active shared state.
                dispatch({ type: 'DELETE_TASK', payload: taskId });

                // Allow the user to undo the deletion through the success notification.
                showToast(
                    `${getTaskLabel(deletedTask)} "${deletedTask.title}" deleted.`,
                    'success',
                    {
                        label: 'Undo',
                        onClick: () => {
                            undoDeleteTask(taskId);
                        },
                    },
                );

                return true;
            } catch (error) {
                console.error('Unable to delete task:', error);
                showToast(
                    `Failed to delete ${taskLabel.toLowerCase()} "${currentTask?.title ?? 'task'}".`,
                    'error',
                );
                return false;
            }
        },
        [tasks, dispatch, showToast, undoDeleteTask, getTaskLabel],
    );

    // Expose task operations so components can use the required functionality
    // without directly handling API requests or shared-state updates.
    return {
        addTask,
        addTaskWithResult,
        editTask,
        bulkEditTasks,
        removeTask,
        duplicateTask,
        archiveTask,
        restoreArchivedTask,
    };
}
