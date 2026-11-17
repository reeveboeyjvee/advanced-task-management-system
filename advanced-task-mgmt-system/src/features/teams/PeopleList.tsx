import { useNavigate } from 'react-router';
import type { UserProfile } from '../../types/user';
import type { Task } from '../../types/task';

// Colours used to distinguish each person's avatar.
const AVATAR_COLORS = [
    '#3b7a96',
    '#c2562a',
    '#8e44ad',
    '#2e7d5b',
    '#b8860b',
    '#5b5fc7'
];

// Generate a consistent avatar colour based on the person's name.
function getAvatarColor(name: string): string {
    let hash = 0;

    for (const char of name) {
        hash = (hash * 31 + char.charCodeAt(0)) % AVATAR_COLORS.length;
    }

    return AVATAR_COLORS[hash];
}

interface PeopleListProps {
    users: UserProfile[];
    tasks: Task[];
}

export default function PeopleList({ users, tasks }: PeopleListProps) {
    const navigate = useNavigate();

    // Get the current time to identify overdue tasks.
    // eslint-disable-next-line react-hooks/purity
    const currentTime = Date.now();

    return (
        <section className="people-section">
            <h2>People</h2>
            {users.length === 0 ? (
                <p>No registered users are currently available.</p>
            ) : (
                <div className="people-list">
                    {users.map((user) => {
                        // Get active tasks assigned to this user.
                        const userTasks = tasks.filter(
                            (task) =>
                                task.assignee_id === user.id &&
                                task.archived_at === null
                        );

                        // Open tasks are tasks that are not completed.
                        const openTasks = userTasks.filter((task) => task.status !== 'Done');

                        // Count open tasks whose due dates have passed.
                        const overdueTasks = openTasks.filter(
                            (task) =>
                                task.due_date !== null &&
                                new Date(task.due_date).getTime() < currentTime
                        );

                        // Calculate the user's task completion percentage.
                        const completedTasks = userTasks.length - openTasks.length;

                        const completionPercentage = userTasks.length > 0
                            ? Math.round((completedTasks / userTasks.length) * 100)
                            : 0;

                        return (
                            <div className="people-card" key={user.id}>
                                {/* Display the user's avatar, name and email. */}
                                <div className="people-card-header">
                                    <div
                                        className="people-card-avatar"
                                        style={{
                                            backgroundColor: getAvatarColor(user.name)
                                        }}
                                    >
                                        {user.name
                                            .split(' ')
                                            .filter(Boolean)
                                            .slice(0, 2)
                                            .map((part) => part[0].toUpperCase())
                                            .join('')}
                                    </div>
                                    <div className="people-card-details">
                                        <strong>{user.name}</strong>
                                        <span>{user.email}</span>
                                    </div>
                                </div>

                                {/* Summarise the user's task workload. */}
                                <div className="people-card-workload">
                                    <span>{openTasks.length} open tasks</span>
                                    {overdueTasks.length > 0 && (
                                        <span className="people-card-overdue">
                                            {overdueTasks.length} overdue
                                        </span>
                                    )}
                                    <strong>{completionPercentage}%</strong>
                                </div>

                                {/* Display the user's task completion progress. */}
                                <div className="people-progress-track">
                                    <div
                                        className="people-progress-fill"
                                        style={{
                                            width: `${completionPercentage}%`
                                        }}
                                    />
                                </div>
                                <button
                                    type="button"
                                    onClick={() =>
                                        navigate(`/tasks?assigneeId=${encodeURIComponent(user.id)}`)
                                    }
                                >
                                    View Tasks
                                </button>
                            </div>
                        )
                    })}
                </div>
            )}
        </section>
    )
}