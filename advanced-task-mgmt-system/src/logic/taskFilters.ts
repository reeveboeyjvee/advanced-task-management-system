import { addDays, isBefore, isWithinInterval } from 'date-fns';
import { parseDateOnly } from '../utils/dateUtils';
import type { Task } from '../types/task';

// Get today's calendar date using the Malaysia timezone.
// This ensures date-based calculations follow Malaysia's UTC+8 calendar date,
// even if the computer is configured to use a different timezone.
export function getMalaysiaToday(): Date {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kuala_Lumpur',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(new Date());

    // Extract the year, month and day separately to construct a local Date
    // representing the current calendar date in Malaysia.
    const year = Number(parts.find((part) => part.type === 'year')?.value);
    const month = Number(parts.find((part) => part.type === 'month')?.value);
    const day = Number(parts.find((part) => part.type === 'day')?.value);

    return new Date(year, month - 1, day);
}

// Check whether a task should be included in overdue and upcoming calculations.
// Tasks that are completed, archived, deleted or have no due date are excluded.
function canCheckTaskDate(task: Task): boolean {
    // Tasks without a due date cannot be checked against a date range.
    if (!task.due_date) return false;

    // Completed tasks no longer need to be treated as overdue or upcoming.
    if (task.status === 'Done') return false;

    // Archived and deleted tasks are not part of the active task calculations.
    if (task.archived_at || task.deleted_at) return false;

    return true;
}

// Check whether a task is overdue based on its due date and today's Malaysia date.
export function isTaskOverdue(task: Task): boolean {
    if (!canCheckTaskDate(task)) return false;

    // Parse the date-only value to avoid unintended timezone shifts
    // when comparing calendar dates.
    const dueDate = parseDateOnly(task.due_date);

    if (!dueDate) return false;

    // A task is overdue when its due date is earlier than today.
    const today = getMalaysiaToday();

    return isBefore(dueDate, today);
}

// Get all overdue tasks from a task list.
// filter() returns a new array containing only tasks that pass isTaskOverdue().
export function getOverdueTasks(tasks: Task[]): Task[] {
    return tasks.filter(isTaskOverdue);
}

// Check whether a task is due within the next 7 calendar days.
export function isTaskUpcomingDue(task: Task): boolean {
    if (!canCheckTaskDate(task)) return false;

    const dueDate = parseDateOnly(task.due_date);

    if (!dueDate) return false;

    // Calculate the date range using Malaysia's current calendar date.
    const today = getMalaysiaToday();
    const sevenDaysLater = addDays(today, 7);

    // isWithinInterval() checks whether the due date falls between today
    // and seven days later, including both boundary dates.
    return isWithinInterval(dueDate, { start: today, end: sevenDaysLater });
}

// Get all upcoming tasks from a task list.
export function getUpcomingTasks(tasks: Task[]): Task[] {
    return tasks.filter(isTaskUpcomingDue);
}

// Available date filter options.
// These values determine which date range is applied in the List View.
export type TaskDatePreset = 'all' | 'overdue' | 'today' | 'upcoming' | 'no-date' | 'custom';

// Available task date fields that users can choose to filter by.
export type TaskDateField = 'start_date' | 'due_date';

// Define the optional settings accepted by the List View filtering function.
// Optional properties allow the function to apply only the filters selected by the user.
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
// Each condition removes tasks that do not match the selected filters.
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

    // Remove surrounding whitespace and convert the search text to lowercase.
    // This makes the search less sensitive to letter casing and accidental spaces.
    const searchText = search.trim().toLowerCase();

    // Prepare the date range used by the overdue, today and upcoming filters.
    const today = getMalaysiaToday();
    const sevenDaysLater = addDays(today, 7);

    // Convert custom date range strings into Date objects for comparison.
    // Empty date values remain null so that either boundary can be optional.
    const fromDate = dateFrom ? parseDateOnly(dateFrom) : null;
    const toDate = dateTo ? parseDateOnly(dateTo) : null;

    // filter() checks each task and keeps it only when all selected conditions pass.
    return tasks.filter((task) => {
        // Search by task title and description.
        if (searchText) {
            const title = task.title.toLowerCase();
            const description = (task.description ?? '').toLowerCase();

            // Exclude the task when neither its title nor description contains the search text.
            if (!title.includes(searchText) && !description.includes(searchText)) {
                return false;
            }
        }

        // Filter by project.
        // The no-project option displays tasks that are not assigned to a project.
        if (projectId === 'no-project' && task.project_id !== null) {
            return false;
        }

        // A specific project ID displays only tasks belonging to that project.
        // The all option skips project filtering.
        if (projectId !== 'all' && projectId !== 'no-project' && task.project_id !== projectId) {
            return false;
        }

        // Filter by status, such as To Do, In Progress or Done.
        // The all option allows tasks with any status.
        if (status !== 'all' && task.status !== status) {
            return false;
        }

        // Filter by priority, such as Low, Medium, High or Urgent.
        if (priority !== 'all' && task.priority !== priority) {
            return false;
        }

        // Filter by assignee.
        // The unassigned option keeps only tasks without an assigned user.
        if (assigneeId === 'unassigned' && task.assignee_id !== null) {
            return false;
        }

        // When a specific user is selected, only tasks assigned to that user are kept.
        // The all and unassigned options are handled separately.
        if (
            assigneeId !== 'all' &&
            assigneeId !== 'unassigned' &&
            task.assignee_id !== assigneeId
        ) {
            return false;
        }

        // Filter by tag.
        // Tag assignments are stored separately, so the task ID and tag ID
        // are matched to determine whether a task has the selected tag.
        if (tagId !== 'all') {
            const hasTag = tagAssignments.some(
                (assignment) => assignment.task_id === task.id && assignment.tag_id === tagId,
            );

            if (!hasTag) return false;
        }

        // Get the selected date field from the task.
        // dateField determines whether the filter uses the start date or due date.
        const dateValue = task[dateField];
        const taskDate = dateValue ? parseDateOnly(dateValue) : null;

        // Apply the selected date preset to the task.
        // Each case checks a different date condition and excludes tasks that do not match.
        switch (datePreset) {
            case 'overdue':
                // Keep tasks whose selected date is before today.
                // Completed, archived and deleted tasks are excluded from overdue results.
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
                // Keep tasks whose selected date falls on today's Malaysia calendar date.
                if (!taskDate || !isWithinInterval(taskDate, { start: today, end: today })) {
                    return false;
                }
                break;

            case 'upcoming':
                // Keep tasks dated from today through the next seven calendar days.
                if (
                    !taskDate ||
                    !isWithinInterval(taskDate, { start: today, end: sevenDaysLater })
                ) {
                    return false;
                }
                break;

            case 'no-date':
                // Keep tasks that do not have a value for the selected date field.
                if (taskDate) return false;
                break;

            case 'custom':
                // A custom date filter requires the task to have a valid selected date.
                if (!taskDate) return false;

                // Exclude dates earlier than the selected starting date.
                // If no starting date is supplied, this boundary is not applied.
                if (fromDate && isBefore(taskDate, fromDate)) {
                    return false;
                }

                // Exclude dates later than the selected ending date.
                // If no ending date is supplied, this boundary is not applied.
                if (toDate && isBefore(toDate, taskDate)) {
                    return false;
                }
                break;
        }

        // The task passed every selected filter and should remain in the results.
        return true;
    });
}
