import { useMemo, useRef, useState, useEffect } from 'react';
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
import { dateInputToUtcTimestamp, parseUtcDateTime } from '../../utils/dateUtils';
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

// Convert a Gantt date into its UTC calendar date for database storage.
// Using the UTC date portion prevents the browser's local timezone
// from shifting the selected date forward or backward.
function getUtcDateInput(value: string): string | null {
    const date = parseUtcDateTime(value);

    if (!date) {
        return null;
    }

    return date.toISOString().slice(0, 10);
}

// Accept only 6-digit hex colours before using them in generated CSS.
function isValidHexColor(value: string | null | undefined): value is string {
    return typeof value === 'string' && /^#[0-9A-Fa-f]{6}$/.test(value);
}

// Choose dark or white text depending on how light the project colour is.
function getReadableTextColor(hex: string): string {
    const red = parseInt(hex.slice(1, 3), 16);
    const green = parseInt(hex.slice(3, 5), 16);
    const blue = parseInt(hex.slice(5, 7), 16);
    const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
    return luminance > 0.55 ? '#17181d' : '#ffffff';
}

// Build a CSS-safe class name that identifies one task's bar and list row.
function getTaskClassName(taskId: string): string {
    return `timeline-task-${taskId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

// Escape user-provided text before placing it inside a CSS string.
function escapeCssString(value: string): string {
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
// due_date uses 23:59 UTC, so a task due today is not overdue until that time passes.
function getDeadlineClassName(task: Task, now: number): string | undefined {
    if (!task.due_date || isTaskComplete(task)) return undefined;

    const dueDate = parseUtcDateTime(task.due_date);

    if (!dueDate) return undefined;

    const dueTime = dueDate.getTime();

    if (dueTime < now) return 'timeline-task-overdue';

    if (dueTime <= now + DUE_SOON_DAYS * 24 * 60 * 60 * 1000) {
        return 'timeline-task-due-soon';
    }

    return undefined;
}

export default function TimelineView() {
    // Retrieve tasks, registered user profiles, dependencies, loading/error states from
    // shared application state.
    const { tasks } = useTaskState();
    const { users } = usePeopleState();
    const { projects } = useProjectState();
    const { isLoading, error } = useAppStatus();
    const { dependencies, isLoadingDependencies, dependencyError } = useDependencyState();

    // Reuse the existing task update workflow to persist Timeline changes.
    const { editTask } = useTasks();

    // Display feedback when a task is successfully or unsuccessfully rescheduled.
    const { showToast } = useToast();

    // Create a reference to the Gantt chart's imperative API.
    // This allows the parent component to control navigation and scale changes
    // without directly modifying the chart's internal state.
    const ganttRef = useRef<GanttHandle>(null);

    // Reference to the chart wrapper, used to detect tooltips cut off at the bottom.
    const chartContainerRef = useRef<HTMLDivElement>(null);

    // Store the currently selected timeline scale.
    // The initial scale is monthly to provide a useful overview of task schedules.
    const [scale, setScale] = useState<GanttScaleKey>('month');

    // Track chart remounts so rejected or failed changes can be restored
    // from the latest task dates stored in shared application state.
    const [chartVersion, setChartVersion] = useState(0);

    // Track the task selected for editing and whether its dialog is open.
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);
    const [isDialogOpen, setIsDialogOpen] = useState(false);

    // Current time used for overdue / due-soon checks.
    // Stored in state because Date.now() is impure and can't be called during render.
    const [now, setNow] = useState(() => Date.now());

    // Refresh hourly so deadline outlines update without a page reload.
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

                tooltip.style.translate = `0 ${targetTop - tooltipRect.top}px`;
                tooltip.classList.add('timeline-tooltip-above');
            }
        }

        function handleMouseOver(event: MouseEvent) {
            const bar = (event.target as HTMLElement).closest<HTMLElement>('.gantt-task-bar');
            if (bar) hoveredBar = bar;
        }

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
        container.addEventListener('mouseover', handleMouseOver);

        return () => {
            observer.disconnect();
            container.removeEventListener('mouseover', handleMouseOver);
        };
    }, []);

    // Prevent multiple overlapping database updates for the same task.
    const savingTaskIds = useRef<Set<string>>(new Set());

    // Exclude archived tasks from the active Timeline.
    const activeTasks = useMemo(
        () => tasks.filter((task) => task.archived_at === null && task.deleted_at === null),
        [tasks],
    );

    // Look up active tasks by ID without repeatedly searching the task array.
    const activeTasksById = useMemo(
        () => new Map(activeTasks.map((task) => [task.id, task])),
        [activeTasks],
    );

    // Keep only active tasks with valid start and due dates.
    const visibleTasks = useMemo(() => getDatedTimelineTasks(activeTasks), [activeTasks]);

    // Create a lookup Set for tasks displayed in the Timeline.
    const visibleTaskIds = useMemo(
        () => new Set(visibleTasks.map((task) => task.id)),
        [visibleTasks],
    );

    // Only include dependencies where both tasks are visible.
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
    const scheduleConflicts = useMemo(
        () => getTimelineScheduleConflicts(visibleTasks, visibleDependencies),
        [visibleTasks, visibleDependencies],
    );

    // Reuse the conflict results when assigning Gantt bar styling.
    const conflictTaskIds = useMemo(
        () => new Set(scheduleConflicts.map((conflict) => conflict.task.id)),
        [scheduleConflicts],
    );

    // Create a lookup map to find user details quickly using their IDs.
    const usersById = useMemo(() => new Map(users.map((user) => [user.id, user])), [users]);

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
        return mapTasksToGanttTasks(visibleTasks, visibleDependencies, conflictTaskIds).map(
            (ganttTask) => {
                const task = activeTasksById.get(ganttTask.id);

                if (!task) return ganttTask;

                const projectColor = task.project_id
                    ? projectsById.get(task.project_id)?.color
                    : null;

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
                        `.gantt-grid-row.${taskClass} .gantt-grid-cell:first-child::after { content: " (${escapeCssString(assigneeName)})"; }`,
                    ];

                    if (isValidHexColor(projectColor)) {
                        // Project-coloured bullet in the task list.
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
        const latestDueDate = parseUtcDateTime(latestPrerequisiteDueDate);

        if (!latestDueDate) return;

        const nextStartDate = new Date(
            Date.UTC(
                latestDueDate.getUTCFullYear(),
                latestDueDate.getUTCMonth(),
                latestDueDate.getUTCDate() + 1,
            ),
        );

        const newStartDate = dateInputToUtcTimestamp(nextStartDate.toISOString().slice(0, 10));

        if (!newStartDate) return;

        // Shift the task while preserving its original scheduled duration.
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

        savingTaskIds.current.add(task.id);

        try {
            // Save the updated schedule using the existing task update workflow.
            await editTask(task.id, shiftedSchedule);
        } finally {
            savingTaskIds.current.delete(task.id);
        }
    }

    // Save task date changes made through the Gantt chart.
    // The chart provides its complete updated task list, so compare it
    // with the existing chart data to identify the task that was changed.
    async function handleTasksChange(updatedTasks: GanttTask[]) {
        // Index the original Gantt tasks so each updated task can be checked in constant time.
        const originalTasksById = new Map(ganttTasks.map((task) => [task.id, task]));

        const changedTask = updatedTasks.find((updatedTask) => {
            const originalTask = originalTasksById.get(updatedTask.id);

            return (
                originalTask &&
                (originalTask.startDate !== updatedTask.startDate ||
                    originalTask.endDate !== updatedTask.endDate)
            );
        });

        // Do nothing when the callback contains no actual date changes.
        if (!changedTask) return;

        const taskId = changedTask.id;

        // Avoid saving the same task more than once simultaneously.
        if (savingTaskIds.current.has(taskId)) return;

        const currentTask = activeTasksById.get(taskId);

        if (!currentTask) {
            setChartVersion((previous) => previous + 1);
            return;
        }

        // Convert the Gantt dates into UTC calendar dates.
        const startDateInput = getUtcDateInput(changedTask.startDate);
        const dueDateInput = getUtcDateInput(changedTask.endDate);

        if (!startDateInput || !dueDateInput) {
            showToast('Invalid task dates. The schedule was not saved.', 'error');
            setChartVersion((previous) => previous + 1);
            return;
        }

        // Maintain the application's existing UTC timestamp convention:
        // task start dates use midnight UTC and due dates use 23:59 UTC.
        const startTimestamp = dateInputToUtcTimestamp(startDateInput);
        const dueTimestamp = dateInputToUtcTimestamp(dueDateInput, true);

        if (!startTimestamp || !dueTimestamp) {
            showToast('Unable to process the selected task dates.', 'error');
            setChartVersion((previous) => previous + 1);
            return;
        }

        // A task must not finish before it starts.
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

        if (prerequisiteConflicts.length > 0 || dependentConflicts.length > 0) {
            showToast(
                'This schedule conflicts with task dependencies. The changes were not saved.',
                'error',
            );
            setChartVersion((previous) => previous + 1);
            return;
        }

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
                    refresh: false,
                    showToast: false,
                },
            );

            if (success) {
                showToast('Task schedule updated successfully.', 'success');
            } else {
                showToast('Unable to update the task schedule.', 'error');
                setChartVersion((previous) => previous + 1);
            }
        } catch (saveError) {
            console.error('Unable to reschedule task:', saveError);

            showToast('An error occurred while updating the task schedule.', 'error');
            setChartVersion((previous) => previous + 1);
        } finally {
            savingTaskIds.current.delete(taskId);
        }
    }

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

    // Change the Timeline scale through the chart's imperative API.
    // The selected scale is updated through onScaleChange so the selector stays
    // synchronized with changes made by the chart itself, including keyboard zoom.
    function handleScaleChange(newScale: GanttScaleKey) {
        ganttRef.current?.setScale(newScale);
    }

    // Open the existing task dialog when a task bar or task-list row is clicked.
    function handleTaskClick(task: TaskTransformed) {
        // Find the original application task using the ID provided by the Gantt chart.
        const clickedTask = activeTasksById.get(task.id);

        // Do not open the dialog if the task no longer exists in the application state.
        if (!clickedTask) return;

        // Store the selected task and open the existing task editor.
        setSelectedTask(clickedTask);
        setIsDialogOpen(true);
    }

    // Close the dialog and clear the selected task.
    function handleCloseTaskDialog() {
        setIsDialogOpen(false);
        setSelectedTask(null);
    }

    if (isLoading || isLoadingDependencies) {
        return <p>Loading timeline tasks...</p>;
    }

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
                            onChange={(event) =>
                                handleScaleChange(event.target.value as GanttScaleKey)
                            }
                        >
                            {TIMELINE_SCALES.map((timelineScale) => (
                                <option key={timelineScale} value={timelineScale}>
                                    {timelineScale.charAt(0).toUpperCase() + timelineScale.slice(1)}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>
            </div>
            <div className="timeline-chart-container" ref={chartContainerRef}>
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
                    onScaleChange={setScale}
                    // Allow the timeline range to expand as users navigate towards either end.
                    infiniteScroll
                    // Allow users to zoom through the available scales using Ctrl/Cmd + mouse wheel.
                    zoomOnWheel
                    // Keep dependency relationships read-only in the Timeline.
                    // Users manage dependencies through TaskDialog, where the existing
                    // API validates self-dependencies, duplicates and circular relationships.
                    allowLinkCreate={false}
                    allowLinkDelete={false}
                    onTasksChange={handleTasksChange}
                    onTaskClick={handleTaskClick}
                />
            </div>
            {isDialogOpen && (
                <TaskDialog
                    task={selectedTask}
                    initialProjectId={selectedTask?.project_id ?? null}
                    onClose={handleCloseTaskDialog}
                />
            )}
            <ConflictWarning
                scheduleConflicts={scheduleConflicts}
                workloadOverlaps={workloadOverlaps}
                onMoveStart={handleMoveTaskStart}
            />
        </div>
    );
}
