import { createContext, useEffect, useState, type ReactNode } from 'react';
import type { User, Session } from '@supabase/supabase-js';
import { supabase } from '../api/supabase';

// Reuse the authentication functions already created in authApi.ts.
import { loginUser, logoutUser } from '../api/authApi';

// Define the information and functions that authentication components can access.
export interface AuthContextType {
    user: User | null;
    session: Session | null;
    isLoading: boolean;
    login: (email: string, password: string) => Promise<void>;
    logout: () => Promise<void>;
}

// Create a context to share authentication information across the application.
// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext<AuthContextType | null>(null);

// AuthProvider makes authentication information available to its child components.
export function AuthProvider({ children }: { children: ReactNode }) {
    // Store the currently logged-in user. Null means nobody is logged in.
    const [user, setUser] = useState<User | null>(null);

    // Store the current Supabase authentication session.
    const [session, setSession] = useState<Session | null>(null);

    // Track whether the application is still checking the user's session.
    const [isLoading, setIsLoading] = useState<boolean>(true);

    useEffect(() => {
        // Check whether the user already has an active session when the app starts.
        async function loadSession() {
            const { data, error } = await supabase.auth.getSession(); // Retrieves the existing session.
            if (error) {
                console.error('Unable to retrieve session:', error.message);
            }
            // Update the user and session using the information returned by Supabase.
            setSession(data.session);
            setUser(data.session?.user ?? null);
            setIsLoading(false);
        }
        loadSession();

        // Listen for login, logout and other authentication changes.
        const {
            data: { subscription },
        } =
            // Listens for login and logout events.
            supabase.auth.onAuthStateChange((_event, newSession) => {
                // Keep React state synchronized with Supabase authentication.
                setSession(newSession);
                setUser(newSession?.user ?? null);
                setIsLoading(false);
            });

        // Unsubscribe when the provider is removed to avoid unnecessary listeners.
        return () => {
            subscription.unsubscribe();
        };
    }, []);

    // Handles login by reusing the login function from authApi.ts.
    async function login(email: string, password: string): Promise<void> {
        await loginUser(email, password);
        // Supabase's authentication listener updates user and session.
    }

    // Handles logout by reusing the logout function from authApi.ts.
    async function logout(): Promise<void> {
        await logoutUser();
        // Supabase's authentication listener updates user and session.
    }

    // Share authentication information with all components inside this provider.
    return (
        <AuthContext.Provider value={{ user, session, isLoading, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
}
