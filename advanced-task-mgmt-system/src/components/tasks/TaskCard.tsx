import type { Task } from '../../types/task';

// Display the main information of an individual task.
interface TaskCardProps {
    task: Task;
}

export default function TaskCard({ task }: TaskCardProps) {
    return (
        <article className="task-card">
            <h3>{task.title}</h3>
            <p>{task.description || 'No description'}</p>
            <p>Priority: {task.priority}</p>
            <p>Status: {task.status}</p>
        </article>
    );
}
