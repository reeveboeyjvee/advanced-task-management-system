import type { Task, TaskDependency } from '../types/task';
import { addDays, differenceInCalendarDays, format, isBefore } from 'date-fns';
import { parseDateOnly } from '../utils/dateUtils';

// Store information about one dependency that has a scheduling conflict.
export interface TaskScheduleConflict {
    dependencyTask: Task;
}

export interface TaskScheduleDates {
    start_date: string;
    due_date: string | null;
}

// Check whether adding a prerequisite relationship would create a cycle.
export function wouldCreateCircularDependency(
    taskId: string,
    dependsOnTaskId: string,
    dependencies: TaskDependency[]
): boolean {
    const visited = new Set<string>();
    const pendingTaskIds = [dependsOnTaskId];

    while (pendingTaskIds.length > 0) {
        const currentTaskId = pendingTaskIds.pop()!;
        if (currentTaskId === taskId) return true;
        if (visited.has(currentTaskId)) continue;

        visited.add(currentTaskId);
        for (const dependency of dependencies) {
            if (dependency.task_id === currentTaskId) {
                pendingTaskIds.push(dependency.depends_on_task_id);
            }
        }
    }

    return false;
}

// Shift a task's schedule while preserving its existing calendar-day duration.
export function shiftTaskScheduleToStart(
    startDate: string,
    dueDate: string | null,
    newStartDate: string
): TaskScheduleDates | null {
    const parsedStartDate = parseDateOnly(startDate);
    const parsedNewStartDate = parseDateOnly(newStartDate);

    if (!parsedStartDate || !parsedNewStartDate) {
        return null;
    }

    if (!dueDate) {
        return { start_date: format(parsedNewStartDate, 'yyyy-MM-dd'), due_date: null };
    }

    const parsedDueDate = parseDateOnly(dueDate);
    if (!parsedDueDate || isBefore(parsedDueDate, parsedStartDate)) {
        return null;
    }

    const duration = differenceInCalendarDays(parsedDueDate, parsedStartDate);

    return {
        start_date: format(parsedNewStartDate, 'yyyy-MM-dd'),
        due_date: format(addDays(parsedNewStartDate, duration), 'yyyy-MM-dd')
    };
}

// Order a batch so selected prerequisite tasks are saved before their dependents.
export function orderTasksByDependencies(
    taskIds: string[],
    dependencies: TaskDependency[]
): string[] {
    const selectedIds = new Set(taskIds);
    const prerequisiteCounts = new Map(taskIds.map((taskId) => [taskId, 0]));
    const dependentsByPrerequisite = new Map<string, string[]>();

    for (const dependency of dependencies) {
        if (
            !selectedIds.has(dependency.task_id) ||
            !selectedIds.has(dependency.depends_on_task_id)
        ) {
            continue;
        }

        prerequisiteCounts.set(
            dependency.task_id,
            (prerequisiteCounts.get(dependency.task_id) ?? 0) + 1
        );
        const dependents = dependentsByPrerequisite.get(dependency.depends_on_task_id) ?? [];
        dependents.push(dependency.task_id);
        dependentsByPrerequisite.set(dependency.depends_on_task_id, dependents);
    }

    const ready = taskIds.filter((taskId) => prerequisiteCounts.get(taskId) === 0);
    const ordered: string[] = [];
    const orderedIds = new Set<string>();

    while (ready.length > 0) {
        const taskId = ready.shift()!;
        ordered.push(taskId);
        orderedIds.add(taskId);

        for (const dependentId of dependentsByPrerequisite.get(taskId) ?? []) {
            const remainingPrerequisites = (prerequisiteCounts.get(dependentId) ?? 0) - 1;
            prerequisiteCounts.set(dependentId, remainingPrerequisites);
            if (remainingPrerequisites === 0) ready.push(dependentId);
        }
    }

    // Keep cyclic entries in the original order; completion validation will reject them.
    for (const taskId of taskIds) {
        if (!orderedIds.has(taskId)) ordered.push(taskId);
    }

    return ordered;
}

// Find dependencies whose due dates are later than the current task's start date.
export function getTaskScheduleConflicts(taskId: string, taskStartDate: string, tasks: Task[],
    dependencies: TaskDependency[]
): TaskScheduleConflict[] {
    // No valid start date means there is nothing to compare.
    const startDate = parseDateOnly(taskStartDate);

    if (!startDate) {
        return [];
    }

    // Only check dependencies belonging to the current task.
    const taskDependencies = dependencies.filter((dependency) => dependency.task_id === taskId);

    const conflicts: TaskScheduleConflict[] = [];

    for (const dependency of taskDependencies) {
        const dependencyTask = tasks.find((task) => task.id === dependency.depends_on_task_id);

        if (!dependencyTask || !dependencyTask.due_date) {
            continue;
        }

        const dependencyDueDate = parseDateOnly(dependencyTask.due_date);

        if (!dependencyDueDate) {
            continue;
        }

        // The task cannot start before its prerequisite is due.
        if (isBefore(startDate, dependencyDueDate)) {
            conflicts.push({ dependencyTask });
        }
    }

    return conflicts;
}

// Find dependent tasks that start before the current task's due date.
export function getDependentTaskScheduleConflicts(taskId: string, taskDueDate: string, tasks: Task[],
    dependencies: TaskDependency[]
): Task[] {
    // Convert the current task's due date.
    const dueDate = parseDateOnly(taskDueDate);

    if (!dueDate) {
        return [];
    }

    // Find tasks that depend on the current task.
    const dependentTasks = dependencies
        .filter((dependency) => dependency.depends_on_task_id === taskId)
        .map((dependency) => tasks.find((task) => task.id === dependency.task_id))
        .filter((task): task is Task => task !== undefined);

    // Keep dependent tasks that start before this task is due.
    return dependentTasks.filter((dependentTask) => {
        if (!dependentTask.start_date) {
            return false;
        }

        const startDate = parseDateOnly(dependentTask.start_date);

        return startDate !== null && isBefore(startDate, dueDate);
    })
}