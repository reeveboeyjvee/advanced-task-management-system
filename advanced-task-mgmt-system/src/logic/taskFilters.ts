import { addDays, isBefore, isWithinInterval, startOfDay } from 'date-fns';
import { parseDateOnly } from '../utils/dateUtils';
import type { Task } from '../types/task';

// Check whether a task is eligible for overdue and upcoming calculations.
function canCheckTaskDate(task: Task): boolean {
    if (!task.due_date) return false;

    // Completed tasks are excluded.
    if (task.status === 'Done') return false;

    // Archived and deleted tasks are excluded.
    if (task.archived_at || task.deleted_at) return false;

    return true;
}

// Check whether a task is overdue.
export function isTaskOverdue(task: Task): boolean {
    if (!canCheckTaskDate(task)) return false;

    const dueDate = parseDateOnly(task.due_date);

    if (!dueDate) return false;

    // Compare the due date with today's date.
    const today = startOfDay(new Date());

    return isBefore(dueDate, today);
}

// Get all overdue tasks from a task list.
export function getOverdueTasks(tasks: Task[]): Task[] {
    return tasks.filter(isTaskOverdue);
}

// Check whether a task is due within the next 7 calendar days.
export function isTaskUpcomingDue(task: Task): boolean {
    if (!canCheckTaskDate(task)) return false;

    const dueDate = parseDateOnly(task.due_date);

    if (!dueDate) return false;

    // Get today's date and the end of the 7-day window.
    const today = startOfDay(new Date());
    const sevenDaysLater = addDays(today, 7);

    // Include today and the next 7 calendar days.
    return isWithinInterval(dueDate, {
        start: today,
        end: sevenDaysLater
    });
}

// Get all upcoming tasks from a task list.
export function getUpcomingTasks(tasks: Task[]): Task[] {
    return tasks.filter(isTaskUpcomingDue);
}