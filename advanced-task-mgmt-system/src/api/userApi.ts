import { supabase } from './supabase';
import type { UserProfile } from '../types/user';

// Retrieve registered user profiles for the task assignment dropdown.
export async function getUsers(): Promise<UserProfile[]> {
    const { data, error } = await supabase
        .from('users') // Accesses the Supabase users table.
        .select('id, name, email') // Retrieves only the required fields.
        .order('name', { ascending: true }); // Sorts users alphabetically.

    // Stop and return the database error if retrieving users fails.
    if (error) throw error;

    // Return the retrieved profiles, or an empty array if no users exist.
    return (data ?? []) as UserProfile[];
}
