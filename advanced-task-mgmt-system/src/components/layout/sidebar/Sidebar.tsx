import { useEffect, useState } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import NavLinks from './NavLinks';
import '../../../styles/Sidebar.css';
import appicon from '../../../assets/images/appicon.png';

// Browser storage key used to remember whether the sidebar is collapsed.
const SIDEBAR_STORAGE_KEY = 'taskhub-sidebar-collapsed';

// Match portrait phones only.
// This query must stay consistent with the portrait media query in Sidebar.css.
const MOBILE_PORTRAIT_QUERY = '(max-width: 600px) and (orientation: portrait)';

// Read the previously saved sidebar state from browser storage.
// Return false if the value is missing or browser storage is unavailable.
function getInitialCollapsedState(): boolean {
    try {
        return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
        // Use the expanded layout if browser storage cannot be accessed.
        return false;
    }
}

// Check whether a CSS media query currently matches the browser window.
// The returned value is updated whenever the screen size or orientation changes.
function useMediaQuery(query: string): boolean {
    // Get the initial result of the media query when the hook is first used.
    const [matches, setMatches] = useState<boolean>(() => window.matchMedia(query).matches);

    useEffect(() => {
        // Create a media query object to monitor the current browser window.
        const mediaQuery = window.matchMedia(query);

        // Update React state whenever the media query result changes.
        const handleChange = () => setMatches(mediaQuery.matches);

        // Check the current result and listen for future changes.
        handleChange();
        mediaQuery.addEventListener('change', handleChange);

        // Remove the event listener when the query changes or the component unmounts.
        return () => mediaQuery.removeEventListener('change', handleChange);
    }, [query]);

    return matches;
}

// Desktop, tablet and landscape phone use a sidebar that can be collapsed.
// Portrait phones display a top bar with a dropdown navigation menu.
export default function Sidebar() {
    // Determine whether the browser currently matches the portrait phone layout.
    const isMobilePortrait = useMediaQuery(MOBILE_PORTRAIT_QUERY);

    // Store the collapsed state for larger screens.
    // The initial value is loaded from browser storage.
    const [isCollapsed, setIsCollapsed] = useState<boolean>(getInitialCollapsedState);

    // Track whether the navigation dropdown is open on portrait phones.
    // It always starts closed when the component is mounted.
    const [isMobileOpen, setIsMobileOpen] = useState<boolean>(false);

    // Save the collapsed state whenever the user changes it.
    useEffect(() => {
        try {
            localStorage.setItem(SIDEBAR_STORAGE_KEY, String(isCollapsed));
        } catch {
            // Ignore storage errors, such as when browser storage is unavailable.
        }
    }, [isCollapsed]);

    // Close the mobile dropdown when switching away from the portrait phone layout.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (!isMobilePortrait) setIsMobileOpen(false);
    }, [isMobilePortrait]);

    // Listen for the Escape key while the mobile navigation dropdown is open.
    useEffect(() => {
        // No keyboard listener is needed when the dropdown is already closed.
        if (!isMobileOpen) return;

        const handleKeyDown = (event: KeyboardEvent) => {
            // Close the dropdown when the user presses Escape.
            if (event.key === 'Escape') setIsMobileOpen(false);
        };

        document.addEventListener('keydown', handleKeyDown);

        // Remove the keyboard listener when the dropdown closes or the component unmounts.
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [isMobileOpen]);

    // Toggle the appropriate navigation control based on the current screen layout.
    function toggleSidebar() {
        if (isMobilePortrait) {
            // Open or close the dropdown on portrait phones.
            setIsMobileOpen((current) => !current);
        } else {
            // Collapse or expand the sidebar on other screen layouts.
            setIsCollapsed((current) => !current);
        }
    }

    // Close the mobile dropdown after the user selects a navigation link.
    function handleContentClick(event: MouseEvent<HTMLDivElement>) {
        // Check whether the clicked element is a link or one of its child elements.
        if (isMobilePortrait && (event.target as HTMLElement).closest('a')) {
            setIsMobileOpen(false);
        }
    }

    // Apply the collapsed layout only outside portrait phone screens.
    // The portrait phone layout always displays navigation labels when its menu is open.
    const showCollapsed = isCollapsed && !isMobilePortrait;

    // Determine whether the navigation is currently expanded.
    const isExpanded = isMobilePortrait ? isMobileOpen : !isCollapsed;

    // Set the button's accessible label and icon according to the current layout.
    let toggleLabel: string;
    let toggleIcon: ReactNode;

    if (isMobilePortrait) {
        // Use menu-specific labels and icons on portrait phones.
        toggleLabel = isMobileOpen ? 'Close menu' : 'Open menu';
        toggleIcon = <span className={isMobileOpen ? 'chevron-up' : 'chevron-down'}>»</span>;
    } else {
        // Use collapse and expand labels on larger screens.
        toggleLabel = isCollapsed ? 'Expand sidebar' : 'Collapse sidebar';
        toggleIcon = isCollapsed ? '»' : '«';
    }

    return (
        <aside className={`sidebar${showCollapsed ? ' collapsed' : ''}`}>
            <div className="sidebar-brand">
                {!showCollapsed && (
                    <div className="sidebar-brand-title">
                        <img src={appicon} alt="TaskHub Logo" className="sidebar-brand-logo" />
                        <h2>TaskHub</h2>
                    </div>
                )}

                <button
                    type="button"
                    className="sidebar-toggle"
                    onClick={toggleSidebar}
                    aria-label={toggleLabel}
                    title={toggleLabel}
                    aria-expanded={isExpanded}
                >
                    {toggleIcon}
                </button>
            </div>

            {/* Show a dropdown panel on portrait phones and the normal sidebar elsewhere. */}
            <div
                className={`sidebar-content${isMobilePortrait && isMobileOpen ? ' open' : ''}`}
                onClick={handleContentClick}
            >
                <NavLinks isCollapsed={showCollapsed} />
            </div>
        </aside>
    );
}
