import { supabase } from "./supabase";
import type { Task } from "../types/task";

// Fields that can be supplied when creating a task.
// To define the required and optional fields when creating a task.
export type CreateTaskInput = Pick<Task, "title" | "priority" | "status"> & Partial<Pick<Task, "project_id" 
    | "section_id" | "parent_task_id" | "assignee_id" | "description" | "start_date"  | "due_date" | "recurrence">
>

// Allow existing task fields to be updated without requiring every field.
export type UpdateTaskInput = Partial<CreateTaskInput>;

// Retrieve all active tasks, excluding records that have been soft-deleted.
export async function getTasks(): Promise<Task[]> {
    const { data, error } = await supabase
        .from("tasks")
        .select("*")
        .is("deleted_at", null) // Prevents updating soft-deleted tasks.
        .order("created_at", { ascending: false });

    if (error) throw error; // Return the database error if the request fails.
    return (data ?? []) as Task[]; // Return an empty array when no tasks are found.
}

// Insert a new task and return the created database record.
export async function createTask(task: CreateTaskInput): Promise<Task> {
    const { data, error } = await supabase
        .from("tasks")
        .insert(task)
        .select("*").single(); // Returns the updated database record.

    if (error) throw error; // Return the database error if the request fails.
    return data as Task;
}

// Update a task by ID, ensuring that deleted tasks cannot be modified.
export async function updateTask(taskId: string, updates: UpdateTaskInput): Promise<Task> {
    const { data, error } = await supabase
        .from("tasks")
        .update(updates) // Updates only the supplied fields.
        .eq("id", taskId) // Targets the selected task.
        .is("deleted_at", null) // Prevents updating soft-deleted tasks.
        .select("*").single(); // Returns the updated database record.

    if (error) throw error; // Return the database error if the request fails.
    return data as Task;
}

// Soft-delete a task by recording its deletion time instead of removing the database record.
export async function deleteTask(taskId: string): Promise<Task> {
    const { data, error } = await supabase
        .from("tasks")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", taskId) // Targets the selected task.
        .is("deleted_at", null) // Prevents updating soft-deleted tasks.
        .select("*").single(); // Returns the updated database record.

    if (error) throw error; // Return the database error if the request fails.
    return data as Task;
}

// Restore a soft-deleted task using its original database record.
export async function restoreTask(taskId: string): Promise<Task> {
    const { data, error } = await supabase
        .from("tasks")
        .update({ deleted_at: null })
        .eq("id", taskId) // Targets the selected task.
        .not("deleted_at", "is", null) 
        .select("*").single(); // Returns the updated database record.

    if (error) throw error; // Return the database error if the request fails.
    return data as Task;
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
    };

    return createTask(duplicate);
}

// Archive a task without deleting its database record.
export async function archiveTask(taskId: string): Promise<Task> {
    const { data, error } = await supabase
        .from("tasks")
        .update({ archived_at: new Date().toISOString() })
        .eq("id", taskId)
        .is("deleted_at", null)
        .is("archived_at", null)
        .select("*")
        .single();

    if (error) throw error;
    return data as Task;
}

// Restore an archived task.
export async function restoreArchivedTask(taskId: string): Promise<Task> {
    const { data, error } = await supabase
        .from("tasks")
        .update({ archived_at: null })
        .eq("id", taskId)
        .is("deleted_at", null)
        .not("archived_at", "is", null)
        .select("*")
        .single();

    if (error) throw error;
    return data as Task;
}