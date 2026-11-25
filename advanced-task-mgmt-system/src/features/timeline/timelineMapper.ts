import type { Task as GanttTask } from '@jaeungkim/gantt-chart';
import { parseUtcDateTime } from '../../utils/dateUtils';
import type { Task, TaskDependency } from '../../types/task';
import { getTimelineBarClassName } from './TimelineBar';

// Convert a database timestamp into a Malaysia calendar date for the Gantt chart.
function getMalaysiaDateInput(value: string): string | null {
    // Parse the timestamp first so it can be converted using Malaysia's timezone.
    const date = parseUtcDateTime(value);

    // Return null if the timestamp cannot be parsed into a valid date.
    if (!date) {
        return null;
    }

    // Extract the date parts using Malaysia's timezone (UTC+8).
    // This ensures the Gantt chart displays dates according to Malaysia's calendar date.
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kuala_Lumpur',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(date);

    // Get the year, month and day separately so they can be combined
    // into the YYYY-MM-DD format expected by the Gantt chart.
    const year = parts.find((part) => part.type === 'year')?.value;
    const month = parts.find((part) => part.type === 'month')?.value;
    const day = parts.find((part) => part.type === 'day')?.value;

    // Return the formatted date only when all three date parts are available.
    return year && month && day ? `${year}-${month}-${day}` : null;
}

// Return tasks with valid start and due dates that can be displayed on the Timeline.
export function getDatedTimelineTasks(tasks: Task[]): Task[] {
    // Only tasks with a complete and valid date range can be displayed on the Timeline.
    return tasks.filter((task) => {
        // Skip tasks that are missing either the start date or the due date.
        // Both dates are required to display a task as a Gantt chart bar.
        if (!task.start_date || !task.due_date) {
            return false;
        }

        // Convert both timestamps into Date objects so their validity and order can be checked.
        const startDate = parseUtcDateTime(task.start_date);
        const endDate = parseUtcDateTime(task.due_date);

        // Keep the task only when both dates are valid and the due date
        // is the same as or later than the start date.
        return startDate !== null && endDate !== null && endDate.getTime() >= startDate.getTime();
    });
}

// Convert application tasks into the data structure required by the Gantt chart.
export function mapTasksToGanttTasks(
    tasks: Task[],
    dependencies: TaskDependency[],
    conflictTaskIds: Set<string>,
): GanttTask[] {
    // Store the IDs of tasks that will appear on the Timeline.
    // A Set allows us to check whether a task is visible without searching the entire array.
    const visibleTaskIds = new Set(tasks.map((task) => task.id));

    // Group prerequisite tasks by the task that depends on them.
    // This allows each Gantt task to receive its own list of dependencies.
    const dependenciesByTaskId = new Map<string, NonNullable<GanttTask['dependencies']>>();

    for (const dependency of dependencies) {
        // task_id is the task that depends on another task.
        // depends_on_task_id is the prerequisite task that must be completed first.
        const { task_id, depends_on_task_id } = dependency;

        // Only display a dependency when both the dependent task
        // and its prerequisite are included in the Timeline.
        if (!visibleTaskIds.has(task_id) || !visibleTaskIds.has(depends_on_task_id)) {
            continue;
        }

        // Get the prerequisite list already created for this task.
        // If this is the first dependency, start with an empty list.
        const taskDependencies = dependenciesByTaskId.get(task_id) ?? [];

        // Add the prerequisite using the dependency format supported by the Gantt chart.
        // FS (Finish-to-Start) means the prerequisite must finish before
        // the dependent task can start.
        taskDependencies.push({
            targetId: depends_on_task_id,
            type: 'FS',
        });

        // Store the updated prerequisite list so additional dependencies
        // for the same task can be added during the next iteration.
        dependenciesByTaskId.set(task_id, taskDependencies);
    }

    // Sort tasks by their start dates so they appear in a consistent order.
    // When two tasks have the same start date, use their titles to determine the order.
    // Create a copy first to avoid modifying the original tasks array.
    const sortedTasks = [...tasks].sort((a, b) => {
        const dateDifference = a.start_date!.localeCompare(b.start_date!);
        return dateDifference !== 0 ? dateDifference : a.title.localeCompare(b.title);
    });

    // Convert each sorted application task into the format expected by the Gantt chart.
    return sortedTasks.map((task, index) => ({
        // Use the task's database ID as the Gantt chart ID
        // so task references remain consistent between the application and the chart.
        id: task.id,

        // Display the task title as the name of its Gantt chart bar.
        name: task.title,

        // Convert the scheduled dates into Malaysia's calendar date format.
        // The non-null assertions are safe here because this mapper receives
        // tasks that have already passed the date validation step.
        startDate: getMalaysiaDateInput(task.start_date!)!,
        endDate: getMalaysiaDateInput(task.due_date!)!,

        // Preserve the parent-child relationship only when the parent task
        // is also included in the Timeline.
        // Use null when the parent is not visible so the chart does not
        // reference a task that is missing from its data.
        parentId:
            task.parent_task_id && visibleTaskIds.has(task.parent_task_id)
                ? task.parent_task_id
                : null,

        // Assign a sequence number based on the task's position in the sorted list.
        // Convert it to a string because the Gantt chart expects a string value.
        sequence: String(index + 1),

        // Attach the prerequisite relationships collected for this task.
        // Use an empty array when the task has no visible dependencies.
        dependencies: dependenciesByTaskId.get(task.id) ?? [],

        // Apply the appropriate CSS class to highlight tasks with scheduling conflicts.
        // Tasks without conflicts receive the normal Timeline bar styling.
        className: getTimelineBarClassName(conflictTaskIds.has(task.id)),
    }));
}
