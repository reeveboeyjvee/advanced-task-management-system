import type { Task } from '../../types/task';
import { formatDateOnly } from '../../utils/dateUtils';

// Define the information this component receives from DashboardPage.
interface UpcomingListProps {
    // Contains tasks with deadlines in the next 7 days.
    upcomingTasks: Task[];
}

export default function UpcomingList({ upcomingTasks }: UpcomingListProps) {
    return (
        <section className="upcoming-deadlines-card">
            <div className="upcoming-deadlines-title">
                <h2>Upcoming deadlines</h2>
            </div>
            {/* Display a message when there are no upcoming deadlines. */}
            {upcomingTasks.length === 0 ? (
                <p className="dashboard-card-empty">No deadlines in the next 7 days.</p>
            ) : (
                <div className="upcoming-deadlines-list">
                    {upcomingTasks.map((task) => (
                        <div className="upcoming-deadlines-item" key={task.id}>
                            <span className="upcoming-deadlines-task-title">{task.title}</span>
                            <span className="upcoming-date">{formatDateOnly(task.due_date)}</span>
                        </div>
                    ))}
                </div>
            )}
        </section>
    );
}
