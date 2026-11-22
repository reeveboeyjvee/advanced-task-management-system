import { createTask, getTasks, updateTask, deleteTask, restoreTask, duplicateTask as duplicateTaskApi,
    archiveTask as archiveTaskApi, restoreArchivedTask as restoreArchivedTaskApi, getRecurringOccurrence,
    createRecurringOccurrence
} from '../api/taskApi';
import { getNextRecurrenceDate } from '../logic/recurrenceRules';
import type { CreateTaskInput, UpdateTaskInput } from '../api/taskApi';
import type { Task, TaskDependency } from '../types/task';
import { useTaskState, useAppStatus } from '../state/StateContext';
import { useToast } from '../state/ToastContext';
import { canAddChecklistItem, validateChecklistTitle } from '../logic/checklistRules';
import { getTaskDependencies } from '../api/taskDependencyApi';
import { orderTasksByDependencies } from '../logic/dependencyRules';
import { useCallback } from 'react';

export function useTasks() {
    // Get the function used to reload shared task and project data after database changes
    const { tasks, dispatch } = useTaskState();
    const { refreshData } = useAppStatus();

    // Get the function used to display success and error messages to the user
    const { showToast } = useToast();

    // Create a task and return its saved record for callers that need its generated ID.
    const addTaskWithResult = useCallback(async (task: CreateTaskInput): Promise<Task | null> => {
        // Validate checklist items before sending them to Supabase.
        if (task.parent_task_id) {
            const parentTask = tasks.find((item) => item.id === task.parent_task_id);

            // A checklist item must have an existing, active parent below the maximum depth.
            if (!parentTask || !canAddChecklistItem(parentTask, tasks)) {
                showToast('Unable to add checklist item. Invalid parent task.', 'error');
                return null;
            }

            // Prevent empty checklist item titles.
            if (!validateChecklistTitle(task.title)) {
                showToast('Checklist item title cannot be empty.', 'error');
                return null;
            }
        }

        try {
            // Send the new task details to Supabase through the API function
            const createdTask = await createTask(task);

            // New tasks are ordered newest first throughout the application.
            dispatch({ type: 'PREPEND_TASK', payload: createdTask });

            // Show a success message and return true to indicate the operation worked
            showToast(`"${createdTask.title}" created successfully.`, 'success');
            return createdTask;
        } catch (error) {
            // Log the actual error in the browser console to help with debugging
            console.error('Unable to create task:', error);

            // Show an error message and return false if the operation fails
            showToast(`Failed to create "${task.title}".`, 'error');
            return null;
        }
    }, [tasks, dispatch, showToast]);

    // Preserve the boolean result used by checklist creation and other callers.
    const addTask = useCallback(async (task: CreateTaskInput): Promise<boolean> => {
        return (await addTaskWithResult(task)) !== null;
    }, [addTaskWithResult]);

    // Update an existing task by using its ID and the fields that need to change
    const editTask = useCallback(async (
        taskId: string,
        updates: UpdateTaskInput,
        options: {
            refresh?: boolean;
            showToast?: boolean;
            completedDependencyTaskIds?: ReadonlySet<string>;
        } = {}
    ): Promise<boolean> => {
        const currentTask = tasks.find((task) => task.id === taskId);
        const taskTitle = updates.title ?? currentTask?.title ?? 'Task';

        try {
            // Check whether all required dependencies are completed first.
            if (updates.status === 'Done') {
                const allDependencies = await getTaskDependencies();
                const currentTasks = await getTasks();

                const unresolvedDependencies = allDependencies.filter((dependency) => {
                    if (dependency.task_id !== taskId) return false;
                    if (options.completedDependencyTaskIds?.has(dependency.depends_on_task_id)) {
                        return false;
                    }

                    const requiredTask = currentTasks.find(
                        (task) => task.id === dependency.depends_on_task_id
                    );

                    return !requiredTask || requiredTask.status !== 'Done';
                });

                if (unresolvedDependencies.length > 0) {
                    const requiredTaskTitle =
                        currentTasks.find((task) =>
                            unresolvedDependencies.some(
                                (dependency) => dependency.depends_on_task_id === task.id
                            )
                        )?.title ?? 'the required task';

                    if (options.showToast !== false) {
                        showToast(
                            `Cannot complete this yet. Finish "${requiredTaskTitle}" first.`,
                            'error'
                        );
                    }

                    return false;
                }
            }

            // Save the task changes.
            const updatedTask = await updateTask(taskId, updates);
            dispatch({ type: 'UPDATE_TASK', payload: updatedTask });

            // Generate the next occurrence only when the task first becomes Done.
            const newlyCompleted = currentTask?.status !== 'Done' && updatedTask.status === 'Done';

            if (newlyCompleted && updatedTask.recurrence) {
                try {
                    // Prevent generating the same occurrence more than once.
                    const existingOccurrence = await getRecurringOccurrence(updatedTask.id);

                    if (!existingOccurrence) {
                        // Retrieve the latest task records to find the original recurrence.
                        const allTasks = await getTasks();
                        let originalTask = updatedTask;

                        while (originalTask.recurrence_source_id) {
                            const parentTask = allTasks.find(
                                (task) => task.id === originalTask.recurrence_source_id
                            );
                            if (!parentTask) break;
                            originalTask = parentTask;
                        }

                        // Calculate exactly one scheduled recurrence interval ahead.
                        const nextStartDate = updatedTask.start_date
                            ? getNextRecurrenceDate(
                                updatedTask.start_date,
                                updatedTask.recurrence,
                                originalTask.start_date
                                    ? Number(originalTask.start_date.slice(8, 10))
                                    : undefined
                            )
                            : null;

                        const nextDueDate = updatedTask.due_date
                            ? getNextRecurrenceDate(
                                updatedTask.due_date,
                                updatedTask.recurrence,
                                originalTask.due_date
                                    ? Number(originalTask.due_date.slice(8, 10))
                                    : undefined
                            )
                            : null;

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
                            recurrence_source_id: updatedTask.id
                        };
                        
                        const createdOccurrence = await createRecurringOccurrence(
                            updatedTask,
                            nextOccurrence
                        );

                        dispatch({
                            type: 'PREPEND_TASK',
                            payload: createdOccurrence
                        });
                    }
                } catch (recurrenceError) {
                    console.error(
                        'Unable to create the next recurring task:',
                        recurrenceError
                    );

                    if (options.showToast !== false) {
                        showToast(
                            'Task completed, but its next recurring occurrence could not be created.',
                            'error'
                        );
                    }
                }
            }

            if (options.refresh !== false) {
                await refreshData();
            }

            if (options.showToast !== false) {
                showToast(`"${updatedTask.title}" updated successfully.`, 'success');
            }

            return true;
        } catch (error) {
            console.error('Unable to update task:', error);

            if (options.showToast !== false) {
                showToast(`Failed to update "${taskTitle}".`, 'error');
            }

            return false;
        }
    }, [tasks, dispatch, refreshData, showToast]);

    // Restore a soft-deleted task and its nested checklist items.
    const undoDeleteTask = useCallback(async (taskId: string): Promise<void> => {
        try {
            // Restore the task and all its descendants in Supabase.
            const restoredTasks = await restoreTask(taskId);

            // Find the original task for the success notification.
            const restoredTask = restoredTasks.find((task) => task.id === taskId);

            if (!restoredTask) {
                throw new Error('Unable to find the restored task.');
            }

            // Update all restored tasks directly in shared state.
            dispatch({ type: 'RESTORE_TASKS', payload: restoredTasks });

            showToast(`"${restoredTask.title}" restored successfully.`, 'success');
        } catch (error) {
            console.error('Unable to restore task:', error);
            showToast(
                `Failed to restore "${tasks.find((task) => task.id === taskId)?.title ?? 'task'}".`,
                'error'
            );
        }
    }, [tasks, dispatch, showToast]);

    // Duplicate an existing task with a new database record.
    const duplicateTask = useCallback(async (task: Task): Promise<boolean> => {
        try {
            // Create a separate task using the original task's details.
            const duplicatedTask = await duplicateTaskApi(task);
            dispatch({ type: 'PREPEND_TASK', payload: duplicatedTask });

            showToast(`"${task.title}" duplicated successfully.`, 'success');
            return true;
        } catch (error) {
            console.error('Unable to duplicate task:', error);
            showToast(`Failed to duplicate "${task.title}".`, 'error');
            return false;
        }
    }, [dispatch, showToast]);

    // Restore a previously archived task.
    const restoreArchivedTask = useCallback(async (taskId: string): Promise<boolean> => {
        try {
            // Reset archived_at in Supabase.
            const restoredTask = await restoreArchivedTaskApi(taskId);
            dispatch({ type: 'UPDATE_TASK', payload: restoredTask });

            showToast(`"${restoredTask.title}" restored successfully.`, 'success');
            return true;
        } catch (error) {
            console.error('Unable to restore archived task:', error);
            showToast(
                `Failed to restore "${tasks.find((task) => task.id === taskId)?.title ?? 'task'}".`,
                'error'
            );
            return false;
        }
    }, [tasks, dispatch, showToast]);

    const archiveTask = useCallback(async (taskId: string): Promise<boolean> => {
        try {
            const archivedTask = await archiveTaskApi(taskId);
            dispatch({ type: 'UPDATE_TASK', payload: archivedTask });

            showToast(`"${archivedTask.title}" archived.`, 'success', {
                label: 'Undo',
                onClick: () => {restoreArchivedTask(taskId)}
            });

            return true;
        } catch (error) {
            console.error('Unable to archive task:', error);
            showToast(
                `Failed to archive "${tasks.find((task) => task.id === taskId)?.title ?? 'task'}".`,
                'error'
            );
            return false;
        }
    }, [tasks, dispatch, showToast, restoreArchivedTask]);

    // Update multiple selected tasks using the existing editTask function.
    const bulkEditTasks = useCallback(async(
        taskIds: string[],
        updates: UpdateTaskInput
    ): Promise<{ updatedCount: number; failedCount: number }> => {
        let updatedCount = 0;
        let failedCount = 0;
        let taskIdsInDependencyOrder = taskIds;

        if (updates.status === 'Done') {
            let dependencies: TaskDependency[];
            try {
                dependencies = await getTaskDependencies();
            } catch (error) {
                console.error('Unable to load dependencies for bulk completion:', error);
                showToast('Unable to verify task dependencies. No tasks were updated.', 'error');
                return { updatedCount: 0, failedCount: taskIds.length };
            }

            taskIdsInDependencyOrder = orderTasksByDependencies(taskIds, dependencies);
        }

        const completedTaskIds = new Set<string>();

        // Update tasks one by one so each task keeps its existing
        // Supabase saving, audit history and recurring-task behaviour.
        for (const taskId of taskIdsInDependencyOrder) {
            const success = await editTask(taskId, updates, {
                refresh: false,
                showToast: false,
                completedDependencyTaskIds: completedTaskIds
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

        // Show one summary notification instead of one per task.
        if (failedCount === 0) {
            showToast(`${updatedCount} tasks updated successfully.`, 'success');
        } else {
            showToast(`${updatedCount} tasks updated. ${failedCount} tasks failed.`, 'error');
        }

        return { updatedCount, failedCount }
    }, [editTask, showToast]);

    // Soft-delete a task and provide an Undo option.
    const removeTask = useCallback(async (taskId: string): Promise<boolean> => {
        try {
            // Record the deletion timestamp in Supabase.
            const deletedTask = await deleteTask(taskId);

            // Remove the deleted task from the current shared state.
            dispatch({ type: 'DELETE_TASK', payload: taskId });

            // Allow the user to restore the task from the notification.
            showToast(`"${deletedTask.title}" deleted.`, 'success', {
                label: 'Undo',
                onClick: () => {undoDeleteTask(taskId)}
            });

            return true;
        } catch (error) {
            console.error('Unable to delete task:', error);
            showToast(
                `Failed to delete "${tasks.find((task) => task.id === taskId)?.title ?? 'task'}".`,
                'error'
            );
            return false;
        }
    }, [tasks, dispatch, showToast, undoDeleteTask]);

    // Make these task operations available to components that use this custom hook
    return { addTask, addTaskWithResult, editTask, bulkEditTasks, removeTask, duplicateTask,
        archiveTask, restoreArchivedTask
    }
}