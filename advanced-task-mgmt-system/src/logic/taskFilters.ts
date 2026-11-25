import { addDays, isBefore, isWithinInterval } from 'date-fns';
import { parseDateOnly } from '../utils/dateUtils';
import type { Task } from '../types/task';

// Get today's calendar date using the Malaysia timezone.
export function getMalaysiaToday(): Date {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kuala_Lumpur',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(new Date());

    const year = Number(parts.find((part) => part.type === 'year')?.value);
    const month = Number(parts.find((part) => part.type === 'month')?.value);
    const day = Number(parts.find((part) => part.type === 'day')?.value);

    return new Date(year, month - 1, day);
}

// Check whether a task is eligible for overdue and upcoming calculations.
function canCheckTaskDate(task: Task): boolean {
    // Tasks without a due date are excluded.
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
    const today = getMalaysiaToday();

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
    const today = getMalaysiaToday();
    const sevenDaysLater = addDays(today, 7);

    // Include today and the next 7 calendar days.
    return isWithinInterval(dueDate, { start: today, end: sevenDaysLater });
}

// Get all upcoming tasks from a task list.
export function getUpcomingTasks(tasks: Task[]): Task[] {
    return tasks.filter(isTaskUpcomingDue);
}

// Available date filter options.
export type TaskDatePreset = 'all' | 'overdue' | 'today' | 'upcoming' | 'no-date' | 'custom';

// Available date fields.
export type TaskDateField = 'start_date' | 'due_date';

// Options used by the List View filtering function.
interface TaskFilterOptions {
    search?: string;
    projectId?: string | 'all' | 'no-project';
    status?: Task['status'] | 'all';
    priority?: Task['priority'] | 'all';
    assigneeId?: string | 'all' | 'unassigned';
    tagId?: string | 'all';
    tagAssignments?: {
        task_id: string;
        tag_id: string;
    }[];
    dateField?: TaskDateField;
    datePreset?: TaskDatePreset;
    dateFrom?: string;
    dateTo?: string;
}

// Filter tasks based on the selected List View options.
export function filterTasks(tasks: Task[], options: TaskFilterOptions): Task[] {
    const {
        search = '',
        projectId = 'all',
        status = 'all',
        priority = 'all',
        assigneeId = 'all',
        tagId = 'all',
        tagAssignments = [],
        dateField = 'due_date',
        datePreset = 'all',
        dateFrom,
        dateTo,
    } = options;

    // Prepare the search text.
    const searchText = search.trim().toLowerCase();

    // Get today's date and the next 7 days.
    const today = getMalaysiaToday();
    const sevenDaysLater = addDays(today, 7);

    // Convert custom date range values.
    const fromDate = dateFrom ? parseDateOnly(dateFrom) : null;
    const toDate = dateTo ? parseDateOnly(dateTo) : null;

    return tasks.filter((task) => {
        // Search by task title and description.
        if (searchText) {
            const title = task.title.toLowerCase();
            const description = (task.description ?? '').toLowerCase();

            if (!title.includes(searchText) && !description.includes(searchText)) {
                return false;
            }
        }

        // Filter by project.
        if (projectId === 'no-project' && task.project_id !== null) {
            return false;
        }

        if (projectId !== 'all' && projectId !== 'no-project' && task.project_id !== projectId) {
            return false;
        }

        // Filter by status.
        if (status !== 'all' && task.status !== status) {
            return false;
        }

        // Filter by priority.
        if (priority !== 'all' && task.priority !== priority) {
            return false;
        }

        // Filter by assignee.
        if (assigneeId === 'unassigned' && task.assignee_id !== null) {
            return false;
        }

        if (
            assigneeId !== 'all' &&
            assigneeId !== 'unassigned' &&
            task.assignee_id !== assigneeId
        ) {
            return false;
        }

        // Filter by tag.
        if (tagId !== 'all') {
            const hasTag = tagAssignments.some(
                (assignment) => assignment.task_id === task.id && assignment.tag_id === tagId,
            );

            if (!hasTag) return false;
        }

        // Get the selected date from the task.
        const dateValue = task[dateField];
        const taskDate = dateValue ? parseDateOnly(dateValue) : null;

        // Filter by date.
        switch (datePreset) {
            case 'overdue':
                if (
                    !taskDate ||
                    task.status === 'Done' ||
                    task.archived_at ||
                    task.deleted_at ||
                    !isBefore(taskDate, today)
                ) {
                    return false;
                }
                break;

            case 'today':
                if (!taskDate || !isWithinInterval(taskDate, { start: today, end: today })) {
                    return false;
                }
                break;

            case 'upcoming':
                if (
                    !taskDate ||
                    !isWithinInterval(taskDate, { start: today, end: sevenDaysLater })
                ) {
                    return false;
                }
                break;

            case 'no-date':
                if (taskDate) return false;
                break;

            case 'custom':
                if (!taskDate) return false;

                if (fromDate && isBefore(taskDate, fromDate)) {
                    return false;
                }

                if (toDate && isBefore(toDate, taskDate)) {
                    return false;
                }
                break;
        }

        return true;
    });
}
