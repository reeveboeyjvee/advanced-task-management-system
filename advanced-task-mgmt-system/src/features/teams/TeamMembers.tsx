import type { UserListItem } from '../../types/user';
import { usePeopleState } from '../../state/StateContext';

interface TeamMembersProps {
    members: UserListItem[];
    isCreator: boolean;
    creatorId: string | null;
    onRemoveMember: (userId: string) => void;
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

export default function TeamMembers({
    members,
    isCreator,
    creatorId,
    onRemoveMember,
}: TeamMembersProps) {
    const { avatarColors, avatarUrls } = usePeopleState();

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
                                {/* Show the member's profile picture, or use their initials as a fallback. */}
                                <div
                                    className="team-member-avatar"
                                    style={{
                                        backgroundColor: avatarUrls[member.id]
                                            ? 'transparent'
                                            : (avatarColors[member.id] ?? '#808080'),
                                        color: getAvatarTextColor(
                                            avatarColors[member.id] ?? '#808080',
                                        ),
                                    }}
                                >
                                    {avatarUrls[member.id] ? (
                                        <img
                                            src={avatarUrls[member.id]}
                                            alt={`${member.name}'s profile`}
                                        />
                                    ) : (
                                        member.name
                                            .split(' ')
                                            .filter(Boolean)
                                            .slice(0, 2)
                                            .map((part) => part[0].toUpperCase())
                                            .join('')
                                    )}
                                </div>
                                <div>
                                    <p>{member.name}</p>
                                    <p>{member.email}</p>
                                </div>
                            </div>

                            {/* Allow the team creator to remove other members, but not themselves. */}
                            {isCreator && member.id !== creatorId && (
                                <button type="button" onClick={() => onRemoveMember(member.id)}>
                                    Remove
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
