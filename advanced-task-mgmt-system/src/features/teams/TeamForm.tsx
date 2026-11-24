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
    const isCreator = team === null || (currentUserId !== '' && team.created_by === currentUserId);

    const [name, setName] = useState<string>('');
    const [description, setDescription] = useState<string>('');
    const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

    // Fill in the existing team details when editing.
    // Preselect members who already belong to this team.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setName(team?.name ?? '');
        setDescription(team?.description ?? '');
        setSelectedMemberIds(
            teamMembers.map((member) => member.id).filter((id) => id !== currentUserId),
        );
    }, [team, teamMembers, currentUserId]);

    // Add or remove a user ID from the selected members.
    function handleMemberChange(userId: string) {
        setSelectedMemberIds((currentIds) =>
            currentIds.includes(userId)
                ? currentIds.filter((id) => id !== userId)
                : [...currentIds, userId],
        );
    }

    // Send the team details and selected members to the parent component.
    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();

        if (!name.trim()) return;

        setIsSubmitting(true);

        try {
            await onSubmit(
                {
                    name: name.trim(),
                    description: description.trim() || null,
                },
                selectedMemberIds,
            );
        } finally {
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

            {/* Allow users to select multiple registered members. */}
            {isCreator && (
                <div className="form-group">
                    <label>Members (select one or more people)</label>

                    <div className="team-member-options">
                        {users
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
                    <button type="submit" disabled={isSubmitting || !name.trim()}>
                        {isSubmitting ? 'Saving...' : team ? 'Save Changes' : 'Create Team'}
                    </button>
                )}
            </div>
        </form>
    );
}
