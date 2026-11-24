import GlobalSearch from './GlobalSearch';
import NotificationBell from './NotificationBell';
import UserMenu from './UserMenu';
import '../../../styles/TopBar.css';
import { useNavigate } from 'react-router';

interface TopBarProps {
    // Receives the function used to open the Create Task form.
    onCreateTask: () => void;
}

export default function TopBar({ onCreateTask }: TopBarProps) {
    // Provides navigation to other pages in the application.
    const navigate = useNavigate();

    return (
        <div className="topbar">
            {/* Provides a search function for finding tasks and other relevant items. */}
            <GlobalSearch />
            {/* Navigates to the page for importing and exporting application data. */}
            <button
                type="button"
                className="topbar-import-export"
                onClick={() => navigate('/import-export')}
            >
                Import / Export
            </button>
            {/* Calls the function received from the parent component to open the task form. */}
            <button type="button" className="topbar-create-task" onClick={onCreateTask}>
                Create Task
            </button>
            {/* Displays notifications and provides access to the notification panel. */}
            <NotificationBell />
            {/* Displays the current user's avatar and account menu. */}
            <UserMenu />
        </div>
    );
}
