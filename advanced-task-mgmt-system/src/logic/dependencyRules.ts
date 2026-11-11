import type { Task, TaskDependency } from '../types/task';
import { addDays, differenceInCalendarDays, format, isBefore } from 'date-fns';
import { parseDateOnly } from '../utils/dateUtils';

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
    // Store task IDs that have already been checked to avoid processing them repeatedly.
    // A Set only stores unique values, which prevents revisiting the same task.
    const visited = new Set<string>();

    // Start checking from the task that the current task wants to depend on.
    // This allows us to trace its existing prerequisites.
    const pendingTaskIds = [dependsOnTaskId];

    // Continue checking while there are still tasks waiting to be processed.
    while (pendingTaskIds.length > 0) {
        // Remove the last task ID from the array to check its dependencies.
        // The ! tells TypeScript that a value will exist because the array length was checked.
        const currentTaskId = pendingTaskIds.pop()!;

        // If the search reaches the original task, adding this dependency would create a cycle.
        if (currentTaskId === taskId) return true;

        // Skip the task if it has already been checked.
        if (visited.has(currentTaskId)) continue;

        // Mark the current task as visited to prevent checking it again.
        visited.add(currentTaskId);

        // Find the prerequisites of the current task.
        // Each matching dependency identifies another task that must be completed first.
        for (const dependency of dependencies) {
            if (dependency.task_id === currentTaskId) {
                // Add the prerequisite task to the pending list so its dependencies can also be checked.
                // This allows the search to follow multiple levels of task dependencies.
                pendingTaskIds.push(dependency.depends_on_task_id);
            }
        }
    }

    // No circular dependency was found after checking all reachable prerequisites.
    return false;
}

// Shift a task's schedule while preserving its existing calendar-day duration.
// Moving the start date also moves the due date by the same number of calendar days.
export function shiftTaskScheduleToStart(
    startDate: string,
    dueDate: string | null,
    newStartDate: string,
): TaskScheduleDates | null {
    // Convert the original start date and new start date into Date objects.
    // parseDateOnly helps handle date-only strings consistently without relying on time values.
    const parsedStartDate = parseDateOnly(startDate);
    const parsedNewStartDate = parseDateOnly(newStartDate);

    // Stop if either date is invalid because the schedule cannot be calculated correctly.
    if (!parsedStartDate || !parsedNewStartDate) {
        return null;
    }

    // If the task has no due date, only update its start date.
    // The due date remains null because no duration needs to be preserved.
    if (!dueDate) {
        return { start_date: format(parsedNewStartDate, 'yyyy-MM-dd'), due_date: null };
    }

    // Convert the original due date into a Date object.
    const parsedDueDate = parseDateOnly(dueDate);

    // Reject the schedule if the due date is invalid or earlier than the original start date.
    // A task should not have a due date before its start date.
    if (!parsedDueDate || isBefore(parsedDueDate, parsedStartDate)) {
        return null;
    }

    // Calculate the original task duration in calendar days.
    // differenceInCalendarDays compares calendar dates rather than exact hours or minutes.
    // For example, 10 November to 13 November has a duration of 3 calendar days.
    const duration = differenceInCalendarDays(parsedDueDate, parsedStartDate);

    // Return the new schedule with the original duration preserved.
    return {
        start_date: format(parsedNewStartDate, 'yyyy-MM-dd'),
        // Add the original duration to the new start date to calculate the new due date.
        due_date: format(addDays(parsedNewStartDate, duration), 'yyyy-MM-dd'),
    };
}

// Order a batch so selected prerequisite tasks are saved before their dependents.
// This uses topological sorting with Kahn's algorithm.
// Topological sorting arranges tasks so that every prerequisite appears before its dependent task.
export function orderTasksByDependencies(
    taskIds: string[],
    dependencies: TaskDependency[],
): string[] {
    // Store the selected task IDs in a Set for faster membership checks.
    // This helps determine whether a dependency belongs to the current batch.
    const selectedIds = new Set(taskIds);

    // Count how many prerequisites each selected task has.
    // Every task starts with a count of zero before its dependencies are checked.
    const prerequisiteCounts = new Map(taskIds.map((taskId) => [taskId, 0]));

    // Store which tasks depend on each prerequisite task.
    // The prerequisite task ID is the key, and its dependent task IDs are stored in an array.
    const dependentsByPrerequisite = new Map<string, string[]>();

    // Go through all dependency relationships to identify connections within the selected batch.
    for (const dependency of dependencies) {
        // Only consider a dependency when both related tasks are included in the current batch.
        // Dependencies involving tasks outside the batch do not affect this batch's ordering.
        if (
            !selectedIds.has(dependency.task_id) ||
            !selectedIds.has(dependency.depends_on_task_id)
        ) {
            continue;
        }

        // Increase the prerequisite count of the dependent task.
        // Each dependency represents one task that must be processed before this task.
        prerequisiteCounts.set(
            dependency.task_id,
            (prerequisiteCounts.get(dependency.task_id) ?? 0) + 1,
        );

        // Retrieve the existing dependent tasks for this prerequisite.
        // Use an empty array when this prerequisite does not have any dependents yet.
        const dependents = dependentsByPrerequisite.get(dependency.depends_on_task_id) ?? [];

        // Add the current dependent task to the prerequisite's dependent list.
        dependents.push(dependency.task_id);

        // Save the updated dependent list in the Map.
        dependentsByPrerequisite.set(dependency.depends_on_task_id, dependents);
    }

    // Find tasks that have no prerequisites within the selected batch.
    // These tasks can be processed immediately because nothing else needs to come before them.
    const ready = taskIds.filter((taskId) => prerequisiteCounts.get(taskId) === 0);

    // Store the task IDs in the order they are processed.
    const ordered: string[] = [];

    // Track task IDs that have already been added to the ordered list.
    // A Set prevents the same task from being added more than once.
    const orderedIds = new Set<string>();

    // Continue processing while there are tasks with no remaining prerequisites.
    while (ready.length > 0) {
        // Remove the first available task from the ready list.
        // This follows the order in which tasks become ready.
        const taskId = ready.shift()!;

        // Add the task to the final processing order.
        ordered.push(taskId);

        // Mark the task as processed.
        orderedIds.add(taskId);

        // Find all tasks that depend on the task that was just processed.
        for (const dependentId of dependentsByPrerequisite.get(taskId) ?? []) {
            // Reduce the dependent task's prerequisite count because one prerequisite has been processed.
            const remainingPrerequisites = (prerequisiteCounts.get(dependentId) ?? 0) - 1;

            // Update the number of prerequisites that the dependent task still needs.
            prerequisiteCounts.set(dependentId, remainingPrerequisites);

            // When the count reaches zero, all prerequisites have been processed.
            // The dependent task can now be added to the ready list.
            if (remainingPrerequisites === 0) ready.push(dependentId);
        }
    }

    // Keep cyclic entries in the original order; completion validation will reject them.
    // Kahn's algorithm cannot process tasks that are part of a cycle.
    // This preserves the remaining task IDs instead of silently removing them.
    for (const taskId of taskIds) {
        if (!orderedIds.has(taskId)) ordered.push(taskId);
    }

    // Return the tasks arranged in prerequisite order.
    return ordered;
}

// Find dependencies whose due dates are later than the current task's start date.
// A task should not start before its prerequisite task has reached its due date.
export function getTaskScheduleConflicts(
    taskId: string,
    taskStartDate: string,
    tasks: Task[],
    dependencies: TaskDependency[],
): TaskScheduleConflict[] {
    // Convert the current task's start date into a Date object.
    // This allows date-fns to compare it with prerequisite due dates.
    const startDate = parseDateOnly(taskStartDate);

    // No valid start date means there is nothing to compare.
    if (!startDate) {
        return [];
    }

    // Only check dependencies belonging to the current task.
    // This prevents unrelated task dependencies from being included in the validation.
    const taskDependencies = dependencies.filter((dependency) => dependency.task_id === taskId);

    // Store prerequisite tasks that have scheduling conflicts.
    const conflicts: TaskScheduleConflict[] = [];

    // Check each prerequisite relationship belonging to the current task.
    for (const dependency of taskDependencies) {
        // Find the actual prerequisite task using its ID.
        // The dependency record only stores task IDs, so the task list is used to retrieve its details.
        const dependencyTask = tasks.find((task) => task.id === dependency.depends_on_task_id);

        // Skip the dependency if its task cannot be found or does not have a due date.
        if (!dependencyTask || !dependencyTask.due_date) {
            continue;
        }

        // Convert the prerequisite task's due date into a Date object.
        const dependencyDueDate = parseDateOnly(dependencyTask.due_date);

        // Skip the dependency if its due date is invalid.
        if (!dependencyDueDate) {
            continue;
        }

        // The task cannot start before its prerequisite is due.
        // isBefore returns true only when the current task's start date is earlier than the prerequisite's
        // due date.
        if (isBefore(startDate, dependencyDueDate)) {
            // Add the prerequisite task to the conflict list for later display or validation.
            conflicts.push({ dependencyTask });
        }
    }

    // Return all prerequisite tasks that have scheduling conflicts.
    return conflicts;
}

// Find dependent tasks that start before the current task's due date.
// A dependent task should not start before the task it depends on is due.
export function getDependentTaskScheduleConflicts(
    taskId: string,
    taskDueDate: string,
    tasks: Task[],
    dependencies: TaskDependency[],
): Task[] {
    // Convert the current task's due date into a Date object.
    const dueDate = parseDateOnly(taskDueDate);

    // Stop if the due date is invalid because it cannot be compared with other task dates.
    if (!dueDate) {
        return [];
    }

    // Find tasks that depend on the current task.
    const dependentTasks = dependencies
        // Find dependency records where the current task is the prerequisite.
        .filter((dependency) => dependency.depends_on_task_id === taskId)
        // Retrieve the actual dependent task using its ID.
        .map((dependency) => tasks.find((task) => task.id === dependency.task_id))
        // Remove undefined results when a dependent task cannot be found.
        // The type predicate tells TypeScript that the remaining values are Task objects.
        .filter((task): task is Task => task !== undefined);

    // Keep dependent tasks that start before this task is due.
    return dependentTasks.filter((dependentTask) => {
        // A task without a start date cannot be checked for a scheduling conflict.
        if (!dependentTask.start_date) {
            return false;
        }

        // Convert the dependent task's start date into a Date object.
        const startDate = parseDateOnly(dependentTask.start_date);

        // Return true only when the start date is valid and earlier than the current task's due date.
        return startDate !== null && isBefore(startDate, dueDate);
    });
}
