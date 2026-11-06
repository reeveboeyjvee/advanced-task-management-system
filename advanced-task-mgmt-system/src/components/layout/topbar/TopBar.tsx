import GlobalSearch from './GlobalSearch';
import NotificationBell from './NotificationBell';
import ThemeToggle from './ThemeToggle';
import '../../../styles/TopBar.css';
import UserMenu from './UserMenu';

// Combines the individual components into one top navigation bar.
function TopBar() {
    return (
        <div className="topbar">
            <GlobalSearch />
            <NotificationBell />
            <ThemeToggle />
            <UserMenu />
        </div>
    );
}

export default TopBar;
