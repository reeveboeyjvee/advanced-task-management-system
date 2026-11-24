import type { Task } from '../types/task';

// Available task grouping options.
export type TaskGroupBy = 'none' | 'section' | 'status' | 'priority' | 'project' | 'assignee';

// Information returned for each task group.
export interface TaskGroup {
    key: string;
    label: string;
    tasks: Task[];
}

// Additional information needed to group tasks.
// The Maps are used to find display names using their IDs.
interface GroupOptions {
    sectionNames?: Map<string, string>;
    sectionPositions?: Map<string, number>;
    projectNames?: Map<string, string>;
    userNames?: Map<string, string>;
}

// Define the order of task statuses.
const statusOrder: Task['status'][] = ['Backlog', 'To Do', 'In Progress', 'In Review', 'Done'];

// Define the order of task priorities.
const priorityOrder: Task['priority'][] = ['Low', 'Medium', 'High', 'Urgent'];

// Group tasks based on the selected grouping option.
export function groupTasks(
    tasks: Task[],
    groupBy: TaskGroupBy,
    options: GroupOptions = {},
): TaskGroup[] {
    // Get the available names used to display group labels.
    const { sectionNames, sectionPositions, projectNames, userNames } = options;

    // Return all tasks as one group when grouping is disabled.
    if (groupBy === 'none') {
        return [{ key: 'all', label: 'All Tasks', tasks }];
    }

    // Store the groups using their unique keys.
    // Map helps prevent creating duplicate groups for the same key.
    const groups = new Map<string, TaskGroup>();

    // Check each task and place it into the matching group.
    tasks.forEach((task) => {
        let key: string;
        let label: string;

        // Determine the group key and display label based on the selected option.
        switch (groupBy) {
            case 'section':
                label = task.section_id
                    ? (sectionNames?.get(task.section_id) ?? 'Unknown Section')
                    : 'No Section';

                // Group sections with the same name, even across different projects.
                key = label.toLowerCase();
                break;

            case 'status':
                key = task.status;
                label = task.status;
                break;

            case 'priority':
                key = task.priority;
                label = task.priority;
                break;

            case 'project':
                key = task.project_id ?? 'no-project';
                label = task.project_id
                    ? (projectNames?.get(task.project_id) ?? 'Unknown Project')
                    : 'No Project';
                break;

            case 'assignee':
                key = task.assignee_id ?? 'unassigned';
                label = task.assignee_id
                    ? (userNames?.get(task.assignee_id) ?? 'Unknown User')
                    : 'Unassigned';
                break;
        }

        // Create a group if it does not exist yet.
        if (!groups.has(key)) {
            groups.set(key, { key, label, tasks: [] });
        }

        // Add the current task to the matching group's task list.
        // The non-null assertion is used because the group was created if it did not exist.
        groups.get(key)!.tasks.push(task);
    });

    // Convert the groups into an array for sorting and returning.
    const result = Array.from(groups.values());

    // Sort status groups according to the predefined status order.
    if (groupBy === 'status') {
        return result.sort(
            (a, b) =>
                statusOrder.indexOf(a.label as Task['status']) -
                statusOrder.indexOf(b.label as Task['status']),
        );
    }

    // Sort priority groups according to the predefined priority order.
    if (groupBy === 'priority') {
        return result.sort(
            (a, b) =>
                priorityOrder.indexOf(a.label as Task['priority']) -
                priorityOrder.indexOf(b.label as Task['priority']),
        );
    }

    // Keep sections in their configured order.
    if (groupBy === 'section') {
        return result.sort((a, b) => {
            const getPosition = (group: TaskGroup) => {
                const positions = group.tasks
                    .map((task) =>
                        task.section_id ? sectionPositions?.get(task.section_id) : undefined,
                    )
                    .filter((position): position is number => position !== undefined);

                return positions.length > 0 ? Math.min(...positions) : Number.MAX_SAFE_INTEGER;
            };

            return getPosition(a) - getPosition(b) || a.label.localeCompare(b.label);
        });
    }

    // Sort other groups alphabetically.
    return result.sort((a, b) => a.label.localeCompare(b.label));
}
