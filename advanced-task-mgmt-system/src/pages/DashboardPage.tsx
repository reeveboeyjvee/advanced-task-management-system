import { useState } from 'react';
import { useAppState } from '../state/StateContext';
import { getOverdueTasks, getUpcomingTasks } from '../logic/taskFilters';
import { useSearchParams } from 'react-router';
import { formatDateOnly } from '../utils/dateUtils'; // Format dates
import { BarChart, Bar, PieChart, Pie, Sector, XAxis, YAxis, Tooltip, ResponsiveContainer,  
    CartesianGrid 
} from 'recharts';
import type { PieSectorShapeProps } from 'recharts';
import '../styles/App.css'

export default function DashboardPage() {
    // Store the selected status chart type.
    const [statusChartType, setStatusChartType] = useState<'bar' | 'donut'>('bar');

    // Store the selected priority chart type.
    const [priorityChartType, setPriorityChartType] = useState<'bar' | 'donut'>('donut');

    // Assign a colour to each task status.
    const STATUS_COLORS: Record<string, string> = {
        Backlog: '#9CA3AF',
        'To Do': '#3B82F6',
        'In Progress': '#8B5CF6',
        'In Review': '#F59E0B',
        Done: '#22C55E',
    };

    // Assign a colour to each task priority.
    const PRIORITY_COLORS: Record<string, string> = {
        Low: '#22C55E',
        Medium: '#EAB308',
        High: '#F97316',
        Urgent: '#EF4444',
    };

    // Read and identify the selected project from the URL.
    const [searchParams] = useSearchParams();
    const projectId = searchParams.get('projectId');

    // Access the shared task and project data.
    const { tasks, projects } = useAppState();

    // Exclude archived and deleted tasks from the dashboard.
    const activeTasks = tasks.filter((task) => task.archived_at === null && task.deleted_at === null);

    // Filter main tasks only, excluding subtasks.
    const mainTasks = activeTasks.filter((task) => task.parent_task_id === null);

    // Apply the selected project filter.
    const displayedTasks = projectId ? mainTasks.filter((task) => task.project_id === projectId) : mainTasks;
    
    // Calculate the total number of displayed tasks.
    const totalTasks = displayedTasks.length;

    // Count tasks that have been completed.
    const completedTasks = displayedTasks.filter((task) => task.status === 'Done').length; 

    // Calculate the tasks completion percentage.
    const completionPercentage = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

    // Calculate completion progress for each active project.
    const projectProgress = projects.map((project) => {
        // Retrieve active main tasks belonging to this project.
        const projectTasks = mainTasks.filter((task) => task.project_id === project.id);

        // Count completed tasks in this project.
        const completedProjectTasks = projectTasks.filter((task) => task.status === 'Done').length;

        // Calculate the project's completion percentage.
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
    const statusCounts = {
        Backlog: displayedTasks.filter((task) => task.status === 'Backlog').length,
        'To Do': displayedTasks.filter((task) => task.status === 'To Do').length,
        'In Progress': displayedTasks.filter((task) => task.status === 'In Progress').length,
        'In Review': displayedTasks.filter((task) => task.status === 'In Review').length,
        Done: displayedTasks.filter((task) => task.status === 'Done').length
    };

    // Count tasks in each priority.
    const priorityCounts = {
        Low: displayedTasks.filter((task) => task.priority === 'Low').length,
        Medium: displayedTasks.filter((task) => task.priority === 'Medium').length,
        High: displayedTasks.filter((task) => task.priority === 'High').length,
        Urgent: displayedTasks.filter((task) => task.priority === 'Urgent').length
    };

    // Calculate deadlines using the filtered tasks.
    const overdueTasks = getOverdueTasks(displayedTasks); // Retrieve overdue tasks.
    const upcomingTasks = getUpcomingTasks(displayedTasks); // Retrieve upcoming tasks.

    return (
        <div className="dashboard-page">
            <h1 className="dashboard-page-title">Dashboard</h1>
            <p>Your workload at a glance.</p>

            <section className="dashboard-stats">
                <div className="dashboard-stat-card">
                    <h2>{totalTasks}</h2>
                    <p>Total Active Tasks</p>
                </div>
                <div className="dashboard-stat-card">
                    <h2>{completedTasks}</h2>
                    <p>Completed Tasks</p>
                </div>
                <div className="dashboard-stat-card">
                    <h2>{completionPercentage}%</h2>
                    <p>Completed {completedTasks} out of {totalTasks} tasks</p>
                </div>
            </section>

            <section className="dashboard-status-card">
                <h2>Task distribution by status</h2>
                <div className="dashboard-chart-options">
                    <button type="button" onClick={() => setStatusChartType('bar')}
                        aria-pressed={statusChartType === 'bar'}>
                        Bar
                    </button>
                    <button type="button" onClick={() => setStatusChartType('donut')}
                        aria-pressed={statusChartType === 'donut'}>
                        Donut
                    </button>
                </div>
                <ResponsiveContainer width="100%" height={300}>
                    {statusChartType === 'bar' ? (
                        <BarChart
                            data={Object.entries(statusCounts).map(([status, count]) => ({
                                status,
                                count
                            }))}
                        >
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="status" />
                            <YAxis allowDecimals={false} />
                            <Tooltip />
                            <Bar
                                dataKey="count"
                                shape={(props) => {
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
                            />
                        </BarChart>
                    ) : (
                        <PieChart>
                            <Pie
                                data={Object.entries(statusCounts).map(([status, count]) => ({
                                    status,
                                    count
                                }))}
                                dataKey="count"
                                nameKey="status"
                                innerRadius={65}
                                outerRadius={100}
                                paddingAngle={2}
                                shape={(props: PieSectorShapeProps) => (
                                    <Sector {...props} fill={STATUS_COLORS[String(props.payload.status)]} />
                                )}
                            />
                            <Tooltip />
                        </PieChart>
                    )}
                </ResponsiveContainer>
            </section>

            <section className="dashboard-priority-card">
                <h2>Task distribution by priority</h2>
                <div className="dashboard-chart-options">
                    <button type="button" onClick={() => setPriorityChartType('bar')}
                        aria-pressed={priorityChartType === 'bar'}>
                        Bar
                    </button>
                    <button type="button" onClick={() => setPriorityChartType('donut')}
                        aria-pressed={priorityChartType === 'donut'}>
                        Donut
                    </button>
                </div>
                <ResponsiveContainer width="100%" height={300}>
                    {priorityChartType === 'donut' ? (
                        <PieChart>
                            <Pie
                                data={Object.entries(priorityCounts).map(([priority, count]) => ({
                                    priority,
                                    count
                                }))}
                                dataKey="count"
                                nameKey="priority"
                                innerRadius={65}
                                outerRadius={100}
                                paddingAngle={2}
                                shape={(props: PieSectorShapeProps) => (
                                    <Sector
                                        {...props}
                                        fill={PRIORITY_COLORS[String(props.payload.priority)]}
                                    />
                                )}
                            />
                            <Tooltip />
                        </PieChart>
                    ) : (
                        <BarChart
                            data={Object.entries(priorityCounts).map(([priority, count]) => ({
                                priority,
                                count
                            }))}
                        >
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="priority" />
                            <YAxis allowDecimals={false} />
                            <Tooltip />
                            <Bar
                                dataKey="count"
                                shape={(props) => {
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
                            />
                        </BarChart>
                    )}
                </ResponsiveContainer>
            </section>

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
                                        style={{ width: `${project.progress}%` }}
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