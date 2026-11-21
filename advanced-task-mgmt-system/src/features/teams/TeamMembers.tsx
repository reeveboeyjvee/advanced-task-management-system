import type { UserListItem } from '../../types/user';
import { usePeopleState } from '../../state/StateContext';

interface TeamMembersProps {
    members: UserListItem[];
    isCreator: boolean;
    onRemoveMember: (userId: string) => void;
}

function getAvatarTextColor(hex: string): string {
    const red = parseInt(hex.slice(1, 3), 16);
    const green = parseInt(hex.slice(3, 5), 16);
    const blue = parseInt(hex.slice(5, 7), 16);
    const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
    return luminance > 0.55 ? '#17181d' : '#ffffff';
}


export default function TeamMembers({ members, isCreator, onRemoveMember }: TeamMembersProps) {
    const { avatarColors } = usePeopleState();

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
                                    style={{
                                        backgroundColor: avatarColors[member.id] ?? '#808080',
                                        color: getAvatarTextColor(avatarColors[member.id] ?? '#808080')
                                    }}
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
                            {isCreator && (
                                <button type="button" onClick={() => onRemoveMember(member.id)}>
                                    Remove
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}