import { useState } from 'react'
import NavLinks from './NavLinks'
import ProjectSwitcher from './ProjectSwitcher'
import '../../../styles/Sidebar.css'

// Displays the application's main navigation options.
// Allows users to collapse and expand the sidebar.
function Sidebar() {
    const [isCollapsed, setIsCollapsed] = useState<boolean>(false)

    // Toggles between expanded and collapsed sidebar states.
    function toggleSidebar() {
        setIsCollapsed((currentState) => !currentState)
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
            {!isCollapsed && <ProjectSwitcher />}

            {/* Passes the collapsed state to the navigation component */}
            <NavLinks isCollapsed={isCollapsed} />

        </aside>
    )
}

export default Sidebar