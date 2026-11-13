import type { Task as GanttTask } from '@jaeungkim/gantt-chart';
import { parseUtcDateTime } from '../../utils/dateUtils';
import type { Task, TaskDependency } from '../../types/task';
import { getTimelineScheduleConflicts } from './timelineConflictChecker';
import { getTimelineBarClassName } from './TimelineBar';

// Convert application tasks and dependencies into Gantt chart tasks.
// The application Task type and the Gantt chart Task type have different property names and structures.
// This function acts as a mapper between the two formats without changing the original application data.
export function mapTasksToGanttTasks(tasks: Task[], dependencies: TaskDependency[]): GanttTask[] {
    // Only include tasks with valid start and due timestamps.
    // A Gantt chart needs both dates to calculate where a task starts and how long its bar should appear.
    const datedTasks = tasks.filter((task) => {
        // Exclude tasks that do not have either a start date or a due date.
        // Tasks without complete scheduling information cannot be displayed with an accurate duration.
        if (!task.start_date || !task.due_date) {
            return false;
        }

        // Parse both timestamps using the shared UTC date utility.
        // This ensures that Gantt validation uses the same timezone interpretation
        // as dependency scheduling and other date calculations in the application.
        const startDate = parseUtcDateTime(task.start_date);
        const endDate = parseUtcDateTime(task.due_date);

        // Check that both timestamps are valid and that the due timestamp
        // is not earlier than the start timestamp.
        // Comparing actual timestamps also accounts for their time components.
        return startDate !== null && endDate !== null && endDate.getTime() >= startDate.getTime();
    });

    // Keep track of tasks that will appear in the timeline.
    // A Set stores unique task IDs and makes it easier to check whether a task is included.
    // This is useful when deciding which dependency relationships can be displayed.
    const visibleTaskIds = new Set(datedTasks.map((task) => task.id));

    // Group dependencies under the task that depends on another task.
    // A Map stores key-value pairs, where each task ID is associated with its dependency list.
    // NonNullable removes null and undefined from the dependencies property type.
    const dependenciesByTaskId = new Map<string, NonNullable<GanttTask['dependencies']>>();

    // Go through every dependency relationship to prepare the Gantt chart connections.
    dependencies.forEach((dependency) => {
        // Extract the task ID and its prerequisite task ID from the dependency record.
        // task_id identifies the dependent task.
        // depends_on_task_id identifies the prerequisite task.
        const { task_id, depends_on_task_id } = dependency;

        // Only map relationships where both tasks appear in the timeline.
        // A dependency line cannot be displayed correctly if either related task is missing.
        if (!visibleTaskIds.has(task_id) || !visibleTaskIds.has(depends_on_task_id)) {
            // Skip this dependency and continue processing the remaining relationships.
            return;
        }

        // Retrieve the existing dependency list for the current task.
        // If the task does not have any dependencies in the Map yet, start with an empty array.
        const taskDependencies = dependenciesByTaskId.get(task_id) ?? [];

        // Add the prerequisite relationship using the format expected by the Gantt chart library.
        taskDependencies.push({
            // Identify the task that must be completed before the current task can start.
            targetId: depends_on_task_id,

            // FS means Finish-to-Start dependency.
            // The dependent task can start after its prerequisite task finishes.
            type: 'FS'
        });

        // Save the updated dependency list under the current task's ID.
        // This allows multiple prerequisite relationships to be stored for the same task.
        dependenciesByTaskId.set(task_id, taskDependencies);
    });

    // Identify tasks that have dependency scheduling conflicts.
    // These tasks will receive a special CSS class when they are displayed in the Gantt chart.
    const conflictTaskIds = new Set(
        getTimelineScheduleConflicts(datedTasks, dependencies).map((conflict) => conflict.task.id)
    );

    // Sort tasks by start date, then title for consistent ordering.
    // The spread operator creates a new array so the original datedTasks array is not modified.
    const sortedTasks = [...datedTasks].sort((a, b) => {
        // Compare the complete ISO UTC timestamp strings to determine which task should appear first.
        // ISO timestamps with consistent timezone representation can be compared alphabetically in 
        // chronological order.
        const dateDifference = a.start_date!.localeCompare(b.start_date!);

        // If both tasks have the same start date, sort them alphabetically by title.
        // This provides a consistent order when multiple tasks start on the same date.
        return dateDifference !== 0 ? dateDifference : a.title.localeCompare(b.title);
    });

    // Convert application task fields into the Gantt chart format.
    // map() creates a new array by transforming each application task into a GanttTask object.
    return sortedTasks.map((task, index) => ({
        // Use the original task ID to identify the task in the Gantt chart.
        id: task.id,

        // Map the application task title to the Gantt chart's name property.
        name: task.title,

        // Map the application's start date to the Gantt chart's startDate property.
        startDate: task.start_date!,

        // Map the application's due date to the Gantt chart's endDate property.
        endDate: task.due_date!,

        // Preserve the parent-child task relationship when the parent is also visible in the timeline.
        // If the parent task is missing or not included, use null to indicate that there is no visible parent.
        parentId: task.parent_task_id && visibleTaskIds.has(task.parent_task_id) ? task.parent_task_id : null,

        // Assign a sequence number based on the task's position in the sorted array.
        // Convert it to a string to match the Gantt chart's expected type.
        sequence: String(index + 1),

        // Retrieve the prerequisite relationships associated with the current task.
        // Use an empty array when the task does not have any dependencies.
        dependencies: dependenciesByTaskId.get(task.id) ?? [],

        // Apply the conflict styling class when the task starts before its prerequisite finishes.
        className: getTimelineBarClassName(conflictTaskIds.has(task.id))
    }))
}