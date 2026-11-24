import type { Task, TaskDependency } from '../types/task';
import { isBefore } from 'date-fns';
import { parseUtcDateTime } from '../utils/dateUtils';

// Store information about one dependency that has a scheduling conflict.
// A dependency task is a prerequisite that must be completed before another task can start.
export interface TaskScheduleConflict {
    dependencyTask: Task;
}

// Store the updated start and due dates after changing a task's schedule.
// The due date can be null when the task does not have a due date.
export interface TaskScheduleDates {
    start_date: string;
    due_date: string | null;
}

// Check whether adding a prerequisite relationship would create a cycle.
// A circular dependency happens when tasks depend on each other in a loop.
// For example, Task A depends on Task B, Task B depends on Task C,
// and Task C depends on Task A. This would make it impossible to complete the tasks in order.
export function wouldCreateCircularDependency(
    taskId: string,
    dependsOnTaskId: string,
    dependencies: TaskDependency[],
): boolean {
    // Keep track of tasks that have already been checked to avoid processing them repeatedly.
    const visited = new Set<string>();

    // Start checking from the task that the current task wants to depend on.
    const pendingTaskIds = [dependsOnTaskId];

    // Group prerequisites by the task that depends on them.
    // This allows the function to quickly find the prerequisites of a task.
    const dependenciesByTaskId = new Map<string, string[]>();

    for (const dependency of dependencies) {
        // Get the existing prerequisites for this task, or start with an empty array.
        const prerequisites = dependenciesByTaskId.get(dependency.task_id) ?? [];

        // Add the prerequisite task ID to the current task's dependency list.
        prerequisites.push(dependency.depends_on_task_id);

        // Save the updated prerequisite list using the task ID as the key.
        dependenciesByTaskId.set(dependency.task_id, prerequisites);
    }

    // Follow the dependency relationships to check whether they eventually lead back to the original task.
    while (pendingTaskIds.length > 0) {
        // Remove the last task ID from the list of tasks waiting to be checked.
        // The exclamation mark tells TypeScript that an item is available because the list is not empty.
        const currentTaskId = pendingTaskIds.pop()!;

        // If the original task is reached, adding this dependency would create a circular relationship.
        if (currentTaskId === taskId) return true;

        // Skip tasks that have already been checked to avoid unnecessary repeated processing.
        if (visited.has(currentTaskId)) continue;

        // Mark the current task as checked.
        visited.add(currentTaskId);

        // Add the current task's prerequisites to the list so they can be checked next.
        for (const prerequisiteId of dependenciesByTaskId.get(currentTaskId) ?? []) {
            pendingTaskIds.push(prerequisiteId);
        }
    }

    // No path leads back to the original task, so the dependency would not create a cycle.
    return false;
}

// Shift a task's schedule while preserving its original elapsed duration.
// All calculations use UTC timestamps so hours and minutes are not lost.
export function shiftTaskScheduleToStart(
    startDate: string,
    dueDate: string | null,
    newStartDate: string,
): TaskScheduleDates | null {
    // Parse the original start timestamp and the requested new start timestamp.
    const parsedStartDate = parseUtcDateTime(startDate);
    const parsedNewStartDate = parseUtcDateTime(newStartDate);

    // Stop if either timestamp is missing or invalid.
    if (!parsedStartDate || !parsedNewStartDate) {
        return null;
    }

    // If the task has no due date, only update its start timestamp.
    if (!dueDate) {
        return {
            start_date: parsedNewStartDate.toISOString(),
            due_date: null,
        };
    }

    // Parse the original due timestamp.
    const parsedDueDate = parseUtcDateTime(dueDate);

    // Reject invalid schedules and due timestamps earlier than the start timestamp.
    if (!parsedDueDate || isBefore(parsedDueDate, parsedStartDate)) {
        return null;
    }

    // Calculate the original elapsed duration in milliseconds.
    // Unlike calendar-day calculations, this preserves the exact hours and minutes.
    const duration = parsedDueDate.getTime() - parsedStartDate.getTime();

    // Calculate the new due timestamp by applying the original duration.
    const newDueDate = new Date(parsedNewStartDate.getTime() + duration);

    // Return ISO timestamps, which consistently represent UTC instants.
    return {
        start_date: parsedNewStartDate.toISOString(),
        due_date: newDueDate.toISOString(),
    };
}

// Order a batch so selected prerequisite tasks are saved before their dependents.
// This uses topological sorting with Kahn's algorithm.
// Topological sorting arranges tasks so that every prerequisite appears before its dependent task.
export function orderTasksByDependencies(
    taskIds: string[],
    dependencies: TaskDependency[],
): string[] {
    // Store the selected task IDs in a Set for quick membership checks.
    const selectedIds = new Set(taskIds);

    // Track how many prerequisites each selected task still has to process.
    // Tasks with zero prerequisites can be placed earlier in the final order.
    const prerequisiteCounts = new Map(taskIds.map((taskId) => [taskId, 0]));

    // Group dependent tasks by their prerequisite task ID.
    // This makes it easier to find which tasks become ready after a prerequisite is processed.
    const dependentsByPrerequisite = new Map<string, string[]>();

    for (const dependency of dependencies) {
        // Only consider dependencies where both tasks are included in the selected task list.
        if (
            !selectedIds.has(dependency.task_id) ||
            !selectedIds.has(dependency.depends_on_task_id)
        ) {
            continue;
        }

        // Increase the prerequisite count for the dependent task.
        // Each dependency represents one prerequisite that must be processed first.
        prerequisiteCounts.set(
            dependency.task_id,
            (prerequisiteCounts.get(dependency.task_id) ?? 0) + 1,
        );

        // Get the tasks that depend on the current prerequisite, or start with an empty array.
        const dependents = dependentsByPrerequisite.get(dependency.depends_on_task_id) ?? [];

        // Add the dependent task to the prerequisite's list.
        dependents.push(dependency.task_id);

        // Save the updated list using the prerequisite task ID as the key.
        dependentsByPrerequisite.set(dependency.depends_on_task_id, dependents);
    }

    // Start with tasks that have no prerequisites because they can be processed immediately.
    const ready = taskIds.filter((taskId) => prerequisiteCounts.get(taskId) === 0);

    // Store the tasks in their dependency order.
    const ordered: string[] = [];

    // Track tasks that have already been added to the final order.
    const orderedIds = new Set<string>();

    // Process ready tasks using an index instead of Array.shift().
    // This avoids repeatedly shifting the remaining array elements.
    for (let index = 0; index < ready.length; index++) {
        const taskId = ready[index];

        // Add the current task to the final order and mark it as processed.
        ordered.push(taskId);
        orderedIds.add(taskId);

        // Check the tasks that depend on the current task.
        for (const dependentId of dependentsByPrerequisite.get(taskId) ?? []) {
            // Reduce the remaining prerequisite count because one prerequisite has been processed.
            const remainingPrerequisites = (prerequisiteCounts.get(dependentId) ?? 0) - 1;

            prerequisiteCounts.set(dependentId, remainingPrerequisites);

            // A task is ready to be processed when all its prerequisites have been processed.
            if (remainingPrerequisites === 0) {
                ready.push(dependentId);
            }
        }
    }

    // Add any tasks that were not processed, such as tasks involved in circular dependencies.
    // Keep their original order instead of removing them from the result.
    for (const taskId of taskIds) {
        if (!orderedIds.has(taskId)) {
            ordered.push(taskId);
        }
    }

    // Return the tasks arranged according to their dependency order.
    return ordered;
}

// Find prerequisites that finish after the current task's start timestamp.
// A dependent task must not start before its prerequisite has finished.
export function getTaskScheduleConflicts(
    taskId: string,
    taskStartDate: string,
    tasks: Task[],
    dependencies: TaskDependency[],
): TaskScheduleConflict[] {
    // Convert the task's proposed start date into a Date object for comparison.
    const startDate = parseUtcDateTime(taskStartDate);

    // Return an empty result if the start date cannot be parsed.
    if (!startDate) return [];

    // Create a Map of tasks using their IDs as keys for direct task lookups.
    const tasksById = new Map(tasks.map((task) => [task.id, task]));

    // Store prerequisite tasks whose due dates conflict with the proposed start date.
    const conflicts: TaskScheduleConflict[] = [];

    // Check the dependencies to find the prerequisites belonging to the current task.
    for (const dependency of dependencies) {
        // Skip dependencies that belong to other tasks.
        if (dependency.task_id !== taskId) continue;

        // Find the prerequisite task using its ID.
        const dependencyTask = tasksById.get(dependency.depends_on_task_id);

        // Skip the dependency if its task does not exist or has no due date.
        if (!dependencyTask?.due_date) continue;

        // Convert the prerequisite task's due date into a Date object for comparison.
        const dependencyDueDate = parseUtcDateTime(dependencyTask.due_date);

        // A scheduling conflict occurs when the proposed start date is earlier
        // than the prerequisite task's due date.
        if (dependencyDueDate && isBefore(startDate, dependencyDueDate)) {
            // Store the prerequisite task so the caller can identify the conflict.
            conflicts.push({ dependencyTask });
        }
    }

    // Return all prerequisite tasks that conflict with the proposed start date.
    return conflicts;
}

// Find dependent tasks that start before the current task's finish timestamp.
// Changing a prerequisite's due timestamp may create conflicts with its dependents.
export function getDependentTaskScheduleConflicts(
    taskId: string,
    taskDueDate: string,
    tasks: Task[],
    dependencies: TaskDependency[],
): Task[] {
    // Convert the updated due date into a Date object for comparison.
    const dueDate = parseUtcDateTime(taskDueDate);

    // Return an empty result if the due date cannot be parsed.
    if (!dueDate) return [];

    // Create a Map of tasks using their IDs as keys for direct task lookups.
    const tasksById = new Map(tasks.map((task) => [task.id, task]));

    // Store dependent tasks whose start dates conflict with the updated due date.
    const conflicts: Task[] = [];

    // Check the dependencies to find tasks that depend on the current task.
    for (const dependency of dependencies) {
        // Skip dependencies that do not use the current task as their prerequisite.
        if (dependency.depends_on_task_id !== taskId) continue;

        // Find the dependent task using its ID.
        const dependentTask = tasksById.get(dependency.task_id);

        // Skip the dependent task if it does not exist or has no start date.
        if (!dependentTask?.start_date) continue;

        // Convert the dependent task's start date into a Date object for comparison.
        const startDate = parseUtcDateTime(dependentTask.start_date);

        // A scheduling conflict occurs when the dependent task starts
        // before the current task's updated due date.
        if (startDate && isBefore(startDate, dueDate)) {
            // Store the dependent task so the caller can identify the conflict.
            conflicts.push(dependentTask);
        }
    }

    // Return all dependent tasks affected by the updated due date.
    return conflicts;
}
