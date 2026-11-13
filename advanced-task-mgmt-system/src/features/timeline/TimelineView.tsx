import { useEffect, useMemo, useRef, useState } from 'react';
import { ReactGanttChart, type GanttHandle, type GanttScaleKey, 
    type Task as GanttTask
} from '@jaeungkim/gantt-chart';
import '@jaeungkim/gantt-chart/style.css';
import { getTaskDependencies } from '../../api/taskDependencyApi';
import type { TaskDependency } from '../../types/task';
import { useAppState } from '../../state/StateContext';
import { mapTasksToGanttTasks } from './timelineMapper';
import { getTimelineScheduleConflicts } from './timelineConflictChecker';
import { formatDateOnly } from '../../utils/dateUtils';

// Define the timeline scales supported by the Gantt chart.
// GanttScaleKey ensures that only valid scale values can be selected.
const TIMELINE_SCALES: GanttScaleKey[] = ['day', 'week', 'month', 'quarter', 'year'];

export default function TimelineView() {
    // Retrieve tasks and loading/error states from shared application state.
    const { tasks, isLoading, error } = useAppState();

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
    const activeTasks = useMemo(() => tasks.filter((task) => task.archived_at === null), [tasks]);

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
            <div className="timeline-toolbar">
                {/* Return the horizontal timeline position to the current date. */}
                <button type="button" onClick={handleScrollToToday}>Today</button>
                {/* Automatically adjust the scale and position to display all tasks. */}
                <button type="button" onClick={handleZoomToFit}>Fit</button>
                {/* Allow users to select the amount of time represented by each timeline section.
                    The selected value is controlled by the chart's current scale. */}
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
            <ReactGanttChart
                ref={ganttRef}
                tasks={ganttTasks}
                showTaskList
                height={500}
                defaultScale="month"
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
            />
            {/* Display scheduling warnings only when dependency conflicts are detected. */}
            {scheduleConflicts.length > 0 ? (
                <section
                    className="timeline-conflict-warnings"
                    aria-labelledby="timeline-conflict-heading"
                    role="status"
                    aria-live="polite"
                >
                    {/* Show the total number of conflicts so users know how many dependency relationships
                        need their attention. */}
                    <h3 id="timeline-conflict-heading">
                        Scheduling Conflicts ({scheduleConflicts.length})
                    </h3>
                    <ul>
                        {scheduleConflicts.map((conflict) => (
                            <li key={`${conflict.task.id}-${conflict.dependencyTask.id}`}>
                                {/* Identify the task that starts too early and
                                    the prerequisite task that causes the conflict. */}
                                <strong>{conflict.task.title}</strong> starts{' '}
                                {formatDateOnly(conflict.task.start_date)} before{' '}
                                <strong>{conflict.dependencyTask.title}</strong> is due on{' '}
                                {formatDateOnly(conflict.dependencyTask.due_date)}.
                            </li>
                        ))}
                    </ul>
                </section>
            ) : (
                <p>No conflicts. Every task starts after its prerequisite.</p>
            )}
        </div>
    )
}