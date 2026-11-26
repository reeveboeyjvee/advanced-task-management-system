import { useEffect, useState, type FormEvent } from 'react';
import type { Team } from '../../types/team';
import type { UserListItem } from '../../types/user';
import type { CreateTeamInput } from '../../api/teamApi';
import { usePeopleState } from '../../state/StateContext';

interface TeamFormProps {
    team: Team | null;
    teamMembers: UserListItem[];
    currentUserId: string;
    onSubmit: (team: CreateTeamInput, memberIds: string[]) => Promise<void>;
    onCancel: () => void;
}

export default function TeamForm({
    team,
    teamMembers,
    currentUserId,
    onSubmit,
    onCancel,
}: TeamFormProps) {
    const { users } = usePeopleState();

    // Only the team creator can edit team details and manage its membership.
    // A null team indicates that the user is creating a new team.
    const isCreator = team === null || (currentUserId !== '' && team.created_by === currentUserId);

    // Keep form values locally until the parent handles the submission.
    const [name, setName] = useState<string>('');
    const [description, setDescription] = useState<string>('');
    const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

    // Check whether any team details or selected members have changed.
    const hasChanges =
        team !== null &&
        (
            name.trim() !== team.name ||
            (description.trim() || null) !== (team.description || null) ||
            selectedMemberIds.length !== teamMembers.filter((member) => member.id !== currentUserId,).length ||
            selectedMemberIds.some(
                (id) => !teamMembers.some(
                    (member) => member.id === id && member.id !== currentUserId,
                ),
            )
        );

    // Fill in the existing team details when editing.
    // Preselect members who already belong to this team, excluding the current user.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setName(team?.name ?? '');
        setDescription(team?.description ?? '');
        setSelectedMemberIds(
            teamMembers.map((member) => member.id).filter((id) => id !== currentUserId),
        );
    }, [team, teamMembers, currentUserId]);

    // Toggle a member's selection without changing the other selected members.
    function handleMemberChange(userId: string) {
        setSelectedMemberIds((currentIds) =>
            currentIds.includes(userId)
                ? currentIds.filter((id) => id !== userId)
                : [...currentIds, userId],
        );
    }

    // Validate and submit the team details and selected member IDs.
    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();

        // Prevent submission when the team name contains only whitespace.
        if (!name.trim()) return;

        setIsSubmitting(true);

        try {
            // Trim unnecessary whitespace and store an empty description as null.
            await onSubmit(
                {
                    name: name.trim(),
                    description: description.trim() || null,
                },
                selectedMemberIds,
            );
        } finally {
            // Re-enable submission controls even if the request fails.
            setIsSubmitting(false);
        }
    }

    return (
        <form onSubmit={handleSubmit} className="team-form">
            <h2>{team ? 'Edit team' : 'Create team'}</h2>

            {/* Team name is required before the form can be submitted. */}
            <div className="form-group">
                <label htmlFor="team-name">Team name *</label>
                <input
                    id="team-name"
                    type="text"
                    value={name}
                    disabled={!isCreator}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter team name"
                    required
                />
            </div>

            {/* Description is optional. */}
            <div className="form-group">
                <label htmlFor="team-description">Description</label>
                <textarea
                    id="team-description"
                    value={description}
                    disabled={!isCreator}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Enter team description"
                    rows={4}
                />
            </div>

            {/* Only the creator can change the team's membership. */}
            {isCreator && (
                <div className="form-group">
                    <p>Members (select one or more people)</p>

                    <div className="team-member-options">
                        {users
                            // Exclude the current user because they are already the team creator.
                            .filter((user) => user.id !== currentUserId)
                            .map((user) => (
                                <label key={user.id} className="team-member-option">
                                    <input
                                        type="checkbox"
                                        id={`team-member-${user.id}`}
                                        name={`team-member-${user.id}`}
                                        checked={selectedMemberIds.includes(user.id)}
                                        onChange={() => handleMemberChange(user.id)}
                                    />
                                    <span>{user.name}</span>
                                    <span>{user.email}</span>
                                </label>
                            ))}
                    </div>
                </div>
            )}

            {isCreator && (
                <p className="team-form-note">
                    Removing someone only takes them out of this team. Their account and assigned
                    tasks are not affected.
                </p>
            )}

            <div className="team-form-actions">
                <button type="button" onClick={onCancel}>
                    Cancel
                </button>
                {isCreator && (
                    <button
                        type="submit"
                        disabled={isSubmitting || (team !== null && !hasChanges)}
                    >
                        {isSubmitting ? 'Saving...' : team ? 'Save Changes' : 'Create Team'}
                    </button>
                )}
            </div>
        </form>
    );
}