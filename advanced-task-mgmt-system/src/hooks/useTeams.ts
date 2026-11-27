import { useCallback, useEffect, useState } from 'react';
import {
    getTeams,
    createTeam,
    updateTeam,
    deleteTeam,
    type CreateTeamInput,
    type UpdateTeamInput,
} from '../api/teamApi';
import type { Team } from '../types/team';
import { useToast } from '../state/ToastContext';

export function useTeams() {
    const { showToast } = useToast();

    // Store the teams retrieved from the database.
    const [teams, setTeams] = useState<Team[]>([]);

    // Track whether the team data is currently being loaded.
    const [isLoading, setIsLoading] = useState<boolean>(true);

    // Store an error message if loading the teams fails.
    const [error, setError] = useState<string | null>(null);

    // Retrieve active teams from Supabase and update the local state.
    // useCallback keeps the function reference stable between renders.
    const refreshTeams = useCallback(async () => {
        setIsLoading(true);
        setError(null);

        try {
            const teamData = await getTeams();
            setTeams(teamData);
        } catch (error) {
            console.error('Unable to load teams:', error);

            // Display the actual error message when available, otherwise use a fallback.
            setError(error instanceof Error ? error.message : 'Unable to load teams.');
        } finally {
            // Stop the loading state whether the request succeeds or fails.
            setIsLoading(false);
        }
    }, []);

    // Load the teams when the hook is first used.
    // refreshTeams is included as a dependency to keep the effect synchronised with the function.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        refreshTeams();
    }, [refreshTeams]);

    // Create a new team, refresh the list, and notify the user of the result.
    async function addTeam(team: CreateTeamInput): Promise<Team | null> {
        try {
            const createdTeam = await createTeam(team);
            await refreshTeams();

            showToast(`Team "${createdTeam.name}" created successfully.`, 'success');

            // Return the created team so the calling component can use its data.
            return createdTeam;
        } catch (error) {
            console.error('Unable to create team:', error);
            showToast(`Failed to create team "${team.name}".`, 'error');

            // Return null to indicate that the operation failed.
            return null;
        }
    }

    // Update an existing team and refresh the list to reflect the latest database data.
    async function editTeam(teamId: string, updates: UpdateTeamInput): Promise<Team | null> {
        try {
            const updatedTeam = await updateTeam(teamId, updates);
            await refreshTeams();

            showToast(`Team "${updatedTeam.name}" updated successfully.`, 'success');

            // Return the updated team after the operation succeeds.
            return updatedTeam;
        } catch (error) {
            console.error('Unable to update team:', error);
            showToast('Failed to update team.', 'error');

            return null;
        }
    }

    // Soft-delete a team and refresh the list so the deleted team is no longer displayed.
    async function removeTeam(teamId: string): Promise<boolean> {
        try {
            const deletedTeam = await deleteTeam(teamId);
            await refreshTeams();

            showToast(`Team "${deletedTeam.name}" deleted successfully.`, 'success');

            // Return true to indicate that the deletion succeeded.
            return true;
        } catch (error) {
            console.error('Unable to delete team:', error);
            showToast('Failed to delete team.', 'error');

            // Return false to indicate that the deletion failed.
            return false;
        }
    }

    // Expose the team data, loading and error states, and operations to components using this hook.
    return { teams, isLoading, error, refreshTeams, addTeam, editTeam, removeTeam };
}
