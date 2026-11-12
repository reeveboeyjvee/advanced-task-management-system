import { useState } from 'react';
import { useAppState } from '../state/StateContext';
import { getOverdueTasks, getUpcomingTasks } from '../logic/taskFilters';
import { useSearchParams } from 'react-router';
import { formatDateOnly } from '../utils/dateUtils'; // Format dates
import { BarChart, Bar, PieChart, Pie, Sector, XAxis, YAxis, Tooltip, ResponsiveContainer, 
    LabelList
} from 'recharts';
import type { PieSectorShapeProps } from 'recharts';
import '../styles/Dashboard.css';

export default function DashboardPage() {
    // Store the selected status chart type.
    // useState allows React to remember the user's chart selection.
    // When the state changes, React automatically renders the component again.
    const [statusChartType, setStatusChartType] = useState<'bar' | 'donut'>('bar');

    // Store the selected priority chart type separately.
    // This allows users to choose a different chart type for each category.
    const [priorityChartType, setPriorityChartType] = useState<'bar' | 'donut'>('donut');

    // Assign a colour to each task status.
    // A Record<string, string> means each status name is used as a key,
    // and its corresponding colour is stored as a string value.
    // Keeping these colours in one object ensures consistent chart and legend colours.
    const STATUS_COLORS: Record<string, string> = {
        Backlog: '#9CA3AF',
        'To Do': '#3B82F6',
        'In Progress': '#8B5CF6',
        'In Review': '#F59E0B',
        Done: '#22C55E'
    }

    // Assign a colour to each task priority.
    // These colours are reused by the priority chart and its legend.
    const PRIORITY_COLORS: Record<string, string> = {
        Low: '#22C55E',
        Medium: '#EAB308',
        High: '#F97316',
        Urgent: '#EF4444'
    }

    // Read and identify the selected project from the URL.
    // useSearchParams reads query parameters from the current page URL.
    // For example, ?projectId=123 identifies a selected project.
    const [searchParams] = useSearchParams();
    const projectId = searchParams.get('projectId');

    // Access the shared task and project data.
    // The context allows different pages to use the same application data.
    const { tasks, projects, isLoading, error, refreshData } = useAppState();

    // Exclude archived and deleted tasks from the dashboard.
    // These tasks should not be included in the active workload statistics.
    const activeTasks = tasks.filter((task) => task.archived_at === null && task.deleted_at === null);

    // Filter main tasks only, excluding subtasks.
    // This prevents subtasks from being counted again as separate main tasks.
    const mainTasks = activeTasks.filter((task) => task.parent_task_id === null);

    // Apply the selected project filter.
    // If a project is selected, only show tasks belonging to that project.
    // Otherwise, display tasks from all projects.
    const displayedTasks = projectId
        ? mainTasks.filter((task) => task.project_id === projectId)
        : mainTasks;

    // Calculate the total number of displayed tasks.
    // The length property returns the number of items in the filtered array.
    const totalTasks = displayedTasks.length;

    // Count tasks that have been completed.
    // filter() creates a new array containing tasks with the Done status.
    const completedTasks = displayedTasks.filter((task) => task.status === 'Done').length;

    // Calculate the task completion percentage.
    // The conditional operator prevents division by zero when there are no tasks.
    // Math.round() rounds the result to the nearest whole percentage.
    const completionPercentage = totalTasks === 0
        ? 0
        : Math.round((completedTasks / totalTasks) * 100);

    // Calculate completion progress for each active project.
    // map() creates a new array containing the original project information
    // together with its calculated task statistics.
    const projectProgress = projects.map((project) => {

        // Retrieve active main tasks belonging to this project.
        const projectTasks = mainTasks.filter((task) => task.project_id === project.id);

        // Count completed tasks in this project.
        const completedProjectTasks = projectTasks.filter((task) => task.status === 'Done').length;

        // Calculate the project's completion percentage.
        // A project without tasks receives 0% progress to avoid division by zero.
        const progress = projectTasks.length === 0
            ? 0
            : Math.round((completedProjectTasks / projectTasks.length) * 100);

        return {
            ...project,
            totalTasks: projectTasks.length,
            completedTasks: completedProjectTasks,
            progress
        }
    });

    // Count tasks in each status.
    // Each property represents one status and stores the number of matching tasks.
    // These values are used by both the status bar chart and donut chart.
    const statusCounts = {
        Backlog: displayedTasks.filter((task) => task.status === 'Backlog').length,
        'To Do': displayedTasks.filter((task) => task.status === 'To Do').length,
        'In Progress': displayedTasks.filter((task) => task.status === 'In Progress').length,
        'In Review': displayedTasks.filter((task) => task.status === 'In Review').length,
        Done: displayedTasks.filter((task) => task.status === 'Done').length
    }

    // Count tasks in each priority.
    // The same calculated values are reused by the priority charts and legend.
    const priorityCounts = {
        Low: displayedTasks.filter((task) => task.priority === 'Low').length,
        Medium: displayedTasks.filter((task) => task.priority === 'Medium').length,
        High: displayedTasks.filter((task) => task.priority === 'High').length,
        Urgent: displayedTasks.filter((task) => task.priority === 'Urgent').length
    }

    // Calculate deadlines using the filtered tasks.
    // This ensures overdue and upcoming tasks follow the selected project filter.
    const overdueTasks = getOverdueTasks(displayedTasks);
    const upcomingTasks = getUpcomingTasks(displayedTasks);

    // Display a loading message while application data is being fetched.
    // Returning early prevents the dashboard from displaying incomplete data.
    if (isLoading) {
        return (
            <div className="dashboard-page">
                <h1 className="dashboard-page-title">Dashboard</h1>
                <p>Loading dashboard data...</p>
            </div>
        )
    }

    // Display an error message if application data fails to load.
    // The refreshData function allows the user to try loading the data again.
    if (error) {
        return (
            <div className="dashboard-page">
                <h1 className="dashboard-page-title">Dashboard</h1>
                <p role="alert">{error}</p>
                <button type="button" onClick={refreshData}>Try Again</button>
            </div>
        )
    }

    // Check whether the selected project still exists.
    // some() returns true when at least one project matches the selected ID.
    const projectExists = projects.some((project) => project.id === projectId);

    // Display a message if the selected project is unavailable.
    if (projectId && !projectExists) {
        return (
            <div className="dashboard-page">
                <h1 className="dashboard-page-title">Dashboard</h1>
                <p role="status">This project is unavailable or no longer exists.</p>
            </div>
        )
    }

    return (
        <div className="dashboard-page">
            <h1 className="dashboard-page-title">Dashboard</h1>
            <p>Your workload at a glance.</p>

            {/* Main dashboard statistics */}
            <section className="dashboard-stats">
                <div className="dashboard-stat-card">
                    <h2>{totalTasks}</h2>
                    <p>Total Active Tasks</p>
                </div>
                <div className="dashboard-stat-card">
                    <h2>{completionPercentage}%</h2>
                    <p>Completion Rate</p>
                    <span>Completed {completedTasks} out of {totalTasks} tasks</span>
                </div>
                <div className="dashboard-stat-card">
                    <h2>{overdueTasks.length}</h2>
                    <p>Overdue tasks</p>
                </div>
                <div className="dashboard-stat-card">
                    <h2>{upcomingTasks.length}</h2>
                    <p>Upcoming tasks (Due in the next 7 days)</p>
                </div>
            </section>

            {/* Display both task distribution cards side by side. */}
            <div className="dashboard-chart-grid">
                {/* Task distribution by status */}
                <section className="dashboard-status-card">
                    <h2>Task distribution by status</h2>
                    {/* Allow the user to switch between bar and donut charts. */}
                    <div className="dashboard-chart-options">
                        <button
                            type="button"
                            onClick={() => setStatusChartType('bar')}
                            aria-pressed={statusChartType === 'bar'}
                        >
                            Bar
                        </button>
                        <button
                            type="button"
                            onClick={() => setStatusChartType('donut')}
                            aria-pressed={statusChartType === 'donut'}
                        >
                            Donut
                        </button>
                    </div>
                    {displayedTasks.length === 0 ? (
                        <p className="dashboard-card-empty">No task data available.</p>
                    ) : (
                        statusChartType === 'bar' ? (
                            // Bar chart displays the number of tasks in each status.
                            // LabelList places the numerical count above every bar.
                            <ResponsiveContainer width="100%" height={300}>
                                <BarChart
                                    data={Object.entries(statusCounts).map(([status, count]) => ({
                                        status,
                                        count
                                    }))}
                                    margin={{
                                        top: 20,
                                        right: 10,
                                        left: 5,
                                        bottom: 5
                                    }}
                                >
                                    <XAxis 
                                        dataKey="status" 
                                        interval={0}
                                        angle={0}
                                        textAnchor="middle"
                                        height={45}
                                        tickMargin={8}
                                        tick={{ fontSize: 14 }}
                                    />
                                    <YAxis allowDecimals={false} />
                                    <Tooltip />

                                    <Bar
                                        dataKey="count"
                                        shape={(props) => {
                                            // Retrieve the status name from the current chart data item.
                                            // The status name determines which colour the bar receives.
                                            const status = String(props.payload.status);

                                            return (
                                                <rect
                                                    x={props.x}
                                                    y={props.y}
                                                    width={props.width}
                                                    height={props.height}
                                                    fill={STATUS_COLORS[status]}
                                                    rx={4}
                                                />
                                            )
                                        }}
                                    >
                                        {/* Display the task count above each bar. */}
                                        <LabelList dataKey="count" position="top" />
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        ) : (
                            // Donut chart displays the proportion of tasks in each status.
                            // The innerRadius creates the hole in the middle of the donut.
                            // The total task count is displayed in the centre of the chart.
                            <div className="dashboard-donut-layout">
                                <div className="dashboard-donut-chart">
                                    <ResponsiveContainer width="100%" height={300}>
                                        <PieChart>
                                            <Pie
                                                data={Object.entries(statusCounts).map(([status, count]) => ({
                                                    status,
                                                    count
                                                }))}
                                                dataKey="count"
                                                nameKey="status"
                                                cx="50%"
                                                cy="50%"
                                                innerRadius="43%"
                                                outerRadius="67%"
                                                stroke="none"
                                                paddingAngle={2}
                                                shape={(props: PieSectorShapeProps) => (
                                                    <Sector
                                                        {...props}
                                                        fill={STATUS_COLORS[String(props.payload.status)]}
                                                    />
                                                )}
                                            />
                                            {/* SVG text positions the total in the centre of the donut. */}
                                            <text
                                                x="50%"
                                                y="50%"
                                                textAnchor="middle"
                                                dominantBaseline="middle"
                                                className="dashboard-donut-total"
                                            >
                                                {totalTasks}
                                            </text>
                                            <Tooltip />
                                        </PieChart>
                                    </ResponsiveContainer>
                                </div>
                                {/* Display the status names, matching colours and task counts. */}
                                <div className="dashboard-donut-legend">
                                    {Object.entries(statusCounts).map(([status, count]) => (
                                        <div className="dashboard-donut-legend-item" key={status}>
                                            <span
                                                className="dashboard-donut-legend-color"
                                                style={{ backgroundColor: STATUS_COLORS[status] }}
                                            />
                                            <span>{status} ({count})</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )
                    )}
                </section>

                {/* Task distribution by priority */}
                <section className="dashboard-priority-card">
                    <h2>Task distribution by priority</h2>
                    {/* Allow the user to switch between bar and donut charts. */}
                    <div className="dashboard-chart-options">
                        <button
                            type="button"
                            onClick={() => setPriorityChartType('bar')}
                            aria-pressed={priorityChartType === 'bar'}
                        >
                            Bar
                        </button>
                        <button
                            type="button"
                            onClick={() => setPriorityChartType('donut')}
                            aria-pressed={priorityChartType === 'donut'}
                        >
                            Donut
                        </button>
                    </div>
                    {displayedTasks.length === 0 ? (
                        <p className="dashboard-card-empty">No task data available.</p>
                    ) : (
                        priorityChartType === 'bar' ? (
                            // Bar chart displays the number of tasks in each priority.
                            // Each bar uses the colour assigned to its priority level.
                            <ResponsiveContainer width="100%" height={300}>
                                <BarChart
                                    data={Object.entries(priorityCounts).map(([priority, count]) => ({
                                        priority,
                                        count
                                    }))}
                                    margin={{
                                        top: 20,
                                        right: 10,
                                        left: 5,
                                        bottom: 5
                                    }}
                                >
                                    <XAxis
                                        dataKey="priority"
                                        interval={0}
                                        angle={0}
                                        textAnchor="middle"
                                        height={45}
                                        tickMargin={8}
                                        tick={{ fontSize: 14 }}
                                    />
                                    <YAxis allowDecimals={false} />
                                    <Tooltip />
                                    <Bar
                                        dataKey="count"
                                        shape={(props) => {
                                            // Retrieve the priority name from the current chart data item.
                                            const priority = String(props.payload.priority);

                                            return (
                                                <rect
                                                    x={props.x}
                                                    y={props.y}
                                                    width={props.width}
                                                    height={props.height}
                                                    fill={PRIORITY_COLORS[priority]}
                                                    rx={4}
                                                />
                                            )
                                        }}
                                    >
                                        {/* Display the task count above each bar. */}
                                        <LabelList dataKey="count" position="top" />
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        ) : (
                            // Donut chart displays the proportion of tasks in each priority.
                            // The total task count is displayed in the centre.
                            <div className="dashboard-donut-layout">
                                <div className="dashboard-donut-chart">
                                    <ResponsiveContainer width="100%" height={300}>
                                        <PieChart>
                                            <Pie
                                                data={Object.entries(priorityCounts).map(([priority, count]) => ({
                                                    priority,
                                                    count
                                                }))}
                                                dataKey="count"
                                                nameKey="priority"
                                                cx="50%"
                                                cy="50%"
                                                innerRadius="43%"
                                                outerRadius="67%"
                                                stroke="none"
                                                paddingAngle={2}
                                                shape={(props: PieSectorShapeProps) => (
                                                    <Sector
                                                        {...props}
                                                        fill={PRIORITY_COLORS[String(props.payload.priority)]}
                                                    />
                                                )}
                                            />
                                            {/* Display the total number of tasks in the donut centre. */}
                                            <text
                                                x="50%"
                                                y="50%"
                                                textAnchor="middle"
                                                dominantBaseline="middle"
                                                className="dashboard-donut-total"
                                            >
                                                {totalTasks}
                                            </text>
                                            <Tooltip />
                                        </PieChart>
                                    </ResponsiveContainer>
                                </div>
                                {/* Display the priority names, matching colours and task counts. */}
                                <div className="dashboard-donut-legend">
                                    {Object.entries(priorityCounts).map(([priority, count]) => (
                                        <div className="dashboard-donut-legend-item" key={priority}>
                                            <span
                                                className="dashboard-donut-legend-color"
                                                style={{ backgroundColor: PRIORITY_COLORS[priority] }}
                                            />
                                            <span>{priority} ({count})</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )
                    )}
                </section>
            </div>

            {/* Display overdue and upcoming task deadlines. */}
            <div className="dashboard-deadline-grid">
                <section className="overdue-card">
                    <div className="overdue-title">
                        <h2>Overdue</h2>
                    </div>
                    {overdueTasks.length === 0 ? (
                        <p className="dashboard-card-empty">Nothing overdue. Woohoo!</p>
                    ) : (
                        <div className="overdue-list">
                            {overdueTasks.map((task) => (
                                <div className="overdue-item" key={task.id}>
                                    <span className="overdue-task-title">{task.title}</span>
                                    <span className="overdue-date">
                                        {formatDateOnly(task.due_date)}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </section>

                <section className="upcoming-deadlines-card">
                    <div className="upcoming-deadlines-title">
                        <h2>Upcoming deadlines</h2>
                    </div>
                    {upcomingTasks.length === 0 ? (
                        <p className="dashboard-card-empty">No deadlines in the next 7 days.</p>
                    ) : (
                        <div className="upcoming-deadlines-list">
                            {upcomingTasks.map((task) => (
                                <div className="upcoming-deadlines-item" key={task.id}>
                                    <span className="upcoming-deadlines-task-title">
                                        {task.title}
                                    </span>
                                    <span className="upcoming-date">
                                        {formatDateOnly(task.due_date)}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            </div>

            {/* Display the completion progress of each active project. */}
            <section className="dashboard-project-card">
                <h2>Project progress</h2>
                {projectProgress.length === 0 ? (
                    <p className="dashboard-card-empty">No active projects available.</p>
                ) : (
                    <div className="dashboard-project-list">
                        {projectProgress.map((project) => (
                            <div className="dashboard-project-item" key={project.id}>
                                <div className="dashboard-project-info">
                                    <span>{project.name}</span>
                                    <span>{project.progress}%</span>
                                </div>
                                <div className="dashboard-project-progress-track">
                                    <div
                                        className="dashboard-project-progress-fill"
                                        style={{ 
                                            width: `${project.progress}%`,
                                            // Use the project's saved colour. If no colour exists, use blue.
                                            backgroundColor: project.color ?? '#3B82F6'
                                        }}
                                    />
                                </div>
                                <p>
                                    {project.completedTasks} of {project.totalTasks} tasks completed
                                </p>
                            </div>
                        ))}
                    </div>
                )}
            </section>
        </div>
    )
}