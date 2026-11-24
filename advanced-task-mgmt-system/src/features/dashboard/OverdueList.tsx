import type { Task } from '../../types/task';
import { formatDateOnly } from '../../utils/dateUtils';

// Define the information this component receives from DashboardPage.
interface OverdueListProps {
    // Contains tasks whose due dates have already passed.
    overdueTasks: Task[];
}

export default function OverdueList({ overdueTasks }: OverdueListProps) {
    return (
        <section className="overdue-card">
            <div className="overdue-title">
                <h2>Overdue</h2>
            </div>
            {/* Display a message when there are no overdue tasks. */}
            {overdueTasks.length === 0 ? (
                <p className="dashboard-card-empty">Nothing overdue. Woohoo!</p>
            ) : (
                <div className="overdue-list">
                    {overdueTasks.map((task) => (
                        <div className="overdue-item" key={task.id}>
                            <span className="overdue-task-title">{task.title}</span>
                            <span className="overdue-date">{formatDateOnly(task.due_date)}</span>
                        </div>
                    ))}
                </div>
            )}
        </section>
    );
}
