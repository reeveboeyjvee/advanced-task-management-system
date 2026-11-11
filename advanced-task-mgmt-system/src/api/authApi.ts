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
    if (error) {
        throw error;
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
    return data;
}
