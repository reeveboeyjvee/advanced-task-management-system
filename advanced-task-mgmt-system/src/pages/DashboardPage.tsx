import { useAppState } from '../state/StateContext';
import { getOverdueTasks, getUpcomingTasks } from '../logic/taskFilters';
import { useSearchParams } from 'react-router';
import { formatDateOnly } from '../utils/dateUtils';

function DashboardPage() {
    // Read the selected project from the URL.
    const [searchParams] = useSearchParams();
    const projectId = searchParams.get('projectId');

    // Access the shared task data.
    const { tasks } = useAppState();

    // Filter tasks when a specific project is selected.
    // If no project is selected, include tasks from all projects.
    const displayedTasks = projectId
        ? tasks.filter((task) => task.project_id === projectId)
        : tasks;

    // Calculate deadlines using the filtered tasks.
    const overdueTasks = getOverdueTasks(displayedTasks);
    const upcomingTasks = getUpcomingTasks(displayedTasks);

    return (
        <div className="dashboard-page">
            <h1 className="dashboard-page-title">Dashboard</h1>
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
        </div>
    );
}

export default DashboardPage;
