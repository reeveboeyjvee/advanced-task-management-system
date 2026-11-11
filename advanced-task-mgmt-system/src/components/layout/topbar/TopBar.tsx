import GlobalSearch from './GlobalSearch';
import NotificationBell from './NotificationBell';
import ThemeToggle from './ThemeToggle';
import UserMenu from './UserMenu';
import '../../../styles/TopBar.css';

interface TopBarProps {
    onCreateTask: () => void;
}

function TopBar({ onCreateTask }: TopBarProps) {
    return (
        <div className="topbar">
            <GlobalSearch />
            <button type="button" className="topbar-create-task" onClick={onCreateTask}>
                Create Task
            </button>
            <NotificationBell />
            <ThemeToggle />
            <UserMenu />
        </div>
    );
}

export default TopBar;
