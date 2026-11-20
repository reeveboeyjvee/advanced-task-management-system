import type { UserListItem } from '../../types/user';
import { usePeopleState } from '../../state/StateContext';

interface TeamMembersProps {
    members: UserListItem[];
    isCreator: boolean;
    onRemoveMember: (userId: string) => void;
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