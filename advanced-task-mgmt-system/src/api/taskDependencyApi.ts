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
export async function createTaskDependency(taskId: string, dependsOnTaskId: string,
    existingDependencies: TaskDependency[]
): Promise<TaskDependency> {
    // Prevent a task from depending on itself.
    if (taskId === dependsOnTaskId) {
        throw new Error('A task cannot depend on itself.');
    }

    // Prevent duplicate dependency relationships.
    if (existingDependencies.some(
            (dependency) => dependency.task_id === taskId && dependency.depends_on_task_id === dependsOnTaskId
        )
    ) {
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
            depends_on_task_id: dependsOnTaskId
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

    if (error) throw error; // Stop and pass the database error to the caller.
}