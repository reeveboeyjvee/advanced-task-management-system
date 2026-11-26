import { supabase } from './supabase';
import type { TaskDependency } from '../types/task';
import { wouldCreateCircularDependency } from '../logic/dependencyRules';

// Retrieve all task dependency relationships.
export async function getTaskDependencies(): Promise<TaskDependency[]> {
    // Retrieve all columns from the task_dependencies table.
    const { data, error } = await supabase.from('task_dependencies').select('*');

    // Stop and pass the database error to the caller.
    if (error) throw error;

    // Return an empty array if no dependency records are found.
    // No dependency records means data is `null` or `undefined`.
    return (data ?? []) as TaskDependency[];
}

// Create a dependency between two tasks.
export async function createTaskDependency(
    taskId: string,
    dependsOnTaskId: string,
    existingDependencies: TaskDependency[],
): Promise<TaskDependency> {
    // Prevent a task from depending on itself.
    if (taskId === dependsOnTaskId) {
        throw new Error('A task cannot depend on itself.');
    }

    // Retrieve both tasks to validate their project and hierarchy.
    const { data: taskRecords, error: taskError } = await supabase
        .from('tasks')
        .select('id, project_id, parent_task_id, archived_at, deleted_at')
        .in('id', [taskId, dependsOnTaskId]);

    if (taskError) throw taskError;

    const currentTask = taskRecords?.find((item) => item.id === taskId);
    const prerequisiteTask = taskRecords?.find((item) => item.id === dependsOnTaskId);

    if (!currentTask || !prerequisiteTask) {
        throw new Error('Unable to find both tasks for this dependency.');
    }

    // Dependencies are only allowed between active main tasks.
    if (
        currentTask.parent_task_id !== null ||
        prerequisiteTask.parent_task_id !== null ||
        currentTask.archived_at !== null ||
        prerequisiteTask.archived_at !== null ||
        currentTask.deleted_at !== null ||
        prerequisiteTask.deleted_at !== null
    ) {
        throw new Error('Dependencies can only be created between active main tasks.');
    }

    // Both tasks must belong to the same project, including standalone tasks.
    if (currentTask.project_id !== prerequisiteTask.project_id) {
        throw new Error('Tasks must belong to the same project to create a dependency.');
    }

    // Prevent duplicate dependency relationships using the current shared state.
    if (
        existingDependencies.some(
            (dependency) =>
                dependency.task_id === taskId &&
                dependency.depends_on_task_id === dependsOnTaskId,
        )
    ) {
        throw new Error('This task dependency already exists.');
    }

    // Check whether this dependency already exists in the database.
    const { data: existingDependency, error: duplicateError } = await supabase
        .from('task_dependencies')
        .select('id')
        .eq('task_id', taskId)
        .eq('depends_on_task_id', dependsOnTaskId)
        .maybeSingle();

    if (duplicateError) throw duplicateError;

    if (existingDependency) {
        throw new Error('This task dependency already exists.');
    }

    // Prevent circular dependency relationships.
    if (wouldCreateCircularDependency(taskId, dependsOnTaskId, existingDependencies)) {
        throw new Error('This dependency would create a circular relationship.');
    }

    const { data, error } = await supabase
        .from('task_dependencies')
        .insert({
            task_id: taskId,
            depends_on_task_id: dependsOnTaskId,
        })
        .select('*')
        .single();

    if (error) throw error;

    return data as TaskDependency;
}

// Remove an existing task dependency.
export async function deleteTaskDependency(dependencyId: string): Promise<void> {
    const { error } = await supabase
        .from('task_dependencies')
        .delete() // Delete the dependency from the database.
        .eq('id', dependencyId); // Only delete the dependency matching this ID.

    if (error) {
        // Handle duplicate relationships detected by the database.
        if (error.code === '23505') {
            throw new Error('This task dependency already exists.');
        }

        throw error;
    }
}