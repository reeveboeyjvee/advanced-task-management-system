import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { supabase } from '../api/supabase';
import { useAuth } from '../hooks/useAuth';
import { useToast } from './ToastContext';

// Define the two theme options supported by the application.
type Theme = 'light' | 'dark';

// Define the theme information and functions available to consuming components.
interface ThemeContextType {
    theme: Theme;
    toggleTheme: () => void;
    setTheme: (theme: Theme) => void;
    themeSaveStatus: 'idle' | 'saving' | 'saved' | 'error';
}

// Create a context to share theme settings across the application.
const ThemeContext = createContext<ThemeContextType | null>(null);

// Provide theme settings and related functions to all child components.
export function ThemeProvider({ children }: { children: ReactNode }) {
    // Get the current authenticated user and check whether authentication is still loading.
    const { user, isLoading: authLoading } = useAuth();
    const { showToast } = useToast();

    // Store the theme currently displayed in the application.
    const [theme, setThemeState] = useState<Theme>('light');

    // Keep track of the latest theme without waiting for a React re-render.
    const themeRef = useRef<Theme>('light');

    // Remember the last theme that was successfully saved to the database.
    // This value is used to restore the theme if a save operation fails.
    const savedThemeRef = useRef<Theme>('light');

    // Track theme update versions so older requests cannot overwrite newer selections.
    const themeUpdateVersion = useRef(0);

    // Keep database save operations in order to prevent rapid updates from completing out of sequence.
    const saveQueue = useRef<Promise<void>>(Promise.resolve());

    // Track whether the saved theme preference is still being loaded.
    const [isThemeLoading, setIsThemeLoading] = useState<boolean>(true);

    // Track the current status of saving the theme preference.
    const [themeSaveStatus, setThemeSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>(
        'idle',
    );

    // Load the user's saved theme after authentication has finished loading.
    useEffect(() => {
        // Wait until the authentication state is available before loading the theme.
        if (authLoading) return;

        // Identify whether this effect is still active.
        // This prevents an outdated request from updating the component after cleanup.
        let isActive = true;

        async function loadTheme() {
            // Guests do not have a database theme preference, so use browser storage instead.
            if (!user) {
                const storedTheme = localStorage.getItem('taskhub-theme');
                const guestTheme: Theme = storedTheme === 'dark' ? 'dark' : 'light';

                // Synchronise the theme references and React state with the stored preference.
                themeRef.current = guestTheme;
                savedThemeRef.current = guestTheme;
                setThemeState(guestTheme);
                setIsThemeLoading(false);
                setThemeSaveStatus('idle');
                return;
            }

            // Indicate that the authenticated user's saved theme is being retrieved.
            setIsThemeLoading(true);

            // Record the current update version to detect whether a newer theme selection occurs.
            const updateVersionAtStart = themeUpdateVersion.current;

            try {
                // Retrieve the saved theme preference for the currently authenticated user.
                const { data, error } = await supabase
                    .from('users')
                    .select('theme')
                    .eq('id', user.id)
                    .single();

                if (error) throw error;

                // Ignore the result if the effect has been cleaned up or a newer update has started.
                if (!isActive || themeUpdateVersion.current !== updateVersionAtStart) return;

                // Use the saved preference, falling back to light mode for an unexpected value.
                const savedTheme: Theme = data.theme === 'dark' ? 'dark' : 'light';

                // Update the current and saved theme references, as well as the React state.
                themeRef.current = savedTheme;
                savedThemeRef.current = savedTheme;
                setThemeState(savedTheme);

                // Keep the browser's stored preference in sync with the database.
                localStorage.setItem('taskhub-theme', savedTheme);
            } catch (error) {
                // Only apply the fallback if this request is still relevant.
                if (isActive && themeUpdateVersion.current === updateVersionAtStart) {
                    console.error('Unable to load user theme:', error);

                    // Use light mode as the fallback when the saved preference cannot be loaded.
                    themeRef.current = 'light';
                    savedThemeRef.current = 'light';
                    setThemeState('light');
                    localStorage.setItem('taskhub-theme', 'light');
                }
            } finally {
                // Stop the loading state when the active request has finished.
                if (isActive) setIsThemeLoading(false);
            }
        }

        loadTheme();

        // Mark this effect as inactive when its dependencies change or the provider unmounts.
        return () => {
            isActive = false;
        };
    }, [user, authLoading]);

    // Apply the selected theme to the document after the initial theme has finished loading.
    useEffect(() => {
        if (isThemeLoading) return;

        // Set the theme attribute on the root HTML element so application styles can respond to it.
        document.documentElement.setAttribute('data-theme', theme);

        // Save the selected theme in browser storage for future visits.
        localStorage.setItem('taskhub-theme', theme);
    }, [theme, isThemeLoading]);

    // Update the displayed theme immediately and save the preference to Supabase when authenticated.
    function updateTheme(newTheme: Theme) {
        // Give this update a version number so outdated requests can be identified.
        const updateVersion = ++themeUpdateVersion.current;
        const userId = user?.id;

        // Update the interface immediately instead of waiting for the database response.
        themeRef.current = newTheme;
        setThemeState(newTheme);

        // Guests only need browser storage, so no database update is required.
        if (!userId) {
            setThemeSaveStatus('idle');
            return;
        }

        // Indicate that the theme preference is currently being saved.
        setThemeSaveStatus('saving');

        // Add this database update to the save queue so updates are processed in order.
        saveQueue.current = saveQueue.current
            .then(async () => {
                // Save the selected theme for the authenticated user.
                const { error } = await supabase
                    .from('users')
                    .update({ theme: newTheme }, { count: 'exact' })
                    .eq('id', userId)
                    .select('theme')
                    .single();

                if (error) throw error;

                // Remember this theme because the database update completed successfully.
                savedThemeRef.current = newTheme;

                // Only update the save status if this is still the latest theme selection.
                if (themeUpdateVersion.current === updateVersion) {
                    setThemeSaveStatus('saved');
                }
            })
            .catch((error: unknown) => {
                console.error('Unable to save user theme:', error);

                // Only roll back the theme if no newer selection has been made.
                if (themeUpdateVersion.current === updateVersion) {
                    // Restore the last successfully saved theme when the update fails.
                    themeRef.current = savedThemeRef.current;
                    setThemeState(savedThemeRef.current);
                    setThemeSaveStatus('error');

                    // Inform the user that their theme preference could not be saved.
                    showToast("Theme couldn't be saved.", 'error');
                }
            });
    }

    // Switch between light and dark mode based on the currently selected theme.
    function toggleTheme() {
        updateTheme(themeRef.current === 'light' ? 'dark' : 'light');
    }

    // Allow components to select a specific theme directly.
    function setTheme(newTheme: Theme) {
        updateTheme(newTheme);
    }

    return (
        <ThemeContext.Provider value={{ theme, toggleTheme, setTheme, themeSaveStatus }}>
            {children}
        </ThemeContext.Provider>
    );
}

// Custom hook that allows components to access the shared theme settings.
 // eslint-disable-next-line react-refresh/only-export-components
export function useTheme(): ThemeContextType {
    const context = useContext(ThemeContext);

    // Prevent the hook from being used outside the ThemeProvider.
    if (!context) {
        throw new Error('useTheme must be used within a ThemeProvider');
    }

    return context;
}
