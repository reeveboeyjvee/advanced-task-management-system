import type { Task } from '../types/task';

// Define the task fields that users can sort by in the List View.
export type TaskSortField =
    'title' | 'project' | 'priority' | 'status' | 'assignee' | 'start_date' | 'due_date';

// Define the two supported sorting directions.
export type SortDirection = 'asc' | 'desc';

// Store the settings required to sort the task list.
// Project and user name maps are used because tasks store their IDs rather than display names.
interface SortOptions {
    field: TaskSortField;
    direction: SortDirection;
    projectNames?: Map<string, string>;
    userNames?: Map<string, string>;
}

// Assign a numerical value to each priority.
// This allows priorities to be compared in a consistent order instead of alphabetically.
const priorityOrder: Record<Task['priority'], number> = {
    Low: 1,
    Medium: 2,
    High: 3,
    Urgent: 4,
};

// Assign a numerical value to each status based on its workflow sequence.
// This ensures statuses follow the task workflow rather than alphabetical order.
const statusOrder: Record<Task['status'], number> = {
    Backlog: 1,
    'To Do': 2,
    'In Progress': 3,
    'In Review': 4,
    Done: 5,
};

// Sort tasks using the selected column and sorting direction.
export function sortTasks(tasks: Task[], options: SortOptions): Task[] {
    // Extract the sorting settings provided by the calling component.
    const { field, direction, projectNames, userNames } = options;

    // Create a copy before sorting because Array.sort() modifies the original array.
    // This prevents the original task list from being changed.
    return [...tasks].sort((a, b) => {
        // Store the values from each task that will be compared.
        // null represents a missing value, such as an unassigned project or user.
        let valueA: string | number | null;
        let valueB: string | number | null;

        // Select the appropriate task property based on the chosen sorting field.
        switch (field) {
            case 'title':
                // Compare task titles alphabetically.
                valueA = a.title;
                valueB = b.title;
                break;

            case 'project':
                // Look up project names using their project IDs.
                // Tasks without a project, or without a matching name, receive null.
                valueA = a.project_id ? (projectNames?.get(a.project_id) ?? null) : null;
                valueB = b.project_id ? (projectNames?.get(b.project_id) ?? null) : null;
                break;

            case 'priority':
                // Use the numerical priority values to sort by importance.
                valueA = priorityOrder[a.priority];
                valueB = priorityOrder[b.priority];
                break;

            case 'status':
                // Use the numerical status values to follow the task workflow sequence.
                valueA = statusOrder[a.status];
                valueB = statusOrder[b.status];
                break;

            case 'assignee':
                // Look up the assigned user's name using their user ID.
                // Tasks without an assignee or matching user name receive null.
                valueA = a.assignee_id ? (userNames?.get(a.assignee_id) ?? null) : null;
                valueB = b.assignee_id ? (userNames?.get(b.assignee_id) ?? null) : null;
                break;

            case 'start_date':
                // Compare tasks using their start dates.
                valueA = a.start_date;
                valueB = b.start_date;
                break;

            case 'due_date':
                // Compare tasks using their due dates.
                valueA = a.due_date;
                valueB = b.due_date;
                break;
        }

        // Keep missing values at the bottom regardless of the selected direction.
        // This prevents tasks without a project, assignee or date from appearing first.
        if (valueA === null || valueA === '') return 1;
        if (valueB === null || valueB === '') return -1;

        // Store the result of comparing the two selected values.
        // A negative result means A comes first, while a positive result means B comes first.
        // eslint-disable-next-line no-useless-assignment
        let comparison = 0;

        // Compare numerical values directly for priority and status.
        if (typeof valueA === 'number' && typeof valueB === 'number') {
            comparison = valueA - valueB;
        } else {
            // Compare text alphabetically using localeCompare().
            // Date-only strings in yyyy-MM-dd format can also be compared this way
            // because their year, month and day components are ordered consistently.
            comparison = String(valueA).localeCompare(String(valueB));
        }

        // Reverse the comparison result when descending order is selected.
        return direction === 'asc' ? comparison : -comparison;
    });
}
