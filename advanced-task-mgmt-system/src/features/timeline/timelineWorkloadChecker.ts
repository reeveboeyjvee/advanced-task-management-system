import type { Task } from '../../types/task';
import type { UserListItem } from '../../types/user';
import { parseUtcDateTime } from '../../utils/dateUtils';

// Store two tasks that have overlapping scheduled date ranges.
export interface WorkloadOverlapPair {
    firstTask: Task;
    secondTask: Task;
}

// Store an assignee and all pairs of tasks that overlap in their schedule.
export interface AssigneeWorkloadOverlap {
    assignee: UserListItem;
    overlappingPairs: WorkloadOverlapPair[];
}

// Store a task together with its parsed start and end timestamps.
// Using timestamps avoids repeatedly converting dates during comparisons.
interface ScheduledTask {
    task: Task;
    startTime: number;
    endTime: number;
}

// Find tasks assigned to the same person that have overlapping scheduled date ranges.
export function getTimelineWorkloadOverlaps(
    tasks: Task[],
    users: UserListItem[],
): AssigneeWorkloadOverlap[] {
    // Group scheduled tasks by assignee ID so tasks can be compared within each person's workload.
    const tasksByAssignee = new Map<string, ScheduledTask[]>();

    // Process each task and keep only those with valid scheduling information.
    for (const task of tasks) {
        // Skip archived or deleted tasks, as well as tasks without an assignee or complete dates.
        if (
            task.archived_at !== null ||
            task.deleted_at !== null ||
            !task.assignee_id ||
            !task.start_date ||
            !task.due_date
        ) {
            continue;
        }

        // Convert the task's start and due dates into Date objects for validation.
        const startDate = parseUtcDateTime(task.start_date);
        const dueDate = parseUtcDateTime(task.due_date);

        // Skip tasks with invalid dates or a due date that is earlier than their start date.
        if (!startDate || !dueDate || dueDate.getTime() < startDate.getTime()) {
            continue;
        }

        // Get the existing scheduled tasks for this assignee, or start with an empty array.
        const assigneeTasks = tasksByAssignee.get(task.assignee_id) ?? [];

        // Store the task with its start and end timestamps for later comparisons.
        assigneeTasks.push({
            task,
            startTime: startDate.getTime(),
            endTime: dueDate.getTime(),
        });

        // Save the updated task list using the assignee ID as the key.
        tasksByAssignee.set(task.assignee_id, assigneeTasks);
    }

    // Store the results for assignees who have overlapping tasks.
    const workloadOverlaps: AssigneeWorkloadOverlap[] = [];

    // Check the scheduled tasks belonging to each user.
    for (const assignee of users) {
        // Retrieve only the tasks assigned to the current user.
        const assigneeTasks = tasksByAssignee.get(assignee.id) ?? [];
        const overlappingPairs: WorkloadOverlapPair[] = [];

        // Compare each task with the tasks that come after it in the array.
        // Starting the second loop at firstIndex + 1 prevents comparing a task with itself
        // or checking the same pair more than once.
        for (let firstIndex = 0; firstIndex < assigneeTasks.length; firstIndex++) {
            const firstTask = assigneeTasks[firstIndex];

            for (
                let secondIndex = firstIndex + 1;
                secondIndex < assigneeTasks.length;
                secondIndex++
            ) {
                const secondTask = assigneeTasks[secondIndex];

                // Check whether the two tasks' scheduled date ranges overlap.
                // The inclusive comparisons also treat tasks sharing the same boundary
                // date or time as overlapping.
                const hasOverlap =
                    firstTask.startTime <= secondTask.endTime &&
                    secondTask.startTime <= firstTask.endTime;

                if (hasOverlap) {
                    // Store both tasks so the Timeline can identify the overlapping schedules.
                    overlappingPairs.push({
                        firstTask: firstTask.task,
                        secondTask: secondTask.task,
                    });
                }
            }
        }

        // Only include users who have at least one overlapping task pair.
        if (overlappingPairs.length > 0) {
            workloadOverlaps.push({
                assignee,
                overlappingPairs,
            });
        }
    }

    // Return the workload overlap results for all affected assignees.
    return workloadOverlaps;
}
