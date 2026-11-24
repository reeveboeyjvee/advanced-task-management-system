import type { Team } from '../../types/team';
import type { UserListItem } from '../../types/user';
import type { Task } from '../../types/task';
import { usePeopleState } from '../../state/StateContext';

// Available colours used to distinguish teams visually.
const teamColors = [
    '#3B82F6',
    '#8B5CF6',
    '#10B981',
    '#F97316',
    '#EC4899',
    '#14B8A6',
    '#6366F1',
    '#EAB308',
];

// Generate a consistent colour for each team based on its ID.
function getTeamColor(teamId: string): string {
    // Convert the team ID into a number by adding the character codes together.
    const hash = teamId.split('').reduce((total, character) => total + character.charCodeAt(0), 0);

    // Use the remainder to select a valid index from the color palette.
    return teamColors[hash % teamColors.length];
}

// Choose a text colour that is readable against the avatar background.
function getAvatarTextColor(hex: string): string {
    // Extract the red, green and blue values from the hexadecimal colour.
    const red = parseInt(hex.slice(1, 3), 16);
    const green = parseInt(hex.slice(3, 5), 16);
    const blue = parseInt(hex.slice(5, 7), 16);

    // Calculate the background brightness using the RGB values.
    // Each colour channel has a different weight based on human visual perception.
    const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;

    // Use dark text on bright backgrounds and white text on dark backgrounds.
    return luminance > 0.55 ? '#17181d' : '#ffffff';
}

// Generate up to two initials to use as the avatar when no profile picture is available.
function getInitials(name: string): string {
    return (
        name
            // Split the name into individual words.
            .split(' ')
            // Remove empty entries caused by extra spaces.
            .filter(Boolean)
            // Use only the first two words to keep the avatar initials short.
            .slice(0, 2)
            // Take the first character of each word and convert it to uppercase.
            .map((part) => part[0].toUpperCase())
            // Combine the initials into a single string.
            .join('')
    );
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

export default function TeamList({
    teams,
    membersByTeam,
    tasks,
    currentUserId,
    onCreateTeam,
    onViewTeam,
    onEditTeam,
    onDeleteTeam,
}: TeamListProps) {
    const { avatarColors, avatarUrls } = usePeopleState();

    return (
        <section className="team-selection">
            {/* Keep the section heading and team creation action together. */}
            <div className="team-selection-header">
                <h2>Teams</h2>
                <button type="button" onClick={onCreateTeam}>
                    Create Team
                </button>
            </div>

            <div className="team-list">
                {teams.length === 0 ? (
                    <p>No teams found.</p>
                ) : (
                    teams.map((team) => {
                        // Retrieve the members belonging to the current team.
                        const members = membersByTeam[team.id] ?? [];

                        // Identify the team creator separately from other members.
                        const creator = members.find((member) => member.id === team.created_by);

                        // Retrieve the creator's picture and fallback avatar colour.
                        const creatorAvatarUrl = creator ? avatarUrls[creator.id] : undefined;
                        const creatorAvatarColor = creator
                            ? (avatarColors[creator.id] ?? '#808080')
                            : '#808080';

                        // Exclude the creator from the ordinary members list.
                        const ordinaryMembers = members.filter(
                            (member) => member.id !== team.created_by,
                        );

                        // Use the team ID to keep its assigned colour consistent.
                        const teamColor = getTeamColor(team.id);

                        // Collect member IDs to identify tasks assigned to this team.
                        const memberIds = new Set(members.map((member) => member.id));

                        // Include only active tasks assigned to the team's members.
                        const teamTasks = tasks.filter(
                            (task) =>
                                task.assignee_id !== null &&
                                memberIds.has(task.assignee_id) &&
                                task.archived_at === null,
                        );

                        // Count tasks that have been incompleted.
                        const openTasks = teamTasks.filter((task) => task.status !== 'Done');

                        // Count open tasks whose due dates have passed.
                        const overdueTasks = openTasks.filter(
                            (task) =>
                                task.due_date !== null &&
                                new Date(task.due_date).getTime() < Date.now(),
                        );

                        return (
                            <div className="team-card" key={team.id}>
                                {/* Display the team name and number of members. */}
                                <div className="team-card-header">
                                    <div className="team-card-title">
                                        <span
                                            className="team-card-color"
                                            style={{ backgroundColor: teamColor }}
                                        />
                                        <h3>{team.name}</h3>
                                    </div>
                                    <span className="team-card-member-count">
                                        {members.length}{' '}
                                        {members.length === 1 ? 'member' : 'members'}
                                    </span>
                                </div>

                                {/* Show the team's description or a fallback message. */}
                                <p className="team-card-description">
                                    {team.description || 'No description provided.'}
                                </p>

                                {/* Display the creator separately from ordinary team members. */}
                                <div className="team-card-members">
                                    <div className="team-card-member-group">
                                        <p>Creator / Leader</p>
                                        {creator ? (
                                            <div className="team-card-member">
                                                <div
                                                    className="team-card-avatar"
                                                    style={{
                                                        backgroundColor: creatorAvatarUrl
                                                            ? 'transparent'
                                                            : creatorAvatarColor,
                                                        color: getAvatarTextColor(
                                                            creatorAvatarColor,
                                                        ),
                                                    }}
                                                >
                                                    {creatorAvatarUrl ? (
                                                        <img
                                                            src={creatorAvatarUrl}
                                                            alt={`${creator.name}'s profile`}
                                                        />
                                                    ) : (
                                                        getInitials(creator.name)
                                                    )}
                                                </div>

                                                <span>{creator.name}</span>
                                            </div>
                                        ) : (
                                            <p>Creator information unavailable.</p>
                                        )}
                                    </div>

                                    <div className="team-card-member-group">
                                        <p>Members</p>
                                        {ordinaryMembers.length > 0 ? (
                                            ordinaryMembers.map((member) => {
                                                // Retrieve each member's picture and fallback colour.
                                                const memberAvatarUrl = avatarUrls[member.id];
                                                const memberAvatarColor =
                                                    avatarColors[member.id] ?? '#808080';
                                                return (
                                                    <div
                                                        className="team-card-member"
                                                        key={member.id}
                                                    >
                                                        <div
                                                            className="team-card-avatar"
                                                            style={{
                                                                backgroundColor: memberAvatarUrl
                                                                    ? 'transparent'
                                                                    : memberAvatarColor,
                                                                color: getAvatarTextColor(
                                                                    memberAvatarColor,
                                                                ),
                                                            }}
                                                        >
                                                            {memberAvatarUrl ? (
                                                                <img
                                                                    src={memberAvatarUrl}
                                                                    alt={`${member.name}'s profile`}
                                                                />
                                                            ) : (
                                                                getInitials(member.name)
                                                            )}
                                                        </div>

                                                        <span>{member.name}</span>
                                                    </div>
                                                );
                                            })
                                        ) : (
                                            <p>No other members yet.</p>
                                        )}
                                    </div>
                                </div>

                                {/* Summarise the team's current task workload. */}
                                <p className="team-card-workload">
                                    <span>{openTasks.length} open tasks</span>
                                    {overdueTasks.length > 0 && (
                                        <span className="team-card-overdue">
                                            {overdueTasks.length} overdue
                                        </span>
                                    )}
                                </p>

                                {/* Show team actions according to the current user's permissions. */}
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
                        );
                    })
                )}
            </div>
        </section>
    );
}
