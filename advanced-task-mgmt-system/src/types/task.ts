// Available task priorities from the Supabase CHECK constraint
export type TaskPriority = 'Low' | 'Medium' | 'High' | 'Urgent';

// Available task statuses from the Supabase CHECK constraint
export type TaskStatus = 'Backlog' | 'To Do' | 'In Progress' | 'In Review' | 'Done';

// Ordered option lists shared by every dropdown that edits or filters these fields.
export const TASK_PRIORITIES: TaskPriority[] = ['Low', 'Medium', 'High', 'Urgent'];
export const TASK_STATUSES: TaskStatus[] = ['Backlog', 'To Do', 'In Progress', 'In Review', 'Done'];

// Available recurring task options.
export type TaskRecurrence = 'daily' | 'weekly' | 'monthly';

// Matches the columns in public.tasks
export interface Task {
    id: string;
    project_id: string | null;
    section_id: string | null;
    parent_task_id: string | null;
    assignee_id: string | null;
    created_by: string;
    recurrence_source_id: string | null;
    title: string;
    description: string | null;
    priority: TaskPriority;
    status: TaskStatus;
    start_date: string | null;
    due_date: string | null;
    recurrence: TaskRecurrence | null;
    // Order of the task inside its Kanban column (smaller numbers appear higher up).
    // Optional so older records without a position still work.
    position?: number | null;
    created_at: string;
    updated_at: string;
    archived_at: string | null;
    deleted_at: string | null;
}

// Matches the columns in public.task_dependencies
export interface TaskDependency {
    id: string;
    task_id: string;
    depends_on_task_id: string;
}
