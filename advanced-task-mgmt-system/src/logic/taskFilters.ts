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

// Check whether a task is upcoming due in 7 days.
export function isTaskUpcomingDue(task: Task): boolean {
    if (!task.due_date) return false; // Tasks without due dates cannot be upcoming.
    if (task.status==='Done') return false; // Completed tasks are excluded.
    if (task.archived_at || task.deleted_at) return false; // Archived and deleted tasks are excluded.

    // Get today's date and reset the time to midnight.
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Convert the database date into a local calendar date.
    const dueDate = new Date(`${task.due_date}T00:00:00`);

    // Calculate the final day of the upcoming 7-day window.
    const sevenDaysLater = new Date(today); // This creates a separate `Date` object based on today's date
    // `setDate()` changes the day of the month.
    // `getDate()` gets the current day of the month.
    sevenDaysLater.setDate(today.getDate() + 7);

    // Include tasks due today through the end of the next 7 calendar days.
    return dueDate >= today && dueDate <= sevenDaysLater;
}

// Get all upcoming tasks from a task list.
// filter() checks every task and keeps only those that pass isTaskUpcomingDue().
export function getUpcomingTasks(tasks: Task[]): Task[] {
    return tasks.filter(isTaskUpcomingDue);
}