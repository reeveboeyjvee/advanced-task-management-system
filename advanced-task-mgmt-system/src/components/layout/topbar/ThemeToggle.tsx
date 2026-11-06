import { useTheme } from '../../../state/ThemeContext';

// Controls the application's light and dark themes.
function ThemeToggle() {
    // Get the shared theme state and switching function.
    const { theme, toggleTheme } = useTheme();

    return (
        <div className="theme-toggle">
            <button
                type="button"
                onClick={toggleTheme}
                aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
                title={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
            >
                {theme === 'light' ? '🌙' : '☀️'}
            </button>
        </div>
    );
}

export default ThemeToggle;
