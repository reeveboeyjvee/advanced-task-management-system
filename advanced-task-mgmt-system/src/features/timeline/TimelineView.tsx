import { useMemo, useRef, useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router';
import type { Task } from '../../types/task';
import {
    ReactGanttChart,
    type GanttHandle,
    type GanttScaleKey,
    type Task as GanttTask,
    type TaskTransformed,
} from '@jaeungkim/gantt-chart';
import '@jaeungkim/gantt-chart/style.css';
import {
    useTaskState,
    usePeopleState,
    useProjectState,
    useAppStatus,
    useDependencyState,
} from '../../state/StateContext';
import { getDatedTimelineTasks, mapTasksToGanttTasks } from './timelineMapper';
import { getTimelineScheduleConflicts } from './timelineConflictChecker';
import {
    dateInputToUtcTimestamp,
    parseUtcDateTime,
    getNextUtcStartTimestamp,
} from '../../utils/dateUtils';
import {
    getTaskScheduleConflicts,
    getDependentTaskScheduleConflicts,
    shiftTaskScheduleToStart,
} from '../../logic/dependencyRules';
import { useTasks } from '../../hooks/useTasks';
import { useToast } from '../../state/ToastContext';
import type { TimelineScheduleConflict } from './timelineConflictChecker';
import { getTimelineWorkloadOverlaps } from './timelineWorkloadChecker';
import TaskDialog from '../../components/tasks/TaskDialog';
import DependencyArrow from './DependencyArrow';
import ConflictWarning from './ConflictWarning';
import '../../styles/Timeline.css';

// Define the timeline scales supported by the Gantt chart.
// GanttScaleKey ensures that only valid scale values can be selected.
const TIMELINE_SCALES: GanttScaleKey[] = ['day', 'week', 'month', 'quarter', 'year'];

// Convert a Gantt date into its calendar date for database storage.
// The Gantt chart uses UTC calendar dates, so extract the UTC date
// without applying the browser's or Malaysia's timezone.
function getMalaysiaDateInput(value: string): string | null {
    // The Gantt chart may return a date-only string.
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return value;
    }

    // Convert the supplied date into a JavaScript Date object.
    // Return null if the date cannot be interpreted correctly.
    const date = parseUtcDateTime(value);

    if (!date) {
        return null;
    }

    // The Gantt chart returns edited dates as UTC ISO timestamps.
    // Extract only the YYYY-MM-DD portion for consistent calendar-date comparisons.
    return date.toISOString().slice(0, 10);
}

// Shift a Gantt calendar date by the specified number of days.
// Use UTC calendar operations to avoid browser timezone differences.
function shiftCalendarDate(value: string, days: number): string {
    const dateInput = getMalaysiaDateInput(value);

    if (!dateInput) return value;

    // Create the date at UTC midnight so adding days does not accidentally
    // change the calendar date because of the user's local timezone.
    const date = new Date(`${dateInput}T00:00:00.000Z`);
    date.setUTCDate(date.getUTCDate() + days);

    return date.toISOString().slice(0, 10);
}

// Accept only 6-digit hex colours before using them in generated CSS.
function isValidHexColor(value: string | null | undefined): value is string {
    // The regular expression also acts as a TypeScript type guard.
    // When this returns true, TypeScript knows the value is a valid string.
    return typeof value === 'string' && /^#[0-9A-Fa-f]{6}$/.test(value);
}

// Choose dark or white text depending on how light the project colour is.
function getReadableTextColor(hex: string): string {
    // Extract the red, green and blue components from the hexadecimal colour.
    const red = parseInt(hex.slice(1, 3), 16);
    const green = parseInt(hex.slice(3, 5), 16);
    const blue = parseInt(hex.slice(5, 7), 16);

    // Calculate the colour's approximate brightness.
    // Lighter backgrounds use dark text, while darker backgrounds use white text.
    const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;

    return luminance > 0.55 ? '#17181d' : '#ffffff';
}

// Build a CSS-safe class name that identifies one task's bar and list row.
function getTaskClassName(taskId: string): string {
    // Remove unsupported characters so task IDs can safely be used in CSS selectors.
    return `timeline-task-${taskId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

// Escape user-provided text before placing it inside a CSS string.
function escapeCssString(value: string): string {
    // Escape special CSS characters so task or user names cannot accidentally
    // break the generated CSS content declaration.
    return value
        .replace(/\\/g, '\\\\')
        .replace(/"/g, '\\"')
        .replace(/</g, '\\3c ')
        .replace(/[\r\n]+/g, ' ');
}

// Number of days before a deadline when a task is highlighted as due soon.
const DUE_SOON_DAYS = 7;

// Adjust to match how your app marks a finished task.
function isTaskComplete(task: Task): boolean {
    return task.status === 'Done';
}

// Completed tasks never get a deadline warning.
// due_date represents 23:59 Malaysia time, so a task due today is not overdue until that time passes.
function getDeadlineClassName(task: Task, now: number): string | undefined {
    // Tasks without deadlines or already marked as Done do not need deadline warnings.
    if (!task.due_date || isTaskComplete(task)) return undefined;

    // Convert the stored due date into a timestamp for comparison with the current time.
    const dueDate = parseUtcDateTime(task.due_date);

    if (!dueDate) return undefined;

    const dueTime = dueDate.getTime();

    // Apply the overdue class when the deadline has already passed.
    if (dueTime < now) return 'timeline-task-overdue';

    // Apply the due-soon class when the deadline is within the next seven days.
    if (dueTime <= now + DUE_SOON_DAYS * 24 * 60 * 60 * 1000) {
        return 'timeline-task-due-soon';
    }

    return undefined;
}

export default function TimelineView() {
    // Retrieve tasks, registered user profiles, dependencies, loading/error states from
    // shared application state.
    // These custom hooks allow this component to access application data
    // without having to pass everything down through multiple component props.
    const { tasks } = useTaskState();
    const { users } = usePeopleState();
    const { projects } = useProjectState();
    const { isLoading, error } = useAppStatus();
    const { dependencies, isLoadingDependencies, dependencyError } = useDependencyState();

    // Reuse the existing task update workflow to persist Timeline changes.
    // This keeps database updates consistent with the rest of the application.
    const { editTask } = useTasks();

    // Display feedback when a task is successfully or unsuccessfully rescheduled.
    const { showToast } = useToast();

    // Create a reference to the Gantt chart's imperative API.
    // This allows the parent component to control navigation and scale changes
    // without directly modifying the chart's internal state.
    const ganttRef = useRef<GanttHandle>(null);

    // Reference to the chart wrapper, used to detect tooltips cut off at the bottom.
    const chartContainerRef = useRef<HTMLDivElement>(null);

    // Prevent multiple overlapping database updates for the same task.
    // useRef keeps this Set between renders without causing additional renders
    // whenever a task ID is added or removed.
    const savingTaskIds = useRef<Set<string>>(new Set());

    // Read the previously selected Timeline scale from the URL.
    // useSearchParams allows the component to read and update URL query parameters.
    const [searchParams, setSearchParams] = useSearchParams();

    // Prefer the URL value so the selected scale can be shared through a link.
    // Fall back to localStorage when the URL does not contain a saved scale.
    const savedScale = searchParams.get('timelineScale') ?? localStorage.getItem('timelineScale');

    // Accept only supported Gantt scales; otherwise, use the monthly view.
    // This prevents an invalid URL or stored value from being passed to the chart.
    const initialScale =
        TIMELINE_SCALES.find((timelineScale) => timelineScale === savedScale) ?? 'month';

    // Store the currently selected timeline scale.
    // The initial scale is monthly to provide a useful overview of task schedules.
    const [scale, setScale] = useState<GanttScaleKey>(initialScale);

    // Track chart remounts so rejected or failed changes can be restored
    // from the latest task dates stored in shared application state.
    // Changing this value updates the chart's key, causing React to recreate it.
    const [chartVersion, setChartVersion] = useState(0);

    // Track the task selected for editing and whether its dialog is open.
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);
    const [isDialogOpen, setIsDialogOpen] = useState(false);

    // Current time used for overdue / due-soon checks.
    // Stored in state because Date.now() is impure and can't be called during render.
    const [now, setNow] = useState(() => Date.now());

    // Refresh hourly so deadline outlines update without a page reload.
    // The cleanup function clears the interval when the component unmounts,
    // preventing an unnecessary background timer from continuing to run.
    useEffect(() => {
        const intervalId = window.setInterval(() => setNow(Date.now()), 60 * 60 * 1000);
        return () => window.clearInterval(intervalId);
    }, []);

    // Flip a bar tooltip above its bar when it would be clipped at the bottom.
    // Tooltips with enough room below keep the library's default position.
    useEffect(() => {
        const container = chartContainerRef.current;
        if (!container) return;

        const GAP = 8;
        let hoveredBar: HTMLElement | null = null;

        function adjustTooltip() {
            // Find the tooltip currently rendered inside the Gantt chart.
            const tooltip = container!.querySelector<HTMLElement>('.gantt-bar-tooltip');
            if (!tooltip) return;

            // Reset first so the measurement uses the library's natural position.
            tooltip.style.translate = '';
            tooltip.classList.remove('timeline-tooltip-above');

            const tooltipRect = tooltip.getBoundingClientRect();
            const limit = Math.min(container!.getBoundingClientRect().bottom, window.innerHeight);

            if (tooltipRect.bottom > limit) {
                const barRect = hoveredBar?.getBoundingClientRect();

                // Place the tooltip's bottom edge just above the hovered bar.
                const targetTop = barRect
                    ? barRect.top - GAP - tooltipRect.height
                    : tooltipRect.top - tooltipRect.height - 40;

                // Move the tooltip using CSS instead of changing the chart's layout.
                tooltip.style.translate = `0 ${targetTop - tooltipRect.top}px`;
                tooltip.classList.add('timeline-tooltip-above');
            }
        }

        function handleMouseOver(event: MouseEvent) {
            // Remember which task bar the user is hovering over.
            // This helps position the tooltip relative to the correct bar.
            const bar = (event.target as HTMLElement).closest<HTMLElement>('.gantt-task-bar');
            if (bar) hoveredBar = bar;
        }

        // MutationObserver detects changes to the chart's DOM.
        // This is useful because the Gantt library creates and updates tooltips dynamically.
        const observer = new MutationObserver(() => {
            adjustTooltip();

            // Discard mutations caused by our own style/class changes to avoid a loop.
            observer.takeRecords();
        });

        observer.observe(container, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['style', 'class'],
        });

        // Use event delegation so newly rendered task bars are handled automatically.
        container.addEventListener('mouseover', handleMouseOver);

        return () => {
            // Disconnect the observer and remove the event listener when the component unmounts.
            observer.disconnect();
            container.removeEventListener('mouseover', handleMouseOver);
        };
    }, []);

    // Exclude archived tasks from the active Timeline.
    // useMemo caches the filtered array and recalculates it only when the tasks change.
    const activeTasks = useMemo(
        () => tasks.filter((task) => task.archived_at === null && task.deleted_at === null),
        [tasks],
    );

    // Look up active tasks by ID without repeatedly searching the task array.
    // A Map provides efficient access when checking individual tasks.
    const activeTasksById = useMemo(
        () => new Map(activeTasks.map((task) => [task.id, task])),
        [activeTasks],
    );

    // Create a lookup map to find user details quickly using their IDs.
    const usersById = useMemo(() => new Map(users.map((user) => [user.id, user])), [users]);

    // Keep only active tasks with valid start and due dates.
    // Tasks without the required dates cannot be displayed accurately on the Gantt chart.
    const visibleTasks = useMemo(() => getDatedTimelineTasks(activeTasks), [activeTasks]);

    // Create a lookup Set for tasks displayed in the Timeline.
    // A Set makes it easy to check whether a task ID exists in the visible task list.
    const visibleTaskIds = useMemo(
        () => new Set(visibleTasks.map((task) => task.id)),
        [visibleTasks],
    );

    // Only include dependencies where both tasks are visible.
    // Dependencies referencing tasks outside the Timeline are excluded from the chart.
    const visibleDependencies = useMemo(
        () =>
            dependencies.filter(
                (dependency) =>
                    visibleTaskIds.has(dependency.task_id) &&
                    visibleTaskIds.has(dependency.depends_on_task_id),
            ),
        [dependencies, visibleTaskIds],
    );

    // Calculate scheduling conflicts once for both the chart and warning panel.
    // Memoization avoids running the same conflict checks unnecessarily.
    const scheduleConflicts = useMemo(
        () => getTimelineScheduleConflicts(visibleTasks, visibleDependencies),
        [visibleTasks, visibleDependencies],
    );

    // Reuse the conflict results when assigning Gantt bar styling.
    // This Set allows the chart mapper to quickly identify conflicting task IDs.
    const conflictTaskIds = useMemo(
        () => new Set(scheduleConflicts.map((conflict) => conflict.task.id)),
        [scheduleConflicts],
    );

    // Create a lookup map to find project details quickly using their IDs.
    const projectsById = useMemo(
        () => new Map(projects.map((project) => [project.id, project])),
        [projects],
    );

    // Convert validated tasks into the Gantt chart format.
    // The task name stays as the plain title so the tooltip shows the title only.
    // Each task also receives its project colour and CSS classes for its own
    // styling, plus the overdue or due-soon class when its deadline requires one.
    const ganttTasks: GanttTask[] = useMemo(() => {
        // First convert application tasks into the structure expected by the Gantt library.
        return mapTasksToGanttTasks(visibleTasks, visibleDependencies, conflictTaskIds).map(
            (ganttTask) => {
                // Find the original application task so its project and deadline information can be used.
                const task = activeTasksById.get(ganttTask.id);

                if (!task) return ganttTask;

                const projectColor = task.project_id
                    ? projectsById.get(task.project_id)?.color
                    : null;

                // Return a new task object instead of modifying the original Gantt task.
                // This adds the application's custom styling while preserving the chart's existing properties.
                return {
                    ...ganttTask,
                    color: isValidHexColor(projectColor) ? projectColor : ganttTask.color,
                    className: [
                        ganttTask.className,
                        getTaskClassName(task.id),
                        getDeadlineClassName(task, now),
                    ]
                        .filter(Boolean)
                        .join(' '),
                };
            },
        );
    }, [visibleTasks, visibleDependencies, conflictTaskIds, activeTasksById, projectsById, now]);

    // Generate per-task CSS rules for the Gantt chart. These rules add the assignee
    // name to the task list, colour the project bullet and keep bar text readable.
    const timelineTaskStyles = useMemo(
        () =>
            visibleTasks
                .map((task) => {
                    const taskClass = getTaskClassName(task.id);
                    const projectColor = task.project_id
                        ? projectsById.get(task.project_id)?.color
                        : null;
                    const assigneeName = task.assignee_id
                        ? (usersById.get(task.assignee_id)?.name ?? 'Unassigned')
                        : 'Unassigned';

                    const rules = [
                        // Task list only: " (Assignee name)" after the title.
                        // The ::after pseudo-element adds the name without changing the original task title.
                        `.gantt-grid-row.${taskClass} .gantt-grid-cell:first-child::after { content: " (${escapeCssString(assigneeName)})"; }`,
                    ];

                    if (isValidHexColor(projectColor)) {
                        // Project-coloured bullet in the task list.
                        // The custom CSS variable is used by the Gantt chart's task-row styling.
                        rules.push(`.gantt-grid-row.${taskClass} { --dot: ${projectColor}; }`);

                        // Readable label colour on the project-coloured bar.
                        // Conflict bars keep their own white text.
                        rules.push(
                            `.gantt-task-bar.${taskClass}:not(.timeline-task-conflict), ` +
                                `.gantt-task-bar.${taskClass}:not(.timeline-task-conflict) * ` +
                                `{ color: ${getReadableTextColor(projectColor)} !important; }`,
                        );
                    }

                    return rules.join('\n');
                })
                .join('\n'),
        [visibleTasks, projectsById, usersById],
    );

    // Identify overlapping schedules for each assignee.
    // The checker compares task schedules belonging to the same user.
    const workloadOverlaps = useMemo(
        () => getTimelineWorkloadOverlaps(visibleTasks, users),
        [visibleTasks, users],
    );

    // Move a task's start date to the latest prerequisite completion date.
    // Preserve its original duration and prevent conflicts with dependent tasks.
    async function handleMoveTaskStart(conflict: TimelineScheduleConflict) {
        const task = activeTasksById.get(conflict.task.id);

        if (!task?.start_date) return;

        // Prevent multiple simultaneous updates to the same task.
        if (savingTaskIds.current.has(task.id)) return;

        // Find the latest prerequisite completion date for this task.
        // This ensures that moving the task resolves all its current prerequisite conflicts.
        // Find the latest prerequisite completion timestamp.
        let latestPrerequisiteDueDate: string | null = null;
        let latestPrerequisiteTimestamp = Number.NEGATIVE_INFINITY;

        // Check every detected conflict involving this task.
        // The latest prerequisite deadline determines the earliest valid start date.
        for (const item of scheduleConflicts) {
            if (item.task.id !== task.id || !item.dependencyTask.due_date) {
                continue;
            }

            const currentTimestamp = parseUtcDateTime(item.dependencyTask.due_date);

            if (currentTimestamp && currentTimestamp.getTime() > latestPrerequisiteTimestamp) {
                latestPrerequisiteTimestamp = currentTimestamp.getTime();
                latestPrerequisiteDueDate = item.dependencyTask.due_date;
            }
        }

        if (!latestPrerequisiteDueDate) return;

        // Start on the calendar day after the latest prerequisite finishes.
        const newStartDate = getNextUtcStartTimestamp(latestPrerequisiteDueDate);

        if (!newStartDate) return;

        // Shift the task while preserving its original scheduled duration.
        // The helper calculates the new end date based on the same duration.
        const shiftedSchedule = shiftTaskScheduleToStart(
            task.start_date,
            task.due_date,
            newStartDate,
        );

        if (!shiftedSchedule) {
            showToast('Unable to calculate the updated task schedule.', 'error');
            return;
        }

        // Ensure moving this task does not create conflicts with its dependent tasks.
        // A dependent task must not be scheduled before its prerequisite finishes.
        if (shiftedSchedule.due_date) {
            const dependentConflicts = getDependentTaskScheduleConflicts(
                task.id,
                shiftedSchedule.due_date,
                activeTasks,
                dependencies,
            );

            if (dependentConflicts.length > 0) {
                showToast('Moving this task would create conflicts with dependent tasks.', 'error');
                return;
            }
        }

        // Mark the task as saving before starting the asynchronous database operation.
        // This prevents another update from starting for the same task.
        savingTaskIds.current.add(task.id);

        try {
            // Save the updated schedule using the existing task update workflow.
            await editTask(task.id, shiftedSchedule);
        } finally {
            // Always remove the task ID, even if the update fails.
            // This allows the user to try saving the task again.
            savingTaskIds.current.delete(task.id);
        }
    }

    // Save task date changes made through the Gantt chart.
    // The chart provides its complete updated task list, so compare it
    // with the existing chart data to identify the task that was changed.
    //
    // useCallback keeps the same function reference between renders
    // unless one of its dependencies changes. This is important because
    // the keyboard-accessibility useEffect also depends on this callback.
    const handleTasksChange = useCallback(
        async (updatedTasks: GanttTask[]) => {
            // Index the original Gantt tasks so each updated task can be checked in constant time.
            // This avoids repeatedly searching the original array for every updated task.
            const originalTasksById = new Map(ganttTasks.map((task) => [task.id, task]));

            const changedTask = updatedTasks.find((updatedTask) => {
                const originalTask = originalTasksById.get(updatedTask.id);

                if (!originalTask) return false;

                // Compare calendar dates rather than raw strings because
                // the Gantt chart may convert date-only strings into ISO timestamps.
                const originalStartDate = getMalaysiaDateInput(originalTask.startDate);
                const updatedStartDate = getMalaysiaDateInput(updatedTask.startDate);
                const originalEndDate = getMalaysiaDateInput(originalTask.endDate);
                const updatedEndDate = getMalaysiaDateInput(updatedTask.endDate);

                // Return true when either the start date or end date has changed.
                return originalStartDate !== updatedStartDate || originalEndDate !== updatedEndDate;
            });

            // Do nothing when the callback contains no actual date changes.
            if (!changedTask) return;

            const taskId = changedTask.id;

            // Avoid saving the same task more than once simultaneously.
            if (savingTaskIds.current.has(taskId)) return;

            const currentTask = activeTasksById.get(taskId);

            if (!currentTask) {
                // The task may have been removed from shared state before the chart finished updating.
                // Remount the chart to restore the latest available application data.
                setChartVersion((previous) => previous + 1);
                return;
            }

            // Convert the Gantt dates into Malaysia calendar dates.
            const startDateInput = getMalaysiaDateInput(changedTask.startDate);
            const dueDateInput = getMalaysiaDateInput(changedTask.endDate);

            if (!startDateInput || !dueDateInput) {
                showToast('Invalid task dates. The schedule was not saved.', 'error');
                setChartVersion((previous) => previous + 1);
                return;
            }

            // Maintain the application's Malaysia date convention:
            // task start dates use midnight Malaysia time and due dates use 23:59 Malaysia time.
            const startTimestamp = dateInputToUtcTimestamp(startDateInput);
            const dueTimestamp = dateInputToUtcTimestamp(dueDateInput, true);

            if (!startTimestamp || !dueTimestamp) {
                showToast('Unable to process the selected task dates.', 'error');
                setChartVersion((previous) => previous + 1);
                return;
            }

            // A task must not finish before it starts.
            // Compare timestamps so the validation checks the actual scheduled dates.
            if (new Date(dueTimestamp).getTime() < new Date(startTimestamp).getTime()) {
                showToast('The task due date cannot be before its start date.', 'error');
                setChartVersion((previous) => previous + 1);
                return;
            }

            // Check whether the proposed start date violates prerequisite schedules.
            const prerequisiteConflicts = getTaskScheduleConflicts(
                taskId,
                startTimestamp,
                activeTasks,
                dependencies,
            );

            // Check whether the proposed due date creates conflicts for dependent tasks.
            const dependentConflicts = getDependentTaskScheduleConflicts(
                taskId,
                dueTimestamp,
                activeTasks,
                dependencies,
            );

            // Reject the update if either side of the dependency relationship becomes invalid.
            if (prerequisiteConflicts.length > 0 || dependentConflicts.length > 0) {
                showToast(
                    'This schedule conflicts with task dependencies. The changes were not saved.',
                    'error',
                );
                setChartVersion((previous) => previous + 1);
                return;
            }

            // Mark the task as saving before making the database request.
            savingTaskIds.current.add(taskId);

            try {
                // Reuse the existing task update workflow to save both dates.
                // Shared application state is updated when the database operation succeeds.
                const success = await editTask(
                    taskId,
                    {
                        start_date: startTimestamp,
                        due_date: dueTimestamp,
                    },
                    {
                        // Avoid an additional full refresh because the existing shared state
                        // update workflow already handles the successful task update.
                        refresh: false,
                        showToast: false,
                    },
                );

                if (success) {
                    showToast('Task schedule updated successfully.', 'success');
                } else {
                    showToast('Unable to update the task schedule.', 'error');

                    // Remount the chart to discard the unsaved date changes.
                    setChartVersion((previous) => previous + 1);
                }
            } catch (saveError) {
                // Log the technical error for debugging while displaying a simpler message to the user.
                console.error('Unable to reschedule task:', saveError);

                showToast('An error occurred while updating the task schedule.', 'error');

                // Restore the chart using the latest dates from shared application state.
                setChartVersion((previous) => previous + 1);
            } finally {
                // Release the saving lock regardless of whether the update succeeded or failed.
                savingTaskIds.current.delete(taskId);
            }
        },
        [ganttTasks, activeTasksById, activeTasks, dependencies, editTask, showToast],
    );

    // Make Gantt task bars accessible to keyboard users.
    // The chart may render task bars dynamically, so observe it for new elements.
    useEffect(() => {
        const container = chartContainerRef.current;

        if (!container) return;

        function enhanceTaskBars() {
            const taskBars = container!.querySelectorAll<HTMLElement>('.gantt-task-bar');

            // Make the timeline scroll area keyboard-focusable and identifiable to screen readers.
            const scrollContainer =
                container!.querySelector<HTMLElement>('.gantt-scroll-container');

            if (scrollContainer) {
                // tabIndex allows users to focus the scroll area using the keyboard.
                scrollContainer.tabIndex = 0;
                scrollContainer.setAttribute('role', 'region');
                scrollContainer.setAttribute('aria-label', 'Timeline scroll area');
            }

            taskBars.forEach((bar) => {
                // Find the application task associated with this Gantt bar.
                // The custom class contains the original task ID.
                const taskClass = Array.from(bar.classList).find((className) =>
                    className.startsWith('timeline-task-'),
                );

                if (!taskClass) return;

                const taskId = taskClass.slice('timeline-task-'.length);
                const task = activeTasksById.get(taskId);

                if (!task) return;

                // Prepare readable date values for the screen reader description.
                // Fallback text is used when a date is missing or invalid.
                const startDate = task.start_date
                    ? (getMalaysiaDateInput(task.start_date) ?? 'Unavailable')
                    : 'Not scheduled';

                const dueDate = task.due_date
                    ? (getMalaysiaDateInput(task.due_date) ?? 'Unavailable')
                    : 'Not scheduled';

                // Resolve the assignee ID into a readable user name.
                const assignee = task.assignee_id
                    ? (usersById.get(task.assignee_id)?.name ?? 'Unassigned')
                    : 'Unassigned';

                // Allow keyboard users to focus and activate each task bar.
                bar.tabIndex = 0;
                bar.setAttribute('role', 'button');

                // Provide the task's important information without relying on its hover tooltip.
                // This gives screen reader users useful context before opening the task.
                bar.setAttribute(
                    'aria-label',
                    `Task: ${task.title}. Start date: ${startDate}. Due date: ${dueDate}. ` +
                        `Status: ${task.status}. Priority: ${task.priority}. ` +
                        `Assignee: ${assignee}. Press Enter or Space to open task details.`,
                );
            });
        }

        // Enhance existing task bars and bars added later by chart virtualization.
        // A MutationObserver detects newly created DOM elements without requiring a page reload.
        const observer = new MutationObserver(enhanceTaskBars);

        observer.observe(container, {
            childList: true,
            subtree: true,
        });

        // Apply accessibility attributes to task bars that already exist.
        enhanceTaskBars();

        function handleTaskBarKeyDown(event: KeyboardEvent) {
            const target = event.target as HTMLElement;
            const bar = target.closest<HTMLElement>('.gantt-task-bar');

            const scrollContainer =
                container!.querySelector<HTMLElement>('.gantt-scroll-container');

            // Do not intercept arrow keys when users are interacting with form controls.
            // Inputs and text areas need their normal keyboard behaviour.
            const isTextInput =
                target instanceof HTMLInputElement ||
                target instanceof HTMLTextAreaElement ||
                target instanceof HTMLSelectElement ||
                target.isContentEditable;

            // Check that no modifier keys are pressed before handling normal scrolling.
            const isPlainArrowKey =
                !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey;

            // Use the arrow keys to navigate the timeline without changing task dates.
            // This works when either a task bar or the scroll area has keyboard focus.
            if (
                scrollContainer &&
                (scrollContainer.contains(target) || (bar && container!.contains(bar))) &&
                !isTextInput &&
                isPlainArrowKey
            ) {
                const scrollAmount = 80;

                // Scroll horizontally or vertically according to the pressed arrow key.
                switch (event.key) {
                    case 'ArrowLeft':
                        event.preventDefault();
                        event.stopPropagation();
                        scrollContainer.scrollBy({ left: -scrollAmount });
                        return;

                    case 'ArrowRight':
                        event.preventDefault();
                        event.stopPropagation();
                        scrollContainer.scrollBy({ left: scrollAmount });
                        return;

                    case 'ArrowUp':
                        event.preventDefault();
                        event.stopPropagation();
                        scrollContainer.scrollBy({ top: -scrollAmount });
                        return;

                    case 'ArrowDown':
                        event.preventDefault();
                        event.stopPropagation();
                        scrollContainer.scrollBy({ top: scrollAmount });
                        return;
                }
            }

            // Date-editing shortcuts are available only when a task bar has focus.
            // Do not apply these shortcuts when users are interacting with another element.
            if (!bar || !container!.contains(bar) || event.altKey || event.metaKey) {
                return;
            }

            const isHorizontalArrow = event.key === 'ArrowLeft' || event.key === 'ArrowRight';

            // Shift and Ctrl are used as modifiers for task date editing.
            if ((event.shiftKey || event.ctrlKey) && isHorizontalArrow) {
                // Prevent the browser or Gantt library from handling the same shortcut.
                event.preventDefault();
                event.stopPropagation();

                // Identify the task whose dates will be changed.
                const taskClass = Array.from(bar.classList).find((className) =>
                    className.startsWith('timeline-task-'),
                );

                if (!taskClass) return;

                const taskId = taskClass.slice('timeline-task-'.length);
                const currentTask = ganttTasks.find((task) => task.id === taskId);

                if (!currentTask) return;

                // Determine whether the selected shortcut moves a date forward or backward.
                const days = event.key === 'ArrowRight' ? 1 : -1;

                // Create an updated task list while leaving all other tasks unchanged.
                // The new array is passed to the same validation and saving function used by the chart.
                const updatedTasks = ganttTasks.map((task) => {
                    if (task.id !== taskId) return task;

                    // Shift + Left/Right moves the entire task without changing its duration.
                    if (event.shiftKey && !event.ctrlKey) {
                        return {
                            ...task,
                            startDate: shiftCalendarDate(task.startDate, days),
                            endDate: shiftCalendarDate(task.endDate, days),
                        };
                    }

                    // Ctrl + Left/Right resizes the task by changing one date at a time.
                    if (event.ctrlKey) {
                        if (event.key === 'ArrowLeft') {
                            // Ctrl + Left extends the task earlier.
                            // Ctrl + Shift + Left moves its start date later.
                            return {
                                ...task,
                                startDate: shiftCalendarDate(
                                    task.startDate,
                                    event.shiftKey ? 1 : -1,
                                ),
                            };
                        }

                        // Ctrl + Right extends the task later.
                        // Ctrl + Shift + Right moves its due date earlier.
                        return {
                            ...task,
                            endDate: shiftCalendarDate(task.endDate, event.shiftKey ? -1 : 1),
                        };
                    }

                    return task;
                });

                // Reuse the existing validation and database update workflow.
                // This ensures keyboard changes follow the same rules as mouse-based changes.
                void handleTasksChange(updatedTasks);
                return;
            }

            // Enter and Space activate the focused task bar and open its existing editor.
            // Prevent the default Space behaviour, which would otherwise scroll the page.
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                event.stopPropagation();
                bar.click();
            }
        }

        // Listen for keyboard events on the chart container.
        // Event delegation allows the handler to work with dynamically created task bars.
        container.addEventListener('keydown', handleTaskBarKeyDown);

        return () => {
            // Clean up the observer and keyboard listener when dependencies change or the component unmounts.
            observer.disconnect();
            container.removeEventListener('keydown', handleTaskBarKeyDown);
        };
    }, [activeTasksById, usersById, ganttTasks, handleTasksChange]);

    // Navigate the Timeline horizontally to the current date.
    // Optional chaining prevents errors if the chart has not mounted yet.
    function handleScrollToToday() {
        ganttRef.current?.scrollToToday();
    }

    // Adjust the Timeline scale and horizontal position to fit all displayed tasks.
    // The chart automatically chooses the finest scale that fits the task date range.
    function handleZoomToFit() {
        ganttRef.current?.zoomToFit();
    }

    // Save the selected Timeline scale in the component state and URL.
    function persistScale(newScale: GanttScaleKey) {
        // Update React state so the scale selector displays the latest selection.
        setScale(newScale);

        // Preserve the selected scale when navigating between pages or revisiting the application.
        localStorage.setItem('timelineScale', newScale);

        // Also keep the scale in the URL.
        // Use the callback form to preserve other existing query parameters.
        setSearchParams(
            (currentParams) => {
                const nextParams = new URLSearchParams(currentParams);
                nextParams.set('timelineScale', newScale);
                return nextParams;
            },
            { replace: true },
        );
    }

    // Change the Timeline scale through the chart's imperative API.
    function handleScaleChange(newScale: GanttScaleKey) {
        // Update the Gantt chart itself and then persist the selected scale.
        ganttRef.current?.setScale(newScale);
        persistScale(newScale);
    }

    // Store the selected task in open task dialog.
    function openTaskDialog(task: Task) {
        // Keep the selected task in state so TaskDialog knows which task to display.
        setSelectedTask(task);
        setIsDialogOpen(true);
    }

    // Open the existing task dialog when a task bar or task-list row is clicked.
    function handleTaskClick(task: TaskTransformed) {
        // Find the original application task using the ID provided by the Gantt chart.
        const clickedTask = activeTasksById.get(task.id);

        // Do not open the dialog if the task no longer exists in the application state.
        if (!clickedTask) return;

        // Open the existing task editor.
        openTaskDialog(clickedTask);
    }

    // Close the dialog and clear the selected task.
    function handleCloseTaskDialog() {
        // Clear both values so the next dialog opening starts with the newly selected task.
        setIsDialogOpen(false);
        setSelectedTask(null);
    }

    // Show a loading message while task data or dependency data is being retrieved.
    if (isLoading || isLoadingDependencies) {
        return <p>Loading timeline tasks...</p>;
    }

    // Avoid rendering an incomplete Timeline when required data cannot be loaded.
    if (error || dependencyError) {
        return <p>Unable to load timeline data.</p>;
    }

    return (
        <div className="timeline-view" data-schedule-conflict-count={scheduleConflicts.length}>
            {/* Provide navigation controls outside the Gantt chart.
                The chart does not include its own toolbar, so the application
                is responsible for rendering and connecting these controls. */}
            <div className="timeline-controls">
                <DependencyArrow />
                <div className="timeline-toolbar">
                    <button type="button" onClick={handleScrollToToday}>
                        Today
                    </button>
                    <button type="button" onClick={handleZoomToFit}>
                        Fit
                    </button>
                    <label>
                        Timeline Scale
                        <select
                            id="timeline-scale"
                            name="timeline-scale"
                            aria-label="Timeline scale"
                            value={scale}
                            onChange={(event) => {
                                // Match the selected value against the supported scale options.
                                // This ensures only a valid GanttScaleKey is passed to the chart.
                                const selectedScale = TIMELINE_SCALES.find(
                                    (timelineScale) => timelineScale === event.target.value,
                                );

                                if (selectedScale) {
                                    handleScaleChange(selectedScale);
                                }
                            }}
                        >
                            {TIMELINE_SCALES.map((timelineScale) => (
                                // Use the scale value as the React key to identify each option.
                                <option key={timelineScale} value={timelineScale}>
                                    {timelineScale.charAt(0).toUpperCase() + timelineScale.slice(1)}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>
            </div>
            <div className="timeline-chart-container" ref={chartContainerRef}>
                {/* Inject the generated task-specific CSS rules into the chart container. */}
                <style>{timelineTaskStyles}</style>
                <ReactGanttChart
                    key={chartVersion}
                    ref={ganttRef}
                    className="timeline-gantt"
                    tasks={ganttTasks}
                    showTaskList
                    height={500}
                    rowHeight={43}
                    barHeight={28}
                    defaultScale={scale}
                    // Keep the scale selector synchronized whenever the chart's scale changes.
                    onScaleChange={persistScale}
                    // Allow the timeline range to expand as users navigate towards either end.
                    infiniteScroll
                    // Allow users to zoom through the available scales using Ctrl/Cmd + mouse wheel.
                    zoomOnWheel
                    // Keep dependency relationships read-only in the Timeline.
                    // Users manage dependencies through TaskDialog, where the existing
                    // API validates self-dependencies, duplicates and circular relationships.
                    allowLinkCreate={false}
                    allowLinkDelete={false}
                    // Save date changes through the shared validation and database update workflow.
                    onTasksChange={handleTasksChange}
                    // Open the existing task editor when a task is selected.
                    onTaskClick={handleTaskClick}
                />
            </div>

            {/* Render the task editor only when a task has been selected and the dialog is open. */}
            {isDialogOpen && (
                <TaskDialog
                    task={selectedTask}
                    initialProjectId={selectedTask?.project_id ?? null}
                    onClose={handleCloseTaskDialog}
                />
            )}

            {/* Display scheduling conflicts and workload overlaps detected in the Timeline. */}
            <ConflictWarning
                scheduleConflicts={scheduleConflicts}
                workloadOverlaps={workloadOverlaps}
                onMoveStart={handleMoveTaskStart}
            />
        </div>
    );
}
