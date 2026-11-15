import GlobalSearch from './GlobalSearch';
import NotificationBell from './NotificationBell';
import ThemeToggle from './ThemeToggle';
import UserMenu from './UserMenu';
import '../../../styles/TopBar.css';
import { useNavigate } from 'react-router';

interface TopBarProps {
    onCreateTask: () => void;
}

function TopBar({ onCreateTask }: TopBarProps) {
    const navigate = useNavigate();

    return (
        <div className="topbar">
            <GlobalSearch />
            <button type="button" className="topbar-import-export" onClick={() => navigate('/import-export')}>
                Import / Export
            </button>
            <button type="button" className="topbar-create-task" onClick={onCreateTask}>
                Create Task
            </button>
            <NotificationBell />
            <ThemeToggle />
            <UserMenu />
        </div>
    )
}

export default TopBar