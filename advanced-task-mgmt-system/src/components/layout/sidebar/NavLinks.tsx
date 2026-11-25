import { NavLink, useSearchParams } from 'react-router';
import dashboardIcon from '../../../assets/images/dashboard.png';
import todoIcon from '../../../assets/images/todo.png';
import kanbanIcon from '../../../assets/images/kanban.png';
import calendarIcon from '../../../assets/images/calendar.png';
import timelineIcon from '../../../assets/images/timeline.png';
import projectsIcon from '../../../assets/images/projects.png';
import teamsIcon from '../../../assets/images/teams.png';
import clockIcon from '../../../assets/images/clock.png';

// Displays the application's navigation links.
// Hides navigation labels and section headings when collapsed.
function NavLinks({ isCollapsed }: { isCollapsed: boolean }) {
    const [searchParams] = useSearchParams();

    // Keep the selected project when switching between pages.
    const currentQuery = searchParams.toString();

    return (
        <div>
            {/* Workspace navigation section */}
            <nav className="sidebar-navigation">
                {/* Displays the section heading only when expanded */}
                {!isCollapsed && <h3 className="sidebar-heading">WORKSPACE</h3>}
                <ul>
                    <li>
                        {/* Opens the dashboard homepage */}
                        <NavLink
                            to={currentQuery ? `/?${currentQuery}` : '/'}
                            end
                            title="Dashboard"
                            className={({ isActive }) => (isActive ? 'active' : '')}
                        >
                            <img src={dashboardIcon} alt="dashboard" className="nav-icon" />
                            {!isCollapsed && <span className="nav-label">Dashboard</span>}
                        </NavLink>
                    </li>
                    <li>
                        {/* Opens the user's task list */}
                        <NavLink
                            to={currentQuery ? `/tasks?${currentQuery}` : '/tasks'}
                            title="Tasks List"
                            className={({ isActive }) => (isActive ? 'active' : '')}
                        >
                            <img src={todoIcon} alt="todo" className="nav-icon" />
                            {!isCollapsed && <span className="nav-label">List</span>}
                        </NavLink>
                    </li>
                    <li>
                        {/* Opens the Kanban board view */}
                        <NavLink
                            to={currentQuery ? `/board?${currentQuery}` : '/board'}
                            title="Board"
                            className={({ isActive }) => (isActive ? 'active' : '')}
                        >
                            <img src={kanbanIcon} alt="board" className="nav-icon" />
                            {!isCollapsed && <span className="nav-label">Board</span>}
                        </NavLink>
                    </li>
                    <li>
                        {/* Opens the calendar view */}
                        <NavLink
                            to={currentQuery ? `/calendar?${currentQuery}` : '/calendar'}
                            title="Calendar"
                            className={({ isActive }) => (isActive ? 'active' : '')}
                        >
                            <img src={calendarIcon} alt="calendar" className="nav-icon" />
                            {!isCollapsed && <span className="nav-label">Calendar</span>}
                        </NavLink>
                    </li>
                    <li>
                        {/* Opens the timeline view */}
                        <NavLink
                            to={currentQuery ? `/timeline?${currentQuery}` : '/timeline'}
                            title="Timeline"
                            className={({ isActive }) => (isActive ? 'active' : '')}
                        >
                            <img src={timelineIcon} alt="timeline" className="nav-icon" />
                            {!isCollapsed && <span className="nav-label">Timeline</span>}
                        </NavLink>
                    </li>
                </ul>
            </nav>

            {/* Organization navigation section */}
            <nav className="sidebar-navigation">
                {/* Displays the section heading only when expanded */}
                {!isCollapsed && <h3 className="sidebar-heading">ORGANIZATION</h3>}
                <ul>
                    <li>
                        {/* Opens the projects page */}
                        <NavLink
                            to="/projects"
                            title="Projects"
                            className={({ isActive }) => (isActive ? 'active' : '')}
                        >
                            <img src={projectsIcon} alt="project" className="nav-icon" />
                            {!isCollapsed && <span className="nav-label">Projects</span>}
                        </NavLink>
                    </li>

                    <li>
                        {/* Opens the team page */}
                        <NavLink
                            to="/team"
                            title="Team"
                            className={({ isActive }) => (isActive ? 'active' : '')}
                        >
                            <img src={teamsIcon} alt="teams" className="nav-icon" />
                            {!isCollapsed && <span className="nav-label">Team</span>}
                        </NavLink>
                    </li>
                </ul>
            </nav>

            {/* History navigation section */}
            <nav className="sidebar-navigation">
                {/* Hide the section heading when the sidebar is collapsed */}
                {!isCollapsed && <h3 className="sidebar-heading">HISTORY</h3>}
                <ul>
                    <li>
                        {/* Opens the workspace audit history page */}
                        <NavLink
                            to="/history"
                            title="Audit History"
                            className={({ isActive }) => (isActive ? 'active' : '')}
                        >
                            <img
                                src={clockIcon}
                                alt="audit-history-clock-time"
                                className="nav-icon"
                            />
                            {!isCollapsed && <span className="nav-label">Audit History</span>}
                        </NavLink>
                    </li>
                </ul>
            </nav>
        </div>
    );
}

export default NavLinks;
