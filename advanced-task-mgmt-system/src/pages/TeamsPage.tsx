import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { createPortal } from 'react-dom';
import { usePeopleState, useTaskState, useAppStatus } from '../state/StateContext';
import { useToast } from '../state/ToastContext';
import { useTeams } from '../hooks/useTeams';
import { useAuth } from '../hooks/useAuth';
import {
    getTeamMembers,
    addTeamMembers,
    removeTeamMember,
    removeTeamMembers,
} from '../api/teamMemberApi';
import type { Team } from '../types/team';
import type { Task } from '../types/task';
import { type CreateTeamInput, recordTeamCreatedAudit } from '../api/teamApi';
import type { UserListItem } from '../types/user';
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
    '#EAB308',
];

// Generate a consistent colour based on the team's ID.
function getTeamColor(teamId: string): string {
    // Split the team ID into individual characters and add their character codes to calculate a hash value.
    const hash = teamId.split('').reduce((total, character) => total + character.charCodeAt(0), 0);

    // Use the remainder to select a colour from TEAM_COLORS.
    // This ensures the same team ID always produces the same colour.
    return TEAM_COLORS[hash % TEAM_COLORS.length];
}

const EMPTY_MEMBERS: UserListItem[] = [];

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

interface TeamOverviewProps {
    team: Team;
    members: UserListItem[];
    tasks: Task[];
}

// Display the workload statistics for the selected team.
function TeamOverview({ team, members, tasks }: TeamOverviewProps) {
    // Get the navigate function from React Router to navigate to another page.
    const navigate = useNavigate();
    const { avatarColors, avatarUrls } = usePeopleState();

    // Get the same colour used for this team in TeamList.
    const teamColor = getTeamColor(team.id);

    // Only count active tasks assigned to members of this team.
    const memberIds = new Set(members.map((member) => member.id));

    // Get all active tasks assigned to members of the selected team.
    const teamTasks = tasks.filter(
        (task) =>
            // Only include tasks that have an assigned user.
            task.assignee_id !== null &&
            // Check whether the assigned user's ID belongs to a team member.
            memberIds.has(task.assignee_id) &&
            // Exclude archived tasks from the team's workload.
            task.archived_at === null,
    );

    const completedTasks = teamTasks.filter((task) => task.status === 'Done');

    // A task is overdue when its due date has passed and it is not completed.
    const overdueTasks = teamTasks.filter(
        (task) =>
            task.due_date !== null &&
            // eslint-disable-next-line react-hooks/purity
            new Date(task.due_date).getTime() < Date.now() &&
            task.status !== 'Done',
    );

    // Calculate the number of tasks that are not completed.
    const incompleteTasks = teamTasks.length - completedTasks.length;

    // Calculate the team's task completion percentage.
    const completionPercentage =
        teamTasks.length > 0
            ? // Divide completed tasks by total tasks, multiply by 100, and round to a whole number.
              Math.round((completedTasks.length / teamTasks.length) * 100)
            : // Return 0% if the team has no tasks to avoid dividing by zero.
              0;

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
                        const memberTasks = teamTasks.filter(
                            (task) => task.assignee_id === member.id,
                        );

                        const memberCompleted = memberTasks.filter(
                            (task) => task.status === 'Done',
                        ).length;

                        const memberOverdue = memberTasks.filter(
                            (task) =>
                                task.due_date !== null &&
                                new Date(task.due_date).getTime() < Date.now() &&
                                task.status !== 'Done',
                        ).length;

                        const memberPercentage =
                            memberTasks.length > 0
                                ? Math.round((memberCompleted / memberTasks.length) * 100)
                                : 0;

                        return (
                            <div className="team-overview-member" key={member.id}>
                                <div className="team-overview-member-details">
                                    <div
                                        className="team-overview-member-avatar"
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
                                                .split(/\s+/)
                                                .filter(Boolean)
                                                .map((part) => part[0])
                                                .join('')
                                                .slice(0, 2)
                                                .toUpperCase()
                                        )}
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
                                        onClick={() =>
                                            navigate(
                                                `/tasks?assigneeId=${encodeURIComponent(member.id)}`,
                                            )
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
                        );
                    })}
                </div>
            )}
        </div>
    );
}

export default function TeamsPage() {
    const { users } = usePeopleState();
    const { tasks } = useTaskState();
    const { isLoading: appLoading } = useAppStatus();
    const { showToast } = useToast();
    const { teams, isLoading, error, addTeam, editTeam, removeTeam } = useTeams();
    const { user } = useAuth();
    const currentUserId = user?.id ?? '';

    const [membersByTeam, setMembersByTeam] = useState<Record<string, UserListItem[]>>({});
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
                    members: await getTeamMembers(team.id),
                })),
            );

            if (currentRequest === memberRequestId.current) {
                setMembersByTeam(
                    Object.fromEntries(results.map((result) => [result.teamId, result.members])),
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
                [teamId]: members,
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
        if (!currentUserId) {
            showToast('You must be logged in to manage teams.', 'error');
            return;
        }

        if (editingTeam && editingTeam.created_by !== currentUserId) {
            showToast('Only the team creator/leader can edit team details.', 'error');
            return;
        }

        try {
            let savedTeam: Team | null;

            if (editingTeam) {
                savedTeam = await editTeam(editingTeam.id, teamData);
            } else {
                savedTeam = await addTeam(teamData);
            }

            // Stop if the team could not be saved.
            if (!savedTeam) return;

            // Get the current members if editing an existing team.
            // Use an empty array when creating a new team.
            const currentMembers = editingTeam ? (membersByTeam[savedTeam.id] ?? []) : [];

            // Get the IDs of all current team members.
            const currentMemberIds = currentMembers.map((member) => member.id);

            // Find which members need to be added or removed.
            const membersToAdd = [
                // Automatically add the team creator when creating a new team.
                ...(!editingTeam
                    ? users.filter((member) => member.id === savedTeam.created_by)
                    : []),

                // Add other selected members who are not already in the team.
                ...users.filter(
                    (member) =>
                        memberIds.includes(member.id) &&
                        !currentMemberIds.includes(member.id) &&
                        member.id !== savedTeam.created_by,
                ),
            ];
            const membersToRemove = currentMemberIds.filter(
                (id) => !memberIds.includes(id) && id !== savedTeam.created_by,
            );

            // Run member additions and removals together, and wait for both operations to finish.
            await Promise.all([
                // Check whether there are new members to add.
                ...(membersToAdd.length > 0
                    ? [
                          addTeamMembers(
                              savedTeam.id,
                              // Get the full user records matching the selected member IDs.
                              membersToAdd,
                              savedTeam.name,
                              // True if editing an existing team, false if creating a new team.
                              Boolean(editingTeam),
                          ),
                      ]
                    : // Add nothing if there are no new members.
                      []),

                // Check whether there are existing members to remove.
                ...(membersToRemove.length > 0
                    ? [
                          removeTeamMembers(
                              savedTeam.id,
                              // Get the existing member records that are no longer selected.
                              currentMembers.filter((member) =>
                                  membersToRemove.includes(member.id),
                              ),
                              savedTeam.name,
                          ),
                      ]
                    : // Add nothing if there are no members to remove.
                      []),
            ]);

            // Record team creation after its members have been added.
            if (!editingTeam) {
                const memberCount = new Set([
                    ...memberIds,
                    ...(savedTeam.created_by ? [savedTeam.created_by] : []),
                ]).size;
                await recordTeamCreatedAudit(savedTeam, memberCount);
            }

            await refreshOneTeam(savedTeam.id);

            // Close the form after saving.
            setIsFormOpen(false);
            setEditingTeam(null);
        } catch (error) {
            console.error('Unable to save team members:', error);
            showToast(
                'The team was saved, but its member changes could not be completed.',
                'error',
            );
        }
    }

    // Remove a member from this team without deleting their user account.
    async function handleRemoveMember(userId: string) {
        if (selectedTeam?.created_by !== currentUserId) {
            showToast('Only the team creator/leader can manage team members.', 'error');
            return;
        }

        if (!selectedTeam) return;

        // Prevent the team creator/leader from being removed from their own team.
        if (userId === selectedTeam.created_by) {
            showToast('The team creator/leader cannot be removed.', 'error');
            return;
        }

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

        if (teamToDelete.created_by !== currentUserId) {
            showToast('Only the team creator/leader can delete this team.', 'error');
            setTeamToDelete(null);
            return;
        }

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

    // Listen for the Escape key to close any open dialog.
    useEffect(() => {
        // Check whether the Create/Edit, Delete Confirmation or Team Overview dialog is open.
        const isAnyDialogOpen = isFormOpen || teamToDelete !== null || selectedTeamId !== null;

        // Do not add a keyboard listener if all dialogs are closed.
        if (!isAnyDialogOpen) return;

        // This function runs whenever a keyboard key is pressed.
        function handleEscapeKey(e: KeyboardEvent) {
            // Check whether the pressed key is Escape.
            if (e.key === 'Escape') {
                // Close the Create/Edit Team dialog and clear the editing team.
                setIsFormOpen(false);
                setEditingTeam(null);

                // Close the Delete Team confirmation dialog.
                setTeamToDelete(null);

                // Close the Team Overview dialog.
                setSelectedTeamId(null);
            }
        }

        // Add a keyboard event listener to detect key presses anywhere on the page.
        window.addEventListener('keydown', handleEscapeKey);

        // Remove the event listener when the dialog closes or the effect runs again.
        // This prevents unnecessary or duplicate event listeners.
        return () => {
            window.removeEventListener('keydown', handleEscapeKey);
        };

        // Run this effect again whenever the dialog states change.
    }, [isFormOpen, teamToDelete, selectedTeamId]);

    const selectedMembers = selectedTeam
        ? (membersByTeam[selectedTeam.id] ?? EMPTY_MEMBERS)
        : EMPTY_MEMBERS;

    // Track the Team Overview dialog element.
    const teamOverviewDialogRef = useRef<HTMLDivElement>(null);

    // Keep keyboard focus within the Team Overview dialog.
    useEffect(() => {
        if (!selectedTeam) return;

        const dialog = teamOverviewDialogRef.current;

        if (!dialog) return;

        // Remember the element that was focused before opening the dialog.
        const previousActiveElement = document.activeElement as HTMLElement;

        // Get all enabled elements that can receive keyboard focus inside the dialog.
        const getFocusableElements = () =>
            Array.from(
                dialog.querySelectorAll<HTMLElement>(
                    'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
                ),
            ).filter((element) => element.getAttribute('aria-hidden') !== 'true');

        // Focus the dialog container without automatically selecting a button.
        dialog.focus();

        // Keep keyboard navigation within the dialog.
        function handleFocusTrap(e: KeyboardEvent) {
            if (e.key !== 'Tab') return;

            const focusableElements = getFocusableElements();

            // Keep focus on the dialog if it has no focusable controls.
            if (focusableElements.length === 0) {
                e.preventDefault();
                if (dialog) {
                    dialog.focus();
                }
                return;
            }

            const firstElement = focusableElements[0];
            const lastElement = focusableElements[focusableElements.length - 1];

            // Move focus to the last control when Shift + Tab is pressed on the dialog or first control.
            if (
                e.shiftKey &&
                (document.activeElement === dialog || document.activeElement === firstElement)
            ) {
                e.preventDefault();
                lastElement.focus();
            }
            // Move focus to the first control when Tab is pressed on the dialog or last control.
            else if (
                !e.shiftKey &&
                (document.activeElement === dialog || document.activeElement === lastElement)
            ) {
                e.preventDefault();
                firstElement.focus();
            }
        }

        // Return focus to the dialog if it moves outside.
        function handleFocusOutside(e: FocusEvent) {
            if (dialog && !dialog.contains(e.target as Node)) {
                dialog.focus();
            }
        }

        document.addEventListener('keydown', handleFocusTrap);
        document.addEventListener('focusin', handleFocusOutside);

        // Remove the event listeners and restore focus when the dialog closes.
        return () => {
            document.removeEventListener('keydown', handleFocusTrap);
            document.removeEventListener('focusin', handleFocusOutside);

            if (previousActiveElement.isConnected) {
                previousActiveElement.focus();
            }
        };
    }, [selectedTeam]);

    // Track the Create/Edit Team dialog element.
    const teamDialogRef = useRef<HTMLDivElement>(null);

    // Keep keyboard focus within the Create/Edit Team dialog.
    useEffect(() => {
        if (!isFormOpen) return;

        const dialog = teamDialogRef.current;

        if (!dialog) return;

        // Remember the element that was focused before opening the dialog.
        const previousActiveElement = document.activeElement as HTMLElement;

        // Get all enabled elements that can receive keyboard focus inside the dialog.
        const getFocusableElements = () =>
            Array.from(
                dialog.querySelectorAll<HTMLElement>(
                    'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
                ),
            ).filter((element) => element.getAttribute('aria-hidden') !== 'true');

        // Focus the dialog container without automatically focusing a form field.
        // This prevents the on-screen keyboard from opening automatically on touch devices.
        dialog.focus();

        // Keep keyboard navigation within the dialog.
        function handleFocusTrap(e: KeyboardEvent) {
            if (e.key !== 'Tab') return;

            const focusableElements = getFocusableElements();

            // Keep focus on the dialog if it has no focusable controls.
            if (focusableElements.length === 0) {
                e.preventDefault();
                if (dialog) {
                    dialog.focus();
                }
                return;
            }

            const firstElement = focusableElements[0];
            const lastElement = focusableElements[focusableElements.length - 1];

            // Move focus to the last control when Shift + Tab is pressed on the dialog or first control.
            if (
                e.shiftKey &&
                (document.activeElement === dialog || document.activeElement === firstElement)
            ) {
                e.preventDefault();
                lastElement.focus();
            }
            // Move focus to the first control when Tab is pressed on the dialog or last control.
            else if (
                !e.shiftKey &&
                (document.activeElement === dialog || document.activeElement === lastElement)
            ) {
                e.preventDefault();
                firstElement.focus();
            }
        }

        // Return focus to the dialog if it moves outside.
        function handleFocusOutside(e: FocusEvent) {
            if (dialog && !dialog.contains(e.target as Node)) {
                dialog.focus();
            }
        }

        document.addEventListener('keydown', handleFocusTrap);
        document.addEventListener('focusin', handleFocusOutside);

        // Remove the event listeners and restore focus when the dialog closes.
        return () => {
            document.removeEventListener('keydown', handleFocusTrap);
            document.removeEventListener('focusin', handleFocusOutside);

            if (previousActiveElement.isConnected) {
                previousActiveElement.focus();
            }
        };
    }, [isFormOpen]);

    // Track the Delete Team confirmation dialog element.
    const deleteDialogRef = useRef<HTMLDivElement>(null);

    // Keep keyboard focus within the Delete Team confirmation dialog.
    useEffect(() => {
        if (!teamToDelete) return;

        const dialog = deleteDialogRef.current;

        if (!dialog) return;

        // Remember the element that was focused before opening the dialog.
        const previousActiveElement = document.activeElement as HTMLElement;

        // Get all enabled elements that can receive keyboard focus inside the dialog.
        const getFocusableElements = () =>
            Array.from(
                dialog.querySelectorAll<HTMLElement>(
                    'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
                ),
            );

        // Focus the dialog container instead of automatically selecting the Cancel button.
        dialog.focus();

        // Keep keyboard navigation within the dialog.
        function handleFocusTrap(e: KeyboardEvent) {
            if (e.key !== 'Tab') return;

            const focusableElements = getFocusableElements();

            // Keep focus on the dialog if it has no focusable controls.
            if (focusableElements.length === 0) {
                e.preventDefault();
                if (dialog) {
                    dialog.focus();
                }
                return;
            }

            const firstElement = focusableElements[0];
            const lastElement = focusableElements[focusableElements.length - 1];

            // Move focus to the last control when Shift + Tab is pressed on the dialog or first control.
            if (
                e.shiftKey &&
                (document.activeElement === dialog || document.activeElement === firstElement)
            ) {
                e.preventDefault();
                lastElement.focus();
            }
            // Move focus to the first control when Tab is pressed on the dialog or last control.
            else if (
                !e.shiftKey &&
                (document.activeElement === dialog || document.activeElement === lastElement)
            ) {
                e.preventDefault();
                firstElement.focus();
            }
        }

        // Return focus to the dialog if it moves outside.
        function handleFocusOutside(e: FocusEvent) {
            if (dialog && !dialog.contains(e.target as Node)) {
                dialog.focus();
            }
        }

        document.addEventListener('keydown', handleFocusTrap);
        document.addEventListener('focusin', handleFocusOutside);

        // Remove the event listeners and restore focus when the dialog closes.
        return () => {
            document.removeEventListener('keydown', handleFocusTrap);
            document.removeEventListener('focusin', handleFocusOutside);

            if (previousActiveElement.isConnected) {
                previousActiveElement.focus();
            }
        };
    }, [teamToDelete]);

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

            {isFormOpen &&
                createPortal(
                    <div className="teams-page team-dialog-portal">
                        <div className="team-dialog-backdrop">
                            <div
                                ref={teamDialogRef}
                                className="team-dialog"
                                role="dialog"
                                aria-modal="true"
                                aria-label={editingTeam ? 'Edit team' : 'Create team'}
                                tabIndex={-1}
                            >
                                <TeamForm
                                    team={editingTeam}
                                    teamMembers={
                                        editingTeam
                                            ? (membersByTeam[editingTeam.id] ?? EMPTY_MEMBERS)
                                            : EMPTY_MEMBERS
                                    }
                                    currentUserId={currentUserId}
                                    onSubmit={handleTeamSubmit}
                                    onCancel={() => {
                                        setIsFormOpen(false);
                                        setEditingTeam(null);
                                    }}
                                />
                            </div>
                        </div>
                    </div>,
                    document.body,
                )}

            {/* Display all registered users and their task workload. */}
            <PeopleList users={users} tasks={tasks} />

            {/* Display all created teams and task workload. */}
            <TeamList
                teams={teams}
                membersByTeam={membersByTeam}
                tasks={tasks}
                currentUserId={currentUserId}
                onCreateTeam={handleCreateTeam}
                onViewTeam={handleViewTeam}
                onEditTeam={handleEditTeam}
                onDeleteTeam={setTeamToDelete}
            />

            {teamToDelete &&
                createPortal(
                    <div className="teams-page team-dialog-portal">
                        <div className="team-dialog-backdrop">
                            <div
                                ref={deleteDialogRef}
                                className="team-dialog team-delete-dialog"
                                role="dialog"
                                aria-modal="true"
                                aria-label="Delete team confirmation"
                                tabIndex={-1}
                            >
                                <h2 className="team-delete-dialog-title">
                                    Delete "{teamToDelete.name}"?
                                </h2>

                                <p className="team-delete-dialog-message">
                                    The team will be removed from the Teams section. Its{' '}
                                    {membersByTeam[teamToDelete.id]?.length ?? 0} members keep
                                    their accounts and every task assigned to them. Their accounts
                                    and assigned tasks will not be deleted.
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
                    </div>,
                    document.body,
                )}

            {selectedTeam &&
                createPortal(
                    <div className="teams-page team-dialog-portal">
                        <div className="team-dialog-backdrop">
                            <div
                                ref={teamOverviewDialogRef}
                                className="team-dialog team-overview-dialog"
                                role="dialog"
                                aria-modal="true"
                                aria-label={`${selectedTeam.name} overview`}
                                tabIndex={-1}
                            >
                                <div className="team-overview-dialog-header">
                                    <h2>Team Overview</h2>

                                    <button
                                        type="button"
                                        onClick={() => setSelectedTeamId(null)}
                                    >
                                        Close
                                    </button>
                                </div>

                                <TeamOverview
                                    team={selectedTeam}
                                    members={selectedMembers}
                                    tasks={tasks}
                                />

                                <TeamMembers
                                    members={selectedMembers}
                                    isCreator={selectedTeam.created_by === currentUserId}
                                    creatorId={selectedTeam.created_by}
                                    onRemoveMember={handleRemoveMember}
                                />
                            </div>
                        </div>
                    </div>,
                    document.body,
                )}

            {!selectedTeam && !isFormOpen && teams.length > 0 && (
                <p>Select View on a team to see its workload overview.</p>
            )}
        </div>
    );
}
