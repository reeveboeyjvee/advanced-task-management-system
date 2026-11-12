import { useEffect, useState } from 'react';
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

// Reads the saved sidebar state. Falls back to expanded if nothing is saved
// or if browser storage is unavailable.
function getInitialCollapsedState(): boolean {
    try {
        return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
        return false;
    }
}

// Displays the application's main navigation options.
// Allows users to collapse and expand the sidebar.
function Sidebar({ projects, isLoading }: SidebarProps) {
    // Start from the saved state so the sidebar doesn't flash open after a reload.
    const [isCollapsed, setIsCollapsed] = useState<boolean>(getInitialCollapsedState);

    // Save the sidebar state whenever it changes.
    useEffect(() => {
        try {
            localStorage.setItem(SIDEBAR_STORAGE_KEY, String(isCollapsed));
        } catch {
            // Ignore storage errors (e.g. private browsing) so the sidebar still works.
        }
    }, [isCollapsed]);

    // Toggles between expanded and collapsed sidebar states.
    function toggleSidebar() {
        setIsCollapsed((currentState) => !currentState);
    }

    return (
        <aside className={`sidebar ${isCollapsed ? 'collapsed' : ''}`}>
            {/* Sidebar header containing the application name and toggle button */}
            <div className="sidebar-brand">
                {!isCollapsed && <h2>📋 TaskHub</h2>}

                <button
                    type="button"
                    className="sidebar-toggle"
                    onClick={toggleSidebar}
                    aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                    title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                >
                    {isCollapsed ? '»' : '«'}
                </button>
            </div>

            {/* Displays the project switcher only when the sidebar is expanded */}
            {!isCollapsed && <ProjectSwitcher projects={projects} isLoading={isLoading} />}

            {/* Passes the collapsed state to the navigation component */}
            <NavLinks isCollapsed={isCollapsed} />
        </aside>
    )
}

export default Sidebar