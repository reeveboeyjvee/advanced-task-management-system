import { supabase } from './supabase';
import type { UserListItem, UserProfile } from '../types/user';

// Retrieve registered user profiles for the task assignment dropdown.
export async function getUsers(): Promise<UserListItem[]> {
    const { data, error } = await supabase
        .from('users')
        .select('id, name, email')
        .order('name', { ascending: true });

    if (error) throw error;

    return (data ?? []) as UserListItem[];
}

// Retrieve the current user's profile.
export async function getUserProfile(userId: string): Promise<UserProfile> {
    const { data, error } = await supabase
        .from('users')
        .select('id, name, email, theme')
        .eq('id', userId)
        .single();

    if (error) throw error;

    return data as UserProfile;
}

// Update the current user's profile.
export async function updateUserProfile(userId: string, name: string): Promise<UserProfile> {
    const { data, error } = await supabase
        .from('users')
        .update({ name })
        .eq('id', userId)
        .select('id, name, email, theme')
        .single();

    if (error) throw error;

    return data as UserProfile;
}

// Request an email address change through Supabase Auth.   
export async function requestEmailChange(newEmail: string): Promise<void> {
    const redirectUrl = import.meta.env.VITE_APP_URL || window.location.origin;

    const { error } = await supabase.auth.updateUser(
        {
            email: newEmail.trim()
        },
        {
            emailRedirectTo: redirectUrl
        }
    );

    if (error) throw error;
}

// Verify the current password and update it to the new password.
export async function changeUserPassword(currentPassword: string, newPassword: string): Promise<void> {
    const {
        data: { user },
        error: userError
    } = await supabase.auth.getUser();

    if (userError) throw userError;

    if (!user?.email) {
        throw new Error('Unable to retrieve your account email.');
    }

    const { error: verificationError } =
        await supabase.auth.signInWithPassword({
            email: user.email,
            password: currentPassword
        });

    if (verificationError) {
        throw new Error('Current password is incorrect.');
    }

    const { error } = await supabase.auth.updateUser({
        password: newPassword
    });

    if (error) throw error;
}

// Delete the current user's account through the secure Edge Function.
export async function deleteUserAccount(): Promise<void> {
    const { error } = await supabase.functions.invoke('delete-account');

    if (error) throw error;

    // Clear the deleted user's session from this browser.
    await supabase.auth.signOut({ scope: 'local' });
}

// Save the user's preferred startup page to Auth metadata.
export async function updateStartupView(startupView: string): Promise<void> {
    const { error } = await supabase.auth.updateUser({
        data: { startup_view: startupView }
    });

    if (error) throw error;
}