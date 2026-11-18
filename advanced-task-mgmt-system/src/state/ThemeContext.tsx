import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { supabase } from '../api/supabase';
import { useAuth } from '../hooks/useAuth';
import { useToast } from './ToastContext';

// Define the available theme options.
type Theme = 'light' | 'dark';

// Define the information and functions that components can access.
interface ThemeContextType {
    theme: Theme;
    toggleTheme: () => void;
    setTheme: (theme: Theme) => void;
    themeSaveStatus: 'idle' | 'saving' | 'saved' | 'error';
}

// Create a context to share theme information across the application.
const ThemeContext = createContext<ThemeContextType | null>(null);

// ThemeProvider makes the selected theme available to child components.
export function ThemeProvider({ children }: { children: ReactNode }) {
    // Get the authenticated user and authentication loading state.
    const { user, isLoading: authLoading } = useAuth();
    const { showToast } = useToast();

    // Store the currently selected theme.
    const [theme, setThemeState] = useState<Theme>('light');
    const themeRef = useRef<Theme>('light');
    const savedThemeRef = useRef<Theme>('light');
    const themeUpdateVersion = useRef(0);
    const saveQueue = useRef<Promise<void>>(Promise.resolve());

    // Track whether the user's theme is being loaded.
    const [isThemeLoading, setIsThemeLoading] = useState<boolean>(true);

    // Track the theme preference saving status.
    const [themeSaveStatus, setThemeSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

    // Load the user's saved theme from Supabase.
    useEffect(() => {
        if (authLoading) return;

        let isActive = true;

        async function loadTheme() {
            if (!user) {
                const storedTheme = localStorage.getItem('taskhub-theme');
                const guestTheme: Theme = storedTheme === 'dark' ? 'dark' : 'light';
                themeRef.current = guestTheme;
                savedThemeRef.current = guestTheme;
                setThemeState(guestTheme);
                setIsThemeLoading(false);
                setThemeSaveStatus('idle');
                return;
            }

            setIsThemeLoading(true);

            const updateVersionAtStart = themeUpdateVersion.current;
            try {
                const { data, error } = await supabase
                    .from('users')
                    .select('theme')
                    .eq('id', user.id)
                    .single();

                if (error) throw error;
                if (!isActive || themeUpdateVersion.current !== updateVersionAtStart) return;

                const savedTheme: Theme = data.theme === 'dark' ? 'dark' : 'light';
                themeRef.current = savedTheme;
                savedThemeRef.current = savedTheme;
                setThemeState(savedTheme);
                localStorage.setItem('taskhub-theme', savedTheme);
            } catch (error) {
                if (isActive && themeUpdateVersion.current === updateVersionAtStart) {
                    console.error('Unable to load user theme:', error);
                    themeRef.current = 'light';
                    savedThemeRef.current = 'light';
                    setThemeState('light');
                    localStorage.setItem('taskhub-theme', 'light');
                }
            } finally {
                if (isActive) setIsThemeLoading(false);
            }
        }

        loadTheme();

        return () => {
            isActive = false;
        };
    }, [user, authLoading]);

    // Apply the selected theme to the entire application.
    useEffect(() => {
        if (isThemeLoading) return;

        document.documentElement.setAttribute('data-theme', theme);

        // Save the selected theme in browser storage.
        localStorage.setItem('taskhub-theme', theme);
    }, [theme, isThemeLoading]);

    // Apply a preference immediately and persist updates in order.
    function updateTheme(newTheme: Theme) {
        const updateVersion = ++themeUpdateVersion.current;
        const userId = user?.id;

        themeRef.current = newTheme;
        setThemeState(newTheme);

        if (!userId) {
            setThemeSaveStatus('idle');
            return;
        }

        setThemeSaveStatus('saving');

        saveQueue.current = saveQueue.current
            .then(async () => {
                const { error } = await supabase
                    .from('users')
                    .update({ theme: newTheme }, { count: 'exact' })
                    .eq('id', userId)
                    .select('theme')
                    .single();

                if (error) throw error;

                savedThemeRef.current = newTheme;

                if (themeUpdateVersion.current === updateVersion) {
                    setThemeSaveStatus('saved');
                }
            })
            .catch((error: unknown) => {
                console.error('Unable to save user theme:', error);

                if (themeUpdateVersion.current === updateVersion) {
                    themeRef.current = savedThemeRef.current;
                    setThemeState(savedThemeRef.current);
                    setThemeSaveStatus('error');

                    showToast(
                        "Theme couldn't be saved.",
                        'error'
                    );
                }
            });
    }

    // Change between light and dark themes.
    function toggleTheme() {
        updateTheme(themeRef.current === 'light' ? 'dark' : 'light');
    }

    // Allow components to select a specific theme.
    function setTheme(newTheme: Theme) {
        updateTheme(newTheme);
    }

    return (
        <ThemeContext.Provider value={{ theme, toggleTheme, setTheme, themeSaveStatus }}>
            {children}
        </ThemeContext.Provider>
    );
}

// Allows components to access theme information without importing the context directly.
// eslint-disable-next-line react-refresh/only-export-components
export function useTheme(): ThemeContextType {
    const context = useContext(ThemeContext);
    // Prevent accidental use outside ThemeProvider.
    if (!context) {
        throw new Error('useTheme must be used within a ThemeProvider');
    }
    return context;
}