import type { Task } from '../../types/task';
import type { UserListItem } from '../../types/user';
import { parseUtcDateTime } from '../../utils/dateUtils';

// Store the two tasks involved in an overlapping schedule.
// Keeping the original Task objects allows the UI to display their titles and dates.
export interface WorkloadOverlapPair {
    firstTask: Task;
    secondTask: Task;
}

// Store workload overlap information for one assignee.
// Each entry represents one person and all the overlapping task pairs assigned to them.
export interface AssigneeWorkloadOverlap {
    assignee: UserListItem;
    overlappingPairs: WorkloadOverlapPair[];
}

// Identify tasks assigned to the same person whose scheduled date ranges overlap.
export function getTimelineWorkloadOverlaps(tasks: Task[], users: UserListItem[]): AssigneeWorkloadOverlap[] {
    // Create a lookup map so each assignee's tasks can be grouped using their user ID.
    // A Map stores key-value pairs, where the key is the assignee ID and the value
    // is an array containing that person's scheduled tasks.
    const tasksByAssignee = new Map<string, Task[]>();

    // Only consider tasks that are active, assigned to someone and have valid dates.
    // Archived or deleted tasks should not contribute to the active workload summary.
    const scheduledTasks = tasks.filter((task) => {
        if (task.archived_at !== null || task.deleted_at !== null || !task.assignee_id ||
            !task.start_date || !task.due_date
        ) {
            return false;
        }

        // Convert the stored date strings into Date objects so their timestamps
        // can be compared accurately rather than comparing formatted date text.
        const startDate = parseUtcDateTime(task.start_date);
        const dueDate = parseUtcDateTime(task.due_date);

        // Ignore invalid date values and tasks whose due date is before their start date.
        return (startDate !== null && dueDate !== null && dueDate.getTime() >= startDate.getTime());
    });

    // Group the scheduled tasks by assignee ID.
    // Tasks belonging to different users are stored in separate groups so that
    // their schedules are never incorrectly compared with one another.
    scheduledTasks.forEach((task) => {
        const assigneeId = task.assignee_id;

        // Skip tasks without an assignee ID.
        // This also allows TypeScript to confirm that assigneeId is a string.
        if (!assigneeId) return;

        // Retrieve the existing task group, or create a new empty group
        // when this is the first task assigned to this person.
        const assigneeTasks = tasksByAssignee.get(assigneeId) ?? [];

        // Add the current task to the assignee's group.
        assigneeTasks.push(task);

        // Save the updated group back into the Map.
        tasksByAssignee.set(assigneeId, assigneeTasks);
    });

    // Compare tasks within each assignee's group and collect overlapping pairs.
    const workloadOverlaps: AssigneeWorkloadOverlap[] = [];

    users.forEach((assignee) => {
        // Retrieve only the tasks assigned to the current user.
        // If the user has no scheduled tasks, use an empty array.
        const assigneeTasks = tasksByAssignee.get(assignee.id) ?? [];

        // Store the overlapping pairs found for this particular assignee.
        const overlappingPairs: WorkloadOverlapPair[] = [];

        // Compare each task with the tasks that appear after it in the array.
        // Starting the second loop at firstIndex + 1 prevents comparing a task
        // with itself and avoids counting the same pair twice.
        for (let firstIndex = 0; firstIndex < assigneeTasks.length; firstIndex++) {
            const firstTask = assigneeTasks[firstIndex];

            const firstStart = parseUtcDateTime(firstTask.start_date!);
            const firstEnd = parseUtcDateTime(firstTask.due_date!);

            for (let secondIndex = firstIndex + 1; secondIndex < assigneeTasks.length; secondIndex++) {
                const secondTask = assigneeTasks[secondIndex];

                const secondStart = parseUtcDateTime(secondTask.start_date!);
                const secondEnd = parseUtcDateTime(secondTask.due_date!);

                // Two date ranges overlap when each task starts before or
                // on the date that the other task finishes.
                // The inclusive comparison also treats tasks scheduled on
                // the same date as overlapping.
                const hasOverlap =
                    firstStart!.getTime() <= secondEnd!.getTime() &&
                    secondStart!.getTime() <= firstEnd!.getTime();

                if (hasOverlap) {
                    // Keep both tasks so the UI can identify exactly which
                    // scheduled tasks are contributing to the workload overlap.
                    overlappingPairs.push({
                        firstTask,
                        secondTask
                    });
                }
            }
        }

        // Only include assignees who actually have overlapping task schedules.
        if (overlappingPairs.length > 0) {
            workloadOverlaps.push({
                assignee,
                overlappingPairs
            });
        }
    });

    return workloadOverlaps;
}