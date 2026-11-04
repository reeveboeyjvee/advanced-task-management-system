import { NavLink } from 'react-router'

// Displays the application's navigation links.
// Hides navigation labels and section headings when collapsed.
function NavLinks({ isCollapsed }: { isCollapsed: boolean }) {
    return (
        <>
            {/* Workspace navigation section */}
            <nav className="sidebar-navigation">

                {/* Displays the section heading only when expanded */}
                {!isCollapsed && (
                    <h3 className="sidebar-heading">WORKSPACE</h3>
                )}

                <ul>
                    <li>
                        {/* Opens the dashboard homepage */}
                        <NavLink
                            to="/"
                            end
                            title="Dashboard"
                            className={({ isActive }) => isActive ? "active" : ""}
                        >
                            <span className="nav-icon">◧</span>
                            {!isCollapsed && <span className="nav-label">Dashboard</span>}
                        </NavLink>
                    </li>

                    <li>
                        {/* Opens the user's task list */}
                        <NavLink
                            to="/tasks"
                            title="My Tasks"
                            className={({ isActive }) => isActive ? "active" : ""}
                        >
                            <span className="nav-icon">☑</span>
                            {!isCollapsed && <span className="nav-label">List</span>}
                        </NavLink>
                    </li>

                    <li>
                        {/* Opens the Kanban board view */}
                        <NavLink
                            to="/board"
                            title="Board"
                            className={({ isActive }) => isActive ? "active" : ""}
                        >
                            <span className="nav-icon">▦</span>
                            {!isCollapsed && <span className="nav-label">Board</span>}
                        </NavLink>
                    </li>

                    <li>
                        {/* Opens the calendar view */}
                        <NavLink
                            to="/calendar"
                            title="Calendar"
                            className={({ isActive }) => isActive ? "active" : ""}
                        >
                            <span className="nav-icon">▦</span>
                            {!isCollapsed && <span className="nav-label">Calendar</span>}
                        </NavLink>
                    </li>

                    <li>
                        {/* Opens the timeline view */}
                        <NavLink
                            to="/timeline"
                            title="Timeline"
                            className={({ isActive }) => isActive ? "active" : ""}
                        >
                            <span className="nav-icon">▤</span>
                            {!isCollapsed && <span className="nav-label">Timeline</span>}
                        </NavLink>
                    </li>
                </ul>
            </nav>

            {/* Organization navigation section */}
            <nav className="sidebar-navigation">

                {/* Displays the section heading only when expanded */}
                {!isCollapsed && (
                    <h3 className="sidebar-heading">ORGANIZATION</h3>
                )}

                <ul>
                    <li>
                        {/* Opens the projects page */}
                        <NavLink
                            to="/projects"
                            title="Projects"
                            className={({ isActive }) => isActive ? "active" : ""}
                        >
                            <span className="nav-icon">◈</span>
                            {!isCollapsed && <span className="nav-label">Projects</span>}
                        </NavLink>
                    </li>

                    <li>
                        {/* Opens the team page */}
                        <NavLink
                            to="/team"
                            title="Team"
                            className={({ isActive }) => isActive ? "active" : ""}
                        >
                            <span className="nav-icon">♙</span>
                            {!isCollapsed && <span className="nav-label">Team</span>}
                        </NavLink>
                    </li>
                </ul>
            </nav>
        </>
    )
}

export default NavLinks