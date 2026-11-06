import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../state/ToastContext';

// Displays the user profile button and its dropdown menu.
function UserMenu() {
    const [isOpen, setIsOpen] = useState<boolean>(false);

    const menuRef = useRef<HTMLDivElement>(null);
    const navigate = useNavigate();

    // Access the logout function from AuthContext.
    const { logout } = useAuth();
    const { showToast } = useToast();

    // Detect clicks outside the user menu.
    useEffect(() => {
        function handleOutsideClick(event: MouseEvent) {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        }

        document.addEventListener('mousedown', handleOutsideClick);

        return () => {
            document.removeEventListener('mousedown', handleOutsideClick);
        };
    }, []);

    // Log out the current user and return to the login page.
    async function handleLogout() {
        try {
            await logout();
            setIsOpen(false);
            showToast('Logged out successfully.', 'success');
            navigate('/login');
        } catch (error) {
            showToast(
                error instanceof Error ? error.message : 'Unable to log out. Please try again.',
                'error',
            );
        }
    }

    return (
        <div className="user-menu" ref={menuRef}>
            <button
                type="button"
                className="profile-button"
                onClick={() => setIsOpen((currentState) => !currentState)}
                aria-label="User menu"
                aria-expanded={isOpen}
            >
                <span className="profile-avatar">👤</span>
            </button>

            {isOpen && (
                <div className="dropdown-menu">
                    <button type="button" className="dropdown-item">
                        Profile
                    </button>
                    <button type="button" className="dropdown-item">
                        Settings
                    </button>
                    <button type="button" className="dropdown-item" onClick={handleLogout}>
                        Log Out
                    </button>
                </div>
            )}
        </div>
    );
}

export default UserMenu;
