import type { Task } from '../types/task';

// Check whether a task is overdue.
export function isTaskOverdue(task: Task): boolean {
    if (!task.due_date) return false;

    // Completed tasks are not overdue.
    if (task.status === 'Done') return false;

    // Archived and deleted tasks are not overdue.
    if (task.archived_at || task.deleted_at) return false;

    // Compare dates without considering the time.
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const dueDate = new Date(`${task.due_date}T00:00:00`);

    return dueDate < today;
}

// Get all overdue tasks from a task list.
export function getOverdueTasks(tasks: Task[]): Task[] {
    return tasks.filter(isTaskOverdue);
}