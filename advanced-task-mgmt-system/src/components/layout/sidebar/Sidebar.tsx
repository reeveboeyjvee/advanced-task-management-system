import { useEffect, useState } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import NavLinks from './NavLinks';
import ProjectSwitcher from './ProjectSwitcher';
import '../../../styles/Sidebar.css';
import type { Project } from '../../../types/project';

interface SidebarProps {
    projects: Project[];
    isLoading: boolean;
}

// Browser storage key used to remember the sidebar's collapsed state.
const SIDEBAR_STORAGE_KEY = 'taskhub-sidebar-collapsed';

// Portrait phones only. Must match the portrait media query in Sidebar.css.
const MOBILE_PORTRAIT_QUERY = '(max-width: 600px) and (orientation: portrait)';

// Reads the saved sidebar state. Falls back to expanded if storage is unavailable.
function getInitialCollapsedState(): boolean {
    try {
        return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
        return false;
    }
}

// Returns true while the media query matches (updates on rotate/resize).
function useMediaQuery(query: string): boolean {
    const [matches, setMatches] = useState<boolean>(
        () => window.matchMedia(query).matches
    );

    useEffect(() => {
        const mediaQuery = window.matchMedia(query);
        const handleChange = () => setMatches(mediaQuery.matches);
        handleChange();
        mediaQuery.addEventListener('change', handleChange);
        return () => mediaQuery.removeEventListener('change', handleChange);
    }, [query]);

    return matches;
}

// Desktop, tablet and landscape phone: side sidebar that can collapse.
// Portrait phone: top bar with a dropdown menu.
function Sidebar({ projects, isLoading }: SidebarProps) {
    const isMobilePortrait = useMediaQuery(MOBILE_PORTRAIT_QUERY);

    // Saved side sidebar state (ignored on portrait phones).
    const [isCollapsed, setIsCollapsed] = useState<boolean>(getInitialCollapsedState);

    // Dropdown state for portrait phones. Always starts closed.
    const [isMobileOpen, setIsMobileOpen] = useState<boolean>(false);

    // Save the sidebar state whenever it changes.
    useEffect(() => {
        try {
            localStorage.setItem(SIDEBAR_STORAGE_KEY, String(isCollapsed));
        } catch {
            // Ignore storage errors (e.g. private browsing).
        }
    }, [isCollapsed]);

    // Close the dropdown when leaving the portrait phone layout.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (!isMobilePortrait) setIsMobileOpen(false);
    }, [isMobilePortrait]);

    // Close the dropdown with the Escape key.
    useEffect(() => {
        if (!isMobileOpen) return;
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setIsMobileOpen(false);
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [isMobileOpen]);

    function toggleSidebar() {
        if (isMobilePortrait) {
            setIsMobileOpen((current) => !current);
        } else {
            setIsCollapsed((current) => !current);
        }
    }

    // Close the dropdown after tapping a navigation link.
    function handleContentClick(event: MouseEvent<HTMLDivElement>) {
        if (isMobilePortrait && (event.target as HTMLElement).closest('a')) {
            setIsMobileOpen(false);
        }
    }

    // Labels always show on portrait phones, so "collapsed" never applies there.
    const showCollapsed = isCollapsed && !isMobilePortrait;
    const isExpanded = isMobilePortrait ? isMobileOpen : !isCollapsed;

    let toggleLabel: string;
    let toggleIcon: ReactNode;
    if (isMobilePortrait) {
        toggleLabel = isMobileOpen ? 'Close menu' : 'Open menu';
        toggleIcon = (
            <span className={isMobileOpen ? 'chevron-up' : 'chevron-down'}>»</span>
        );
    } else {
        toggleLabel = isCollapsed ? 'Expand sidebar' : 'Collapse sidebar';
        toggleIcon = isCollapsed ? '»' : '«';
    }

    return (
        <aside className={`sidebar${showCollapsed ? ' collapsed' : ''}`}>
            <div className="sidebar-brand">
                {!showCollapsed && <h2>📋 TaskHub</h2>}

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

            {/* Dropdown panel on portrait phones; layout-neutral everywhere else. */}
            <div
                className={`sidebar-content${isMobilePortrait && isMobileOpen ? ' open' : ''}`}
                onClick={handleContentClick}
            >
                {!showCollapsed && <ProjectSwitcher projects={projects} isLoading={isLoading} />}
                <NavLinks isCollapsed={showCollapsed} />
            </div>
        </aside>
    )
}

export default Sidebar