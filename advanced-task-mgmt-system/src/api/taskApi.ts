import { supabase } from './supabase';
import type { Task } from '../types/task';
import { addAuditLog } from './auditApi';
import type { AuditChange } from '../types/audit';

// Fields that can be supplied when creating a task.
// To define the required and optional fields when creating a task.
export type CreateTaskInput = Pick<Task, 'title' | 'priority' | 'status'> & Partial<Pick<Task, 'project_id'
| 'section_id' | 'parent_task_id' | 'assignee_id' | 'recurrence_source_id' | 'description' | 'start_date' 
| 'due_date' | 'recurrence'>
>;

// Allow existing task fields to be updated without requiring every field.
export type UpdateTaskInput = Partial<CreateTaskInput>;

// Identify which task fields have changed.
function getTaskChanges(previous: Task, updates: UpdateTaskInput): Record<string, AuditChange> | null {
    const changes: Record<string, AuditChange> = {};

    for (const [key, newValue] of Object.entries(updates)) {
        const oldValue = previous[key as keyof Task];

        if (oldValue !== newValue) {
            changes[key] = {
                old: oldValue,
                new: newValue,
            }
        }
    }

    return Object.keys(changes).length > 0 ? changes : null;
}

// Retrieve all active tasks, excluding records that have been soft-deleted.
export async function getTasks(): Promise<Task[]> {
    const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .is('deleted_at', null) // Prevents updating soft-deleted tasks.
        .order('created_at', { ascending: false });

    if (error) throw error; // Return the database error if the request fails.
    return (data ?? []) as Task[]; // Return an empty array when no tasks are found.
}

// Check whether a task has already generated its next occurrence.
export async function getRecurringOccurrence(sourceTaskId: string): Promise<Task | null> {
    const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('recurrence_source_id', sourceTaskId)
        .maybeSingle();

    if (error) throw error; // Return the database error if the request fails.

    return data as Task | null;
}

// Insert a new task and return the created database record.
export async function createTask(task: CreateTaskInput): Promise<Task> {
    // Returns the updated database record.
    const { data, error } = await supabase.from('tasks').insert(task).select('*').single(); 

    if (error) throw error; // Return the database error if the request fails.

    const createdTask = data as Task;
    await addAuditLog({
        entity: 'task',
        entityId: createdTask.id,
        action: 'created'
    });
    return createdTask;
}

// Update a task by ID, ensuring that deleted tasks cannot be modified.
export async function updateTask(taskId: string, updates: UpdateTaskInput): Promise<Task> {
    // Retrieve the task before making changes.
    const { data: previousData, error: previousError } = await supabase
        .from('tasks')
        .select('*')
        .eq('id', taskId)
        .is('deleted_at', null)
        .single();
    if (previousError) throw previousError;
    const previousTask = previousData as Task;

    // Identify the changed fields.
    const changes = getTaskChanges(previousTask, updates);
    const { data, error } = await supabase
        .from('tasks')
        .update(updates) // Updates only the supplied fields.
        .eq('id', taskId) // Targets the selected task.
        .is('deleted_at', null) // Prevents updating soft-deleted tasks.
        .select('*')
        .single(); // Returns the updated database record.
    if (error) throw error; // Return the database error if the request fails.
    const updatedTask = data as Task;

     // Record the update only when something actually changed.
    if (changes) {
        await addAuditLog({
            entity: 'task',
            entityId: taskId,
            action: 'updated',
            changes
        });
    }
    return updatedTask;
}

// Soft-delete a task and record the deletion.
export async function deleteTask(taskId: string): Promise<Task> {
    const { data, error } = await supabase
        .from('tasks')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', taskId)
        .is('deleted_at', null)
        .select('*')
        .single();

    if (error) throw error;

    const deletedTask = data as Task;

    await addAuditLog({
        entity: 'task',
        entityId: taskId,
        action: 'deleted',
    });

    return deletedTask;
}

// Restore a soft-deleted task and record the restoration.
export async function restoreTask(taskId: string): Promise<Task> {
    const { data, error } = await supabase
        .from('tasks')
        .update({ deleted_at: null })
        .eq('id', taskId)
        .not('deleted_at', 'is', null)
        .select('*')
        .single();

    if (error) throw error;

    const restoredTask = data as Task;

    await addAuditLog({
        entity: 'task',
        entityId: taskId,
        action: 'restored',
    });

    return restoredTask;
}

// Create a duplicate task using the original task's details.
export async function duplicateTask(task: Task): Promise<Task> {
    const duplicate: CreateTaskInput = {
        title: `${task.title} (1)`,
        priority: task.priority,
        status: task.status,
        project_id: task.project_id,
        section_id: task.section_id,
        parent_task_id: task.parent_task_id,
        assignee_id: task.assignee_id,
        description: task.description,
        start_date: task.start_date,
        due_date: task.due_date,
        recurrence: task.recurrence
    }

    return createTask(duplicate);
}

// Archive a task and record the activity.
export async function archiveTask(taskId: string): Promise<Task> {
    const { data, error } = await supabase
        .from('tasks')
        .update({ archived_at: new Date().toISOString() })
        .eq('id', taskId)
        .is('deleted_at', null)
        .is('archived_at', null)
        .select('*')
        .single();

    if (error) throw error;

    const archivedTask = data as Task;

    await addAuditLog({
        entity: 'task',
        entityId: taskId,
        action: 'archived',
    });

    return archivedTask;
}

// Restore an archived task and record the activity.
export async function restoreArchivedTask(taskId: string): Promise<Task> {
    const { data, error } = await supabase
        .from('tasks')
        .update({ archived_at: null })
        .eq('id', taskId)
        .is('deleted_at', null)
        .not('archived_at', 'is', null)
        .select('*')
        .single();

    if (error) throw error;

    const restoredTask = data as Task;

    await addAuditLog({
        entity: 'task',
        entityId: taskId,
        action: 'restored',
    });

    return restoredTask;
}