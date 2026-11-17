import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useAppState } from '../state/StateContext';
import { useToast } from '../state/ToastContext';
import { useTeams } from '../hooks/useTeams';
import { getTeamMembers, addTeamMember,removeTeamMember } from '../api/teamMemberApi';
import type { Team } from '../types/team';
import type { UserProfile } from '../types/user';
import type { Task } from '../types/task';
import type { CreateTeamInput } from '../api/teamApi';
import PeopleList from '../features/teams/PeopleList';
import TeamList from '../features/teams/TeamList';
import TeamForm from '../features/teams/TeamForm';
import TeamMembers from '../features/teams/TeamMembers';
import '../styles/Teams.css';

// Colours used for team indicators.
const TEAM_COLORS = [
    '#3B82F6',
    '#8B5CF6',
    '#10B981',
    '#F97316',
    '#EC4899',
    '#14B8A6',
    '#6366F1',
    '#EAB308'
];

// Colours used to distinguish each person's avatar.
const AVATAR_COLORS = [
    '#3b7a96',
    '#c2562a',
    '#8e44ad',
    '#2e7d5b',
    '#b8860b',
    '#5b5fc7'
];

// Generate a consistent colour based on the team's ID.
function getTeamColor(teamId: string): string {
    const hash = teamId.split('').reduce((total, character) => total + character.charCodeAt(0), 0);
    return TEAM_COLORS[hash % TEAM_COLORS.length];
}

// Generate a consistent colour based on the user's name.
function getAvatarColor(name: string): string {
    let hash = 0;
    for (const character of name) {
        hash = (hash * 31 + character.charCodeAt(0)) % AVATAR_COLORS.length;
    }
    return AVATAR_COLORS[hash];
}

const EMPTY_MEMBERS: UserProfile[] = [];

interface TeamOverviewProps {
    team: Team;
    members: UserProfile[];
    tasks: Task[];
}

// Display the workload statistics for the selected team.
function TeamOverview({ team, members, tasks }: TeamOverviewProps) {
    const navigate = useNavigate();

    // Get the same colour used for this team in TeamList.
    const teamColor = getTeamColor(team.id);

    // Only count active tasks assigned to members of this team.
    const memberIds = new Set(members.map((member) => member.id));

    const teamTasks = tasks.filter(
        (task) =>
            task.assignee_id !== null &&
            memberIds.has(task.assignee_id) &&
            task.archived_at === null
    );

    const completedTasks = teamTasks.filter((task) => task.status === 'Done');

    // A task is overdue when its due date has passed and it is not completed.
    const overdueTasks = teamTasks.filter(
        (task) =>
            task.due_date !== null &&
            // eslint-disable-next-line react-hooks/purity
            new Date(task.due_date).getTime() < Date.now() &&
            task.status !== 'Done'
    );

    const incompleteTasks = teamTasks.length - completedTasks.length;

    const completionPercentage = teamTasks.length > 0
        ? Math.round((completedTasks.length / teamTasks.length) * 100)
        : 0;

    return (
        <div className="team-overview">
            {/* Team name, description and member count. */}
            <div className="team-overview-team-header">
                <div className="team-overview-team-info">
                    <div
                        className="team-overview-color-circle"
                        style={{ backgroundColor: teamColor }}
                    />
                    <div>
                        <h2>{team.name}</h2>
                        <p>{team.description || 'No description provided.'}</p>
                    </div>
                </div>

                <span>
                    {members.length} {members.length === 1 ? 'member' : 'members'}
                </span>
            </div>

            {/* Display the overall workload statistics. */}
            <h3>Overall Team Workload</h3>

            <div className="team-overview-stats">
                <div className="team-stat-card">
                    <h3>{teamTasks.length}</h3>
                    <p>Total Tasks</p>
                </div>
                <div className="team-stat-card">
                    <h3>{completedTasks.length}</h3>
                    <p>Completed Tasks</p>
                </div>
                <div className="team-stat-card">
                    <h3>{incompleteTasks}</h3>
                    <p>Incomplete Tasks</p>
                </div>
                <div className="team-stat-card">
                    <h3>{overdueTasks.length}</h3>
                    <p>Overdue Tasks</p>
                </div>
            </div>

            {/* Show the team's overall completion progress. */}
            <div className="team-progress">
                <div className="team-progress-heading">
                    <h3>Overall Progress</h3>
                    <span>{completionPercentage}%</span>
                </div>

                <div className="team-progress-track">
                    <div
                        className="team-progress-fill"
                        style={{ width: `${completionPercentage}%` }}
                    />
                </div>
            </div>

            {/* Display each member's individual workload. */}
            <h3>Members</h3>

            {members.length === 0 ? (
                <p>Add members to view their workload progress.</p>
            ) : (
                <div className="team-overview-members">
                    {members.map((member) => {
                        const memberTasks = teamTasks.filter((task) => task.assignee_id === member.id);

                        const memberCompleted = memberTasks.filter((task) => task.status === 'Done').length;

                        const memberOverdue = memberTasks.filter(
                            (task) =>
                                task.due_date !== null &&
                                new Date(task.due_date).getTime() < Date.now() &&
                                task.status !== 'Done'
                        ).length;

                        const memberPercentage = memberTasks.length > 0
                            ? Math.round((memberCompleted / memberTasks.length) * 100)
                            : 0;

                        return (
                            <div className="team-overview-member" key={member.id}>
                                <div className="team-overview-member-details">
                                    <div
                                        className="team-overview-member-avatar"
                                        style={{ backgroundColor: getAvatarColor(member.name) }}
                                    >
                                        {member.name
                                            .split(' ')
                                            .map((part) => part[0])
                                            .join('')
                                            .slice(0, 2)
                                            .toUpperCase()}
                                    </div>

                                    <div className="team-overview-member-name">
                                        <strong>{member.name}</strong>
                                        <span>
                                            {memberTasks.length} Tasks · {memberCompleted} Completed
                                            {memberOverdue > 0 && ` · ${memberOverdue} Overdue`}
                                        </span>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={
                                            () => navigate(`/tasks?assigneeId=${encodeURIComponent(member.id)}`)
                                        }
                                    >
                                        View Tasks
                                    </button>

                                    <strong className="team-overview-member-percentage">
                                        {memberPercentage}%
                                    </strong>
                                </div>

                                {/* Display the member's completion progress. */}
                                <div className="team-progress-track">
                                    <div
                                        className="team-progress-fill"
                                        style={{ width: `${memberPercentage}%` }}
                                    />
                                </div>
                            </div>
                        )
                    })}
                </div>
            )}
        </div>
    )
}

export default function TeamsPage() {
    const { users, tasks, isLoading: appLoading } = useAppState();
    const { showToast } = useToast();
    const { teams, isLoading, error, addTeam, editTeam, removeTeam } = useTeams();

    const [membersByTeam, setMembersByTeam] = useState<Record<string, UserProfile[]>>({});
    const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
    const [isFormOpen, setIsFormOpen] = useState<boolean>(false);
    const [editingTeam, setEditingTeam] = useState<Team | null>(null);
    const [teamToDelete, setTeamToDelete] = useState<Team | null>(null);

    // Track member requests so an older response cannot replace newer data.
    const memberRequestId = useRef(0);

    // Load the members belonging to every active team.
    const refreshAllTeamMembers = useCallback(async () => {
        const currentRequest = ++memberRequestId.current;

        try {
            const results = await Promise.all(
                teams.map(async (team) => ({
                    teamId: team.id,
                    members: await getTeamMembers(team.id)
                }))
            );

            if (currentRequest === memberRequestId.current) {
                setMembersByTeam(
                    Object.fromEntries(
                        results.map((result) => [
                            result.teamId,
                            result.members
                        ])
                    )
                );
            }
        } catch (error) {
            console.error('Unable to load team members:', error);
        }
    }, [teams]);

    // Reload team members when the active team list changes.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        refreshAllTeamMembers();
    }, [refreshAllTeamMembers]);

    // Refresh the members of one team after membership changes.
    async function refreshOneTeam(teamId: string) {
        const currentRequest = ++memberRequestId.current;
        const members = await getTeamMembers(teamId);

        if (currentRequest === memberRequestId.current) {
            setMembersByTeam((currentMembers) => ({
                ...currentMembers,
                [teamId]: members
            }));
        }
    }

    // Open the form in create mode.
    function handleCreateTeam() {
        setEditingTeam(null);
        setIsFormOpen(true);
    }

    // Open the form with the selected team's existing details.
    function handleEditTeam(team: Team) {
        setEditingTeam(team);
        setIsFormOpen(true);
    }

    // Open the overview for the selected team.
    function handleViewTeam(team: Team) {
        setSelectedTeamId(team.id);
        setIsFormOpen(false);
        setEditingTeam(null);
    }

    // Save the team and synchronise its selected members.
    async function handleTeamSubmit(teamData: CreateTeamInput, memberIds: string[]): Promise<void> {
        try {
            let savedTeam: Team | null;

            if (editingTeam) {
                savedTeam = await editTeam(editingTeam.id, teamData);
            } else {
                savedTeam = await addTeam(teamData);
            }

            // Stop if the team could not be saved.
            if (!savedTeam) return;

            const currentMembers = editingTeam? membersByTeam[savedTeam.id] ?? [] : [];
            const currentMemberIds = currentMembers.map((member) => member.id);

            // Find which members need to be added or removed.
            const membersToAdd = memberIds.filter((id) => !currentMemberIds.includes(id));
            const membersToRemove = currentMemberIds.filter((id) => !memberIds.includes(id));

            await Promise.all([
                ...membersToAdd.map((userId) =>
                    addTeamMember(savedTeam.id, userId)
                ),
                ...membersToRemove.map((userId) =>
                    removeTeamMember(savedTeam.id, userId)
                )
            ]);

            await refreshOneTeam(savedTeam.id);

            // Close the form after saving.
            setIsFormOpen(false);
            setEditingTeam(null);
        } catch (error) {
            console.error('Unable to save team members:', error);
            showToast('The team was saved, but its member changes could not be completed.', 'error');
        }
    }

    // Remove a member from this team without deleting their user account.
    async function handleRemoveMember(userId: string) {
        if (!selectedTeam) return;

        try {
            await removeTeamMember(selectedTeam.id, userId);
            await refreshOneTeam(selectedTeam.id);

            showToast('Team member removed successfully.', 'success');
        } catch (error) {
            console.error('Unable to remove team member:', error);
            showToast('Failed to remove team member.', 'error');
        }
    }

    // Confirm the soft deletion of a team.
    async function handleDeleteTeam() {
        if (!teamToDelete) return;

        const deletedTeamId = teamToDelete.id;
        const success = await removeTeam(deletedTeamId);

        if (success) {
            if (selectedTeamId === deletedTeamId) {
                setSelectedTeamId(null);
            }

            setTeamToDelete(null);
        }
    }

    const selectedTeam = teams.find((team) => team.id === selectedTeamId) ?? null;

    const selectedMembers = selectedTeam ? membersByTeam[selectedTeam.id] ?? EMPTY_MEMBERS : EMPTY_MEMBERS;

    return (
        <div className="teams-page">
            <div className="teams-page-header">
                <div>
                    <h1>Team</h1>
                    <p>Members, teams and individual workload.</p>
                </div>
            </div>

            {isLoading && <p>Loading teams...</p>}

            {error && <p className="error-message">{error}</p>}

            {appLoading && <p>Loading task information...</p>}

            {isFormOpen && (
                // Display the form inside a modal dialog.
                <div
                    className="team-dialog-backdrop"
                    onMouseDown={(e) => {
                        // Close the dialog when clicking outside the form.
                        if (e.target === e.currentTarget) {
                            setIsFormOpen(false);
                            setEditingTeam(null);
                        }
                    }}
                >
                    <div
                        className="team-dialog"
                        role="dialog"
                        aria-modal="true"
                        aria-label={editingTeam ? 'Edit team' : 'Create team'}
                    >
                        <TeamForm
                            team={editingTeam}
                            teamMembers={
                                editingTeam ? membersByTeam[editingTeam.id] ?? EMPTY_MEMBERS : EMPTY_MEMBERS
                            }
                            onSubmit={handleTeamSubmit}
                            onCancel={() => {
                                setIsFormOpen(false);
                                setEditingTeam(null);
                            }}
                        />
                    </div>
                </div>
            )}

            {/* Display all registered users and their task workload. */}
            <PeopleList users={users} tasks={tasks} />  

            {/* Display all created teams and task workload. */}
            <TeamList
                teams={teams}
                membersByTeam={membersByTeam}
                tasks={tasks}
                onCreateTeam={handleCreateTeam}
                onViewTeam={handleViewTeam}
                onEditTeam={handleEditTeam}
                onDeleteTeam={setTeamToDelete}
            />

            {teamToDelete && (
                // Display the delete confirmation inside a modal dialog.
                <div
                    className="team-dialog-backdrop"
                    onMouseDown={(e) => {
                        // Close the dialog when clicking outside its content.
                        if (e.target === e.currentTarget) {
                            setTeamToDelete(null);
                        }
                    }}
                >
                    <div
                        className="team-dialog team-delete-dialog"
                        role="dialog"
                        aria-modal="true"
                        aria-label="Delete team confirmation"
                    >
                        <h2 className="team-delete-dialog-title">Delete "{teamToDelete.name}"?</h2>
                        <p className="team-delete-dialog-message">
                            The team will be removed from the Teams section.
                            Its {membersByTeam[teamToDelete.id]?.length ?? 0} members
                            keep their accounts and every task assigned to them.
                            Their accounts and assigned tasks will not be deleted.
                        </p>

                        <div className="team-dialog-actions">
                            <button
                                type="button"
                                className="team-delete-cancel"
                                onClick={() => setTeamToDelete(null)}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                className="team-delete-confirm"
                                onClick={handleDeleteTeam}
                            >
                                Delete team
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {selectedTeam && (
                // Display the selected team's overview inside a modal dialog.
                <div
                    className="team-dialog-backdrop"
                    onMouseDown={(e) => {
                        // Close the dialog when clicking outside its content.
                        if (e.target === e.currentTarget) {
                            setSelectedTeamId(null);
                        }
                    }}
                >
                    <div
                        className="team-dialog team-overview-dialog"
                        role="dialog"
                        aria-modal="true"
                        aria-label={`${selectedTeam.name} overview`}
                    >
                        <div className="team-overview-dialog-header">
                            <h2>Team Overview</h2>
                            <button type="button" onClick={() => setSelectedTeamId(null)}>Close</button>
                        </div>

                        <TeamOverview team={selectedTeam} members={selectedMembers} tasks={tasks} />
                        <TeamMembers members={selectedMembers} onRemoveMember={handleRemoveMember} />
                    </div>
                </div>
            )}

            {!selectedTeam && !isFormOpen && teams.length > 0 && (
                <p>Select View on a team to see its workload overview.</p>
            )}
        </div>
    )
}