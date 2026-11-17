import { supabase } from './supabase';
import type { UserProfile } from '../types/user';

// Retrieve all users who belong to a specific team.
export async function getTeamMembers(teamId: string): Promise<UserProfile[]> {
    const { data, error } = await supabase
        .from('team_members')
        .select('users (id, name, email)')
        .eq('team_id', teamId);

    if (error) throw error;

    // Return the user profiles instead of the membership records.
    return data.map((member) => member.users as unknown as UserProfile);
}

// Add an existing user to a team.
export async function addTeamMember(teamId: string, userId: string): Promise<void> {
    const { error } = await supabase
        .from('team_members')
        .insert({
            team_id: teamId,
            user_id: userId
        });

    if (error) throw error;
}

// Remove a user from a team.
export async function removeTeamMember(teamId: string, userId: string): Promise<void> {
    const { error } = await supabase
        .from('team_members')
        .delete()
        .eq('team_id', teamId)
        .eq('user_id', userId);

    if (error) throw error;
}