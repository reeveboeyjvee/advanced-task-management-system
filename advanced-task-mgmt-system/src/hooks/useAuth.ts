import { useContext } from 'react';
import { AuthContext } from '../state/AuthContext';
import type { AuthContextType } from '../state/AuthContext';

// Provides access to authentication information and functions.
export function useAuth(): AuthContextType {
    const context = useContext(AuthContext);

    // Ensure the hook is used inside AuthProvider.
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }

    return context;
}
