import { useEffect, useMemo, useRef, useState } from 'react';
import { ReactGanttChart, type GanttHandle, type GanttScaleKey, 
    type Task as GanttTask, type TaskTransformed
} from '@jaeungkim/gantt-chart';
import '@jaeungkim/gantt-chart/style.css';
import { getTaskDependencies } from '../../api/taskDependencyApi';
import type { Task, TaskDependency } from '../../types/task';
import { useAppState } from '../../state/StateContext';
import { mapTasksToGanttTasks } from './timelineMapper';
import { getTimelineScheduleConflicts } from './timelineConflictChecker';
import { dateInputToUtcTimestamp, parseUtcDateTime } from '../../utils/dateUtils';
import { getTaskScheduleConflicts, getDependentTaskScheduleConflicts, 
    shiftTaskScheduleToStart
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

export default function TimelineView() {
    // Retrieve tasks, registered user profiles and loading/error states from shared application state.
    const { tasks, users, isLoading, error } = useAppState();

    // Reuse the existing task update workflow to persist Timeline changes.
    const { editTask } = useTasks();

    // Display feedback when a task is successfully or unsuccessfully rescheduled.
    const { showToast } = useToast();

    // Create a reference to the Gantt chart's imperative API.
    // This allows the parent component to control navigation and scale changes
    // without directly modifying the chart's internal state.
    const ganttRef = useRef<GanttHandle>(null);

    // Store the currently selected timeline scale.
    // The initial scale is monthly to provide a useful overview of task schedules.
    const [scale, setScale] = useState<GanttScaleKey>('month');

    // Store dependency relationships retrieved from Supabase.
    const [dependencies, setDependencies] = useState<TaskDependency[]>([]);

    // Track dependency loading and errors separately from task loading.
    const [isLoadingDependencies, setIsLoadingDependencies] = useState(true);
    const [dependencyError, setDependencyError] = useState<string | null>(null);

    // Track chart remounts so rejected or failed changes can be restored
    // from the latest task dates stored in shared application state.
    const [chartVersion, setChartVersion] = useState(0);

    // Track the task selected for editing and whether its dialog is open.
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);
    const [isDialogOpen, setIsDialogOpen] = useState(false);

    // Prevent multiple overlapping database updates for the same task.
    const savingTaskIds = useRef<Set<string>>(new Set());

    // Retrieve task dependencies when the Timeline component loads.
    useEffect(() => {
        let isActive = true;

        async function loadDependencies() {
            try {
                const allDependencies = await getTaskDependencies();

                if (isActive) {
                    setDependencies(allDependencies);
                }
            } catch (error) {
                console.error('Unable to load timeline dependencies:', error);

                if (isActive) {
                    setDependencyError('Unable to load task dependencies.');
                }
            } finally {
                if (isActive) {
                    setIsLoadingDependencies(false);
                }
            }
        }

        loadDependencies();

        return () => {
            isActive = false;
        };
    }, []);

    // Exclude archived tasks from the active Timeline.
    const activeTasks = useMemo(
        () => tasks.filter((task) => task.archived_at === null && task.deleted_at === null),
        [tasks]
    );

    // Convert application tasks and dependencies into the Gantt chart format.
    const ganttTasks: GanttTask[] = useMemo(
        () => mapTasksToGanttTasks(activeTasks, dependencies),
        [activeTasks, dependencies]
    );

    // Get the IDs of tasks that are actually displayed on the Gantt chart.
    // This ensures that conflict checking uses the same tasks as the visualization.
    const visibleTaskIds = useMemo(
        () => new Set(ganttTasks.map((task) => task.id)),
        [ganttTasks]
    );

    // Keep only active tasks that have valid dates and are visible on the chart.
    // The mapper already filters out tasks with missing or invalid date ranges.
    const visibleTasks = useMemo(
        () => activeTasks.filter((task) => visibleTaskIds.has(task.id)),
        [activeTasks, visibleTaskIds]
    );

    // Identify overlapping task schedules for each assignee.
    // Only visible tasks are considered so the workload summary represents
    // the tasks currently included in the Timeline visualization.
    const workloadOverlaps = useMemo(
        () => getTimelineWorkloadOverlaps(visibleTasks, users),
        [visibleTasks, users]
    );

    // A dependency can only be checked when both related tasks are visible.
    // This prevents conflicts from being reported for tasks that are not on the chart.
    const visibleDependencies = useMemo(
        () =>
            dependencies.filter(
                (dependency) =>
                    visibleTaskIds.has(dependency.task_id) &&
                    visibleTaskIds.has(dependency.depends_on_task_id)
            ),
        [dependencies, visibleTaskIds]
    );

    // Check the visible tasks for scheduling conflicts using the existing
    // dependency scheduling rules.
    const scheduleConflicts = useMemo(
        () => getTimelineScheduleConflicts(visibleTasks, visibleDependencies),
        [visibleTasks, visibleDependencies]
    );

    // Move a task's start date to the latest prerequisite completion date.
    // Preserve its original duration and prevent conflicts with dependent tasks.
    async function handleMoveTaskStart(conflict: TimelineScheduleConflict) {
        const task = activeTasks.find((item) => item.id === conflict.task.id);

        if (!task?.start_date) return;

        // Prevent multiple simultaneous updates to the same task.
        if (savingTaskIds.current.has(task.id)) return;

        // Find the latest prerequisite completion date for this task.
        // This ensures that moving the task resolves all its current prerequisite conflicts.
        const taskConflicts = scheduleConflicts.filter((item) => item.task.id === task.id);

        const latestPrerequisiteDueDate = taskConflicts.reduce<string | null>(
            (latestDate, item) => {
                const currentDate = item.dependencyTask.due_date;

                if (!currentDate) return latestDate;
                if (!latestDate) return currentDate;

                const currentTimestamp = parseUtcDateTime(currentDate);
                const latestTimestamp = parseUtcDateTime(latestDate);

                return currentTimestamp && latestTimestamp &&
                    currentTimestamp.getTime() > latestTimestamp.getTime()
                    ? currentDate
                    : latestDate;
            },
            null
        );

        if (!latestPrerequisiteDueDate) return;

        // Start on the calendar day after the latest prerequisite finishes.
        const latestDueDate = parseUtcDateTime(latestPrerequisiteDueDate);

        if (!latestDueDate) return;

        const nextStartDate = new Date(
            Date.UTC(
                latestDueDate.getUTCFullYear(),
                latestDueDate.getUTCMonth(),
                latestDueDate.getUTCDate() + 1
            )
        );

        const newStartDate = dateInputToUtcTimestamp(
            nextStartDate.toISOString().slice(0, 10)
        );

        if (!newStartDate) return;

        // Shift the task while preserving its original scheduled duration.
        const shiftedSchedule = shiftTaskScheduleToStart(
            task.start_date,
            task.due_date,
            newStartDate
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
                dependencies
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
        const changedTask = updatedTasks.find((updatedTask) => {
            const originalTask = ganttTasks.find((task) => task.id === updatedTask.id);

            return (
                originalTask &&
                (originalTask.startDate !== updatedTask.startDate ||
                    originalTask.endDate !== updatedTask.endDate)
            )
        });

        // Do nothing when the callback contains no actual date changes.
        if (!changedTask) return;

        const taskId = changedTask.id;

        // Avoid saving the same task more than once simultaneously.
        if (savingTaskIds.current.has(taskId)) return;

        const currentTask = activeTasks.find((task) => task.id === taskId);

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
            dependencies
        );

        // Check whether the proposed due date creates conflicts for dependent tasks.
        const dependentConflicts = getDependentTaskScheduleConflicts(
            taskId,
            dueTimestamp,
            activeTasks,
            dependencies
        );

        if (prerequisiteConflicts.length > 0 || dependentConflicts.length > 0) {
            showToast(
                'This schedule conflicts with task dependencies. The changes were not saved.',
                'error'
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
                    due_date: dueTimestamp
                },
                {
                    refresh: false,
                    showToast: false
                }
            );

            if (success) {
                showToast('Task schedule updated successfully.', 'success');
            } else {
                showToast('Unable to update the task schedule.', 'error');
                setChartVersion((previous) => previous + 1);
            }
        } catch (error) {
            console.error('Unable to reschedule task:', error);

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
        const selectedTask = activeTasks.find((currentTask) => currentTask.id === task.id);

        // Do not open the dialog if the task no longer exists in the application state.
        if (!selectedTask) return;

        // Store the selected task and open the existing task editor.
        setSelectedTask(selectedTask);
        setIsDialogOpen(true);
    }

    // Close the dialog and clear the selected task.
    function handleCloseTaskDialog() {
        setIsDialogOpen(false);
        setSelectedTask(null);
    }

    if (isLoading || isLoadingDependencies) {
        return <p>Loading timeline tasks...</p>
    }

    if (error || dependencyError) {
        return <p>Unable to load timeline data.</p>
    }

    return (
        <div className="timeline-view" data-schedule-conflict-count={scheduleConflicts.length}>
            {/* Provide navigation controls outside the Gantt chart.
                The chart does not include its own toolbar, so the application
                is responsible for rendering and connecting these controls. */}
            <div className="timeline-controls">
                <DependencyArrow />
                <div className="timeline-toolbar">
                    <button type="button" onClick={handleScrollToToday}>Today</button>
                    <button type="button" onClick={handleZoomToFit}>Fit</button>
                    <label>
                        Timeline Scale
                        <select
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
            <div className="timeline-chart-container">
                <ReactGanttChart
                    key={chartVersion}
                    ref={ganttRef}
                    tasks={ganttTasks}
                    showTaskList
                    height={500}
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
    )
}