import type { Task } from '../types/task';

// Available columns that can be sorted.
export type TaskSortField = 'title'| 'project' | 'priority' | 'status' | 'assignee' | 'start_date' | 'due_date'

// Sorting direction.
export type SortDirection = 'asc' | 'desc'

// Options used to determine how tasks should be sorted.
interface SortOptions {
    field: TaskSortField;
    direction: SortDirection;
    projectNames?: Map<string, string>;
    userNames?: Map<string, string>;
}

// Define the order of task priorities.
// Lower numbers appear before higher numbers when sorting in ascending order.
const priorityOrder: Record<Task['priority'], number> = {
    Low: 1,
    Medium: 2,
    High: 3,
    Urgent: 4
};

// Define the order of task statuses.
// This allows statuses to be sorted by their workflow sequence.
const statusOrder: Record<Task['status'], number> = {
    Backlog: 1,
    'To Do': 2,
    'In Progress': 3,
    'In Review': 4,
    Done: 5
};

// Sort tasks based on the selected column and direction.
export function sortTasks(tasks: Task[], options: SortOptions): Task[] {
    // Get the selected sorting options.
    const { field, direction, projectNames, userNames } = options;

    // Create a copy so the original task list is not modified.
    return [...tasks].sort((a, b) => {
        // Store the values being compared for the two tasks.
        let valueA: string | number | null;
        let valueB: string | number | null;

        // Get the appropriate value based on the selected sorting field.
        switch (field) {
            case 'title':
                valueA = a.title;
                valueB = b.title;
                break;

            case 'project':
                // Look up project names using their project IDs.
                // If project_id exists, we look up the project name.
                // If project_id is null, we assign null directly.
                // This also allows tasks without a project to remain at the bottom when sorting.
                valueA = a.project_id ? projectNames?.get(a.project_id) ?? null : null;
                valueB = b.project_id ? projectNames?.get(b.project_id) ?? null : null;
                break;

            case 'priority':
                // Use the priority order to sort tasks by importance.
                valueA = priorityOrder[a.priority];
                valueB = priorityOrder[b.priority];
                break;

            case 'status':
                // Use the status order to sort tasks by workflow sequence.
                valueA = statusOrder[a.status];
                valueB = statusOrder[b.status];
                break;

            case 'assignee':
                // Look up the assignee's name using their user ID.
                // Return null if the task has no assigned user or the name is unavailable.
                valueA = a.assignee_id
                    ? userNames?.get(a.assignee_id) ?? null
                    : null;
                valueB = b.assignee_id
                    ? userNames?.get(b.assignee_id) ?? null
                    : null;
                break;

            case 'start_date':
                valueA = a.start_date;
                valueB = b.start_date;
                break;

            case 'due_date':
                valueA = a.due_date;
                valueB = b.due_date;
                break;
        }

        // Keep empty values at the bottom regardless of sorting direction.
        if (valueA === null || valueA === '') return 1;
        if (valueB === null || valueB === '') return -1;

        // Compare the two values to determine their sorting order.
        // eslint-disable-next-line no-useless-assignment
        let comparison = 0;

        // Compare numbers directly for priority and status.
        if (typeof valueA === 'number' && typeof valueB === 'number') {
            comparison = valueA - valueB;
        } else {
            // Compare text alphabetically or date strings by their values.
            comparison = String(valueA).localeCompare(String(valueB));
        }

        // Reverse the comparison when descending order is selected.
        return direction === 'asc' ? comparison : -comparison;
    })
}