import { supabase } from './supabase';

// New user registration
export async function registerUser(name: string, email: string, password: string) {
    const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
            data: {
                name,
            },
        },
    });

    // Handle registration errors
    if (error) {
        if (
            error.code === 'user_already_exists' ||
            error.message.toLowerCase().includes('already registered')
        ) {
            throw new Error(
                'This email address is already registered. Please login or use another email address.',
            );
        }

        throw error;
    }

    // Check whether the email already belongs to an existing account.
    if (data.user && data.user.identities?.length === 0) {
        throw new Error(
            'This email address is already registered. Please login or use another email address.',
        );
    }
    return data;
}

// Existing user login
export async function loginUser(email: string, password: string) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
        throw error;
    }
    return data;
}

// Logout the currently logged-in user
export async function logoutUser() {
    const { error } = await supabase.auth.signOut();
    if (error) {
        throw error;
    }
}

// Send password reset email when forgot password
export async function forgotPassword(email: string) {
    const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) {
        throw error;
    }
    return data;
}

// Update password after password recovery
export async function resetPassword(newPassword: string) {
    const { data, error } = await supabase.auth.updateUser({
        password: newPassword,
    });
    if (error) {
        throw error;
    }

    // updateUser leaves the recovery session signed in. Sign out so the user
    // must log in with the new password. A sign-out failure is ignored because
    // the password has already been changed successfully.
    await supabase.auth.signOut();

    return data;
}
