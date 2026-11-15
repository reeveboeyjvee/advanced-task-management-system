import { useAppState } from '../state/StateContext';
import { getOverdueTasks, getUpcomingTasks } from '../logic/taskFilters';
import { useSearchParams } from 'react-router';
import '../styles/Dashboard.css';
import StatCard from '../features/dashboard/StatCard';
import StatusChart from '../features/dashboard/StatusChart';
import PriorityChart from '../features/dashboard/PriorityChart';
import OverdueList from '../features/dashboard/OverdueList';
import UpcomingList from '../features/dashboard/UpcomingList';
import ProgressSummary from '../features/dashboard/ProgressSummary';

export default function DashboardPage() {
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
                <div className="dashboard-heading">
                    <h1 className="dashboard-page-title">Dashboard</h1>
                    <p>Loading dashboard data...</p>
                </div>
            </div>
        )
    }

    // Display an error message if application data fails to load.
    // The refreshData function allows the user to try loading the data again.
    if (error) {
        return (
            <div className="dashboard-page">
                <div className="dashboard-heading">
                    <h1 className="dashboard-page-title">Dashboard</h1>
                    <p role="alert">{error}</p>
                </div>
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
                <div className="dashboard-heading">
                    <h1 className="dashboard-page-title">Dashboard</h1>
                    <p role="status">This project is unavailable or no longer exists.</p>
                </div>
            </div>
        )
    }

    return (
        <div className="dashboard-page">
            <div className="dashboard-heading">
                <h1 className="dashboard-page-title">Dashboard</h1>
                <p>Your workload at a glance.</p>
            </div>

            {/* Main dashboard statistics */}
            <section className="dashboard-stats">
                <StatCard value={totalTasks} label="Total Active Tasks" />
                <StatCard value={`${completionPercentage}%`} label="Completion Rate"
                    description={`Completed ${completedTasks} out of ${totalTasks} tasks`}
                />
                <StatCard value={overdueTasks.length} label="Overdue tasks" />
                <StatCard value={upcomingTasks.length} label="Upcoming tasks (Due in the next 7 days)" />
            </section>

            {/* Display both task distribution cards side by side. */}
            <div className="dashboard-chart-grid">
                {/* Task distribution by status */}
                <StatusChart statusCounts={statusCounts} totalTasks={totalTasks} />
                {/* Task distribution by priority */}
                <PriorityChart priorityCounts={priorityCounts} totalTasks={totalTasks} />
            </div>

            {/* Display overdue and upcoming task deadlines. */}
            <div className="dashboard-deadline-grid">
                {/* Display overdue tasks. */}
                <OverdueList overdueTasks={overdueTasks} />
                {/* Display upcoming task deadlines. */}
                <UpcomingList upcomingTasks={upcomingTasks} />
            </div>

            {/* Display the completion progress of each active project. */}
            <ProgressSummary projectProgress={projectProgress} />
        </div>
    )
}