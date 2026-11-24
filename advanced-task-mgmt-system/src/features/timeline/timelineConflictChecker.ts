import type { Task, TaskDependency } from '../../types/task';
import { isBefore } from 'date-fns';
import { parseUtcDateTime } from '../../utils/dateUtils';

// Store the task and its prerequisite task when a scheduling conflict is found.
export interface TimelineScheduleConflict {
    task: Task;
    dependencyTask: Task;
}

// Find scheduling conflicts between Timeline tasks and their prerequisites.
export function getTimelineScheduleConflicts(
    tasks: Task[],
    dependencies: TaskDependency[],
): TimelineScheduleConflict[] {
    const conflicts: TimelineScheduleConflict[] = [];

    // Create a Map of tasks using their IDs as keys.
    // This allows a task to be retrieved directly without searching the entire array.
    const tasksById = new Map(tasks.map((task) => [task.id, task]));

    // Group dependencies by task ID so each task can access its own prerequisites.
    // This avoids checking every dependency for every task.
    const dependenciesByTaskId = new Map<string, TaskDependency[]>();

    for (const dependency of dependencies) {
        // Get the existing dependencies for this task, or start with an empty array.
        const taskDependencies = dependenciesByTaskId.get(dependency.task_id) ?? [];

        // Add the current prerequisite to the task's dependency list.
        taskDependencies.push(dependency);

        // Save the updated dependency list using the task ID as the key.
        dependenciesByTaskId.set(dependency.task_id, taskDependencies);
    }

    // Check each task against its own prerequisites to identify scheduling conflicts.
    for (const task of tasks) {
        // Skip tasks without a start date because their scheduling cannot be checked.
        if (!task.start_date) continue;

        // Convert the task's start date into a Date object for date comparison.
        const startDate = parseUtcDateTime(task.start_date);

        // Skip the task if its start date cannot be parsed.
        if (!startDate) continue;

        // Retrieve only the prerequisites belonging to the current task.
        const taskDependencies = dependenciesByTaskId.get(task.id) ?? [];

        for (const dependency of taskDependencies) {
            // Find the prerequisite task using its ID.
            const dependencyTask = tasksById.get(dependency.depends_on_task_id);

            // Skip the dependency if its task does not exist or has no due date.
            if (!dependencyTask?.due_date) continue;

            // Convert the prerequisite task's due date for comparison.
            const dependencyDueDate = parseUtcDateTime(dependencyTask.due_date);

            // A conflict occurs when the current task starts before its prerequisite is due.
            if (dependencyDueDate && isBefore(startDate, dependencyDueDate)) {
                // Store both tasks so the Timeline can identify which tasks are involved.
                conflicts.push({ task, dependencyTask });
            }
        }
    }

    // Return all scheduling conflicts found in the Timeline.
    return conflicts;
}
