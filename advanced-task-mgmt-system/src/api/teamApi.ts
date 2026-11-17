import { supabase } from './supabase';
import type { Team } from '../types/team';

// Fields that can be supplied when creating a team.
export type CreateTeamInput = Pick<Team, 'name' | 'description'>;

// Fields that can be changed when updating a team.
export type UpdateTeamInput = Partial<CreateTeamInput>;

// Retrieves all active teams.
export async function getTeams(): Promise<Team[]> {
    const { data, error } = await supabase
        .from('teams')
        .select('*')
        .is('deleted_at', null) // Ensures deleted items aren't included or modified by these operations.
        .order('created_at', { ascending: false });

    if (error) throw error;

    return data as Team[];
}

// Creates a new team.
export async function createTeam(team: CreateTeamInput): Promise<Team> {
    const { data, error } = await supabase
        .from('teams')
        .insert(team)
        .select('*')
        .single(); // Tells Supabase to return one record.

    if (error) throw error;

    return data as Team; 
}

// Update an existing active team's details.
export async function updateTeam(teamId: string, updates: UpdateTeamInput): Promise<Team> {
    const { data, error } = await supabase
        .from('teams')
        .update(updates)
        .eq('id', teamId)
        .is('deleted_at', null) // Ensures deleted items aren't included or modified by these operations.
        .select('*')
        .single(); // Tells Supabase to return one record.

    if (error) throw error;

    return data as Team;
}

// Soft-delete a team by recording its deletion time.
export async function deleteTeam(teamId: string): Promise<Team> {
    const { data, error } = await supabase
        .from('teams')
        .update({ deleted_at: new Date().toISOString() }) 
        .eq('id', teamId)
        .is('deleted_at', null) // Ensures deleted items aren't included or modified by these operations.
        .select('*')
        .single(); // Tells Supabase to return one record.

    if (error) throw error;

    return data as Team;
}