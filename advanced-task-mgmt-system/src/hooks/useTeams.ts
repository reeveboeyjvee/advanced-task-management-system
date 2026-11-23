import { useCallback, useEffect, useState } from 'react';
import { getTeams, createTeam, updateTeam, deleteTeam, type CreateTeamInput,
    type UpdateTeamInput
} from '../api/teamApi';
import type { Team } from '../types/team';
import { useToast } from '../state/ToastContext';

export function useTeams() {    
    const { showToast } = useToast();

    const [teams, setTeams] = useState<Team[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);

    // Retrieve active teams from Supabase. 
    const refreshTeams = useCallback(async () => {
        setIsLoading(true);
        setError(null);

        try {
            const teamData = await getTeams();
            setTeams(teamData);
        } catch (error) {
            console.error('Unable to load teams:', error);
            setError(
                error instanceof Error
                    ? error.message
                    : 'Unable to load teams.'
            );
        } finally {
            setIsLoading(false);
        }
    }, []);

    // Load teams when the hook is first used.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        refreshTeams();
    }, [refreshTeams]);

    // Create a team and refresh the team list.
    async function addTeam(team: CreateTeamInput): Promise<Team | null> {
        try {
            const createdTeam = await createTeam(team);
            await refreshTeams();

            showToast(`Team "${createdTeam.name}" created successfully.`, 'success');

            return createdTeam;
        } catch (error) {
            console.error('Unable to create team:', error);
            showToast(`Failed to create team "${team.name}".`, 'error');

            return null;
        }
    }

    // Update a team and refresh the team list.
    async function editTeam(teamId: string, updates: UpdateTeamInput): Promise<Team | null> {
        try {
            const updatedTeam = await updateTeam(teamId, updates);
            await refreshTeams();

            showToast(`Team "${updatedTeam.name}" updated successfully.`, 'success');

            return updatedTeam;
        } catch (error) {
            console.error('Unable to update team:', error);
            showToast('Failed to update team.', 'error');

            return null;
        }
    }

    // Soft-delete a team and refresh the team list.
    async function removeTeam(teamId: string): Promise<boolean> {
        try {
            const deletedTeam = await deleteTeam(teamId);
            await refreshTeams();

            showToast(`Team "${deletedTeam.name}" deleted successfully.`, 'success');

            return true;
        } catch (error) {
            console.error('Unable to delete team:', error);
            showToast('Failed to delete team.', 'error');

            return false;
        }
    }

    return { teams, isLoading, error, refreshTeams, addTeam, editTeam, removeTeam }
}