import type { Task as GanttTask } from '@jaeungkim/gantt-chart';
import { parseUtcDateTime } from '../../utils/dateUtils';
import type { Task, TaskDependency } from '../../types/task';
import { getTimelineBarClassName } from './TimelineBar';

// Return tasks with valid start and due dates that can be displayed on the Timeline.
export function getDatedTimelineTasks(tasks: Task[]): Task[] {
    // Filter out tasks that do not have a complete and valid date range.
    return tasks.filter((task) => {
        // Skip tasks without either a start date or a due date.
        if (!task.start_date || !task.due_date) {
            return false;
        }

        // Convert the task's start and due dates into Date objects for validation.
        const startDate = parseUtcDateTime(task.start_date);
        const endDate = parseUtcDateTime(task.due_date);

        // Keep the task only if both dates are valid and the due date
        // is not earlier than the start date.
        return startDate !== null && endDate !== null && endDate.getTime() >= startDate.getTime();
    });
}

// Convert validated application tasks into the format required by the Gantt chart.
export function mapTasksToGanttTasks(
    tasks: Task[],
    dependencies: TaskDependency[],
    conflictTaskIds: Set<string>,
): GanttTask[] {
    // Store the visible task IDs in a Set for quick membership checks.
    const visibleTaskIds = new Set(tasks.map((task) => task.id));

    // Group visible prerequisite relationships by the task that depends on them.
    // The grouped dependencies will be used when creating the Gantt chart data.
    const dependenciesByTaskId = new Map<string, NonNullable<GanttTask['dependencies']>>();

    for (const dependency of dependencies) {
        // Get the dependent task ID and its prerequisite task ID.
        const { task_id, depends_on_task_id } = dependency;

        // Only include dependencies where both tasks are visible on the Timeline.
        if (!visibleTaskIds.has(task_id) || !visibleTaskIds.has(depends_on_task_id)) {
            continue;
        }

        // Get the existing prerequisites for this task, or start with an empty array.
        const taskDependencies = dependenciesByTaskId.get(task_id) ?? [];

        // Add the prerequisite relationship using the Gantt chart's dependency format.
        // FS (Finish-to-Start) means the prerequisite task must finish before
        // the dependent task can start.
        taskDependencies.push({
            targetId: depends_on_task_id,
            type: 'FS',
        });

        // Save the updated dependency list using the dependent task ID as the key.
        dependenciesByTaskId.set(task_id, taskDependencies);
    }

    // Sort tasks by start date, using the title when two tasks have the same start date.
    // Create a copy first so the original task array is not modified.
    const sortedTasks = [...tasks].sort((a, b) => {
        const dateDifference = a.start_date!.localeCompare(b.start_date!);
        return dateDifference !== 0 ? dateDifference : a.title.localeCompare(b.title);
    });

    // Convert each sorted application task into the structure expected by the Gantt chart.
    return sortedTasks.map((task, index) => ({
        // Use the original task ID to identify the task in the Gantt chart.
        id: task.id,

        // Use the task title as the label displayed on the Gantt bar.
        name: task.title,

        // Provide the task's scheduled start and due dates.
        startDate: task.start_date!,
        endDate: task.due_date!,

        // Assign a parent task only if it is also visible on the Timeline.
        // Otherwise, use null because the parent task is not available in the chart.
        parentId:
            task.parent_task_id && visibleTaskIds.has(task.parent_task_id)
                ? task.parent_task_id
                : null,

        // Assign a sequence number based on the task's position after sorting.
        sequence: String(index + 1),

        // Attach the prerequisite relationships for this task, or an empty array
        // if the task does not have any visible dependencies.
        dependencies: dependenciesByTaskId.get(task.id) ?? [],

        // Apply the appropriate Timeline bar styling based on whether
        // the task has a scheduling conflict.
        className: getTimelineBarClassName(conflictTaskIds.has(task.id)),
    }));
}
