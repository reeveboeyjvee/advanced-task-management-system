import type { Task, TaskDependency } from '../../types/task';
import { getTaskScheduleConflicts } from '../../logic/dependencyRules';

// Store information about one scheduling conflict found in the Timeline.
// The task is the one that cannot start on time because its prerequisite
// task has not reached its required completion date.
export interface TimelineScheduleConflict {
    task: Task;
    dependencyTask: Task;
}

// Check the visible Timeline tasks for scheduling conflicts involving
// their prerequisite tasks.
export function getTimelineScheduleConflicts(
    tasks: Task[],
    dependencies: TaskDependency[]
): TimelineScheduleConflict[] {
    // Store all the scheduling conflicts found during the check.
    const conflicts: TimelineScheduleConflict[] = [];

    // Check each task individually to determine whether its start date
    // conflicts with the due date of any prerequisite task.
    tasks.forEach((task) => {
        // A task without a start date cannot be checked for a scheduling conflict.
        if (!task.start_date) return;

        const taskConflicts = getTaskScheduleConflicts(task.id, task.start_date, tasks, dependencies);

        // Each result represents one prerequisite task whose due date
        // is later than the current task's start date.
        taskConflicts.forEach((conflict) => {
            conflicts.push({ task, dependencyTask: conflict.dependencyTask });
        });
    });

    // Return the conflicts so the Timeline can use them later
    // to display scheduling warnings.
    return conflicts;
}