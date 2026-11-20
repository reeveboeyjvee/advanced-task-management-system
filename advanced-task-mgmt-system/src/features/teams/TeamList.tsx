import type { Team } from '../../types/team';
import type { UserListItem } from '../../types/user';
import type { Task } from '../../types/task';
import { usePeopleState } from '../../state/StateContext';

// Each team gets a colour from this palette.
const teamColors = [
    '#3B82F6',
    '#8B5CF6',
    '#10B981',
    '#F97316',
    '#EC4899',
    '#14B8A6',
    '#6366F1',
    '#EAB308'
];

// Generate a consistent colour based on the team's ID.
function getTeamColor(teamId: string): string {
    const hash = teamId.split('').reduce((total, character) => total + character.charCodeAt(0), 0);
    return teamColors[hash % teamColors.length];
}

interface TeamListProps {
    teams: Team[];
    membersByTeam: Record<string, UserListItem[]>;
    tasks: Task[];
    currentUserId: string;
    onCreateTeam: () => void;
    onViewTeam: (team: Team) => void;
    onEditTeam: (team: Team) => void;
    onDeleteTeam: (team: Team) => void;
}

export default function TeamList({ teams, membersByTeam, tasks, currentUserId, onCreateTeam, onViewTeam,
    onEditTeam, onDeleteTeam
}: TeamListProps) {
    const { avatarColors } = usePeopleState();

    return (
        <section className="team-selection">
            {/* Section heading with the Create Team button on the right. */}
            <div className="team-selection-header">
                <h2>Teams</h2>
                <button type="button" onClick={onCreateTeam}>Create Team</button>
            </div>
            <div className="team-list">
                {teams.length === 0 ? (
                    <p>No teams found.</p>
                ) : (
                    teams.map((team) => {
                        // Get the members belonging to this team.
                        const members = membersByTeam[team.id] ?? [];

                        // Use the team ID to keep its colour consistent.
                        const teamColor = getTeamColor(team.id);

                        // Only count active tasks assigned to this team's members.
                        const memberIds = new Set(members.map((member) => member.id));

                        const teamTasks = tasks.filter(
                            (task) =>
                                task.assignee_id !== null &&
                                memberIds.has(task.assignee_id) &&
                                task.archived_at === null
                        );

                        // Open tasks are tasks that have not been completed.
                        const openTasks = teamTasks.filter((task) => task.status !== 'Done');

                        // Count open tasks whose due dates have passed.
                        const overdueTasks = openTasks.filter(
                            (task) =>
                                task.due_date !== null &&
                                new Date(task.due_date).getTime() < Date.now()
                        );

                        return (
                            <div className="team-card" key={team.id}>
                                {/* Display the team name and member count. */}
                                <div className="team-card-header">
                                    <div className="team-card-title">
                                        <span
                                            className="team-card-color"
                                            style={{ backgroundColor: teamColor }}
                                        />
                                        <h3>{team.name}</h3>
                                    </div>

                                    <span className="team-card-member-count">
                                        {members.length} {members.length === 1 ? 'member' : 'members'}
                                    </span>
                                </div>

                                {/* Display the team's description. */}
                                <p className="team-card-description">
                                    {team.description || 'No description provided.'}
                                </p>

                                {/* Show member initials and names. */}
                                <div className="team-card-members">
                                    {members.length > 0 ? (
                                        members.map((member) => (
                                            <div className="team-card-member" key={member.id}>
                                                <div
                                                    className="team-card-avatar"
                                                    style={{
                                                        backgroundColor: avatarColors[member.id] ?? '#808080',
                                                        color: (() => {
                                                            const hex = (avatarColors[member.id] ?? '#808080').replace('#', '');
                                                            const red = parseInt(hex.substring(0, 2), 16);
                                                            const green = parseInt(hex.substring(2, 4), 16);
                                                            const blue = parseInt(hex.substring(4, 6), 16);

                                                            const brightness = (red * 299 + green * 587 + blue * 114) / 1000;

                                                            return brightness >= 150 ? '#000000' : '#FFFFFF';
                                                        })()
                                                    }}
                                                >
                                                    {member.name
                                                        .split(' ')
                                                        .filter(Boolean)
                                                        .slice(0, 2)
                                                        .map((part) => part[0].toUpperCase())
                                                        .join('')}
                                                </div>
                                                <span>{member.name}</span>
                                            </div>
                                        ))
                                    ) : (
                                        <p>No members yet.</p>
                                    )}
                                </div>

                                {/* Summarise the team's current workload. */}
                                <p className="team-card-workload">
                                    <span>{openTasks.length} open tasks</span>
                                    {overdueTasks.length > 0 && (
                                        <span className="team-card-overdue">
                                            {overdueTasks.length} overdue
                                        </span>
                                    )}
                                </p>

                                {/* Provide actions according to the user's team permissions. */}
                                <div className="team-card-actions">
                                    <button 
                                        type="button" 
                                        className="team-card-view" 
                                        onClick={() => onViewTeam(team)}
                                    >
                                        View Team
                                    </button>
                                    {team.created_by === currentUserId && (
                                        <>
                                            <button
                                                type="button"
                                                className="team-card-edit"
                                                onClick={() => onEditTeam(team)}
                                            >
                                                Edit
                                            </button>
                                            <button
                                                type="button"
                                                className="team-card-delete"
                                                onClick={() => onDeleteTeam(team)}
                                            >
                                                Delete
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>
                        )
                    })
                )}
            </div>
        </section>
    )
}   