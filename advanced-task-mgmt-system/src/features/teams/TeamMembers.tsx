import type { UserProfile } from '../../types/user';

// Colours used to distinguish each person's avatar.
const AVATAR_COLORS = [
    '#3b7a96',
    '#c2562a',
    '#8e44ad',
    '#2e7d5b',
    '#b8860b',
    '#5b5fc7'
];

// Generate a consistent colour based on the user's name.
function getAvatarColor(name: string): string {
    let hash = 0;
    for (const character of name) {
        hash = (hash * 31 + character.charCodeAt(0)) % AVATAR_COLORS.length;
    }
    return AVATAR_COLORS[hash];
}

interface TeamMembersProps {
    members: UserProfile[];
    onRemoveMember: (userId: string) => void;
}

export default function TeamMembers({ members, onRemoveMember }: TeamMembersProps) {

    return (
        <div className="team-members">
            <h3>Team Members ({members.length})</h3>

            {members.length === 0 ? (
                // Show a message when the team has no members.
                <p>No members have been added to this team yet.</p>
            ) : (
                <div className="team-members-list">
                    {members.map((member) => (
                        <div className="team-member-card" key={member.id}>
                            <div className="team-member-info">
                                {/* Display the member's initials as a simple avatar. */}
                                <div
                                    className="team-member-avatar"
                                    style={{ backgroundColor: getAvatarColor(member.name) }}
                                >
                                    {member.name
                                        .split(' ')
                                        .map((part) => part[0])
                                        .join('')
                                        .slice(0, 2)
                                        .toUpperCase()}
                                </div>
                                <div>
                                    <p>{member.name}</p>
                                    <p>{member.email}</p>
                                </div>
                            </div>

                            {/* Remove only the team membership, not the user account. */}
                            <button type="button" onClick={() => onRemoveMember(member.id)}>Remove</button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}