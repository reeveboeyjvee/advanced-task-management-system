import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../state/ToastContext';
import { useProfileState } from '../../../state/StateContext';

// Displays the user profile button and its dropdown menu.
export default function UserMenu() {
    const [isOpen, setIsOpen] = useState<boolean>(false);

    const menuRef = useRef<HTMLDivElement>(null);
    const navigate = useNavigate();

    // Access the logout function from AuthContext.
    const { logout } = useAuth();
    const { showToast } = useToast();

    // Retrieve the current user's profile and shared avatar colour.
    const { profile, avatarColor } = useProfileState();

    // Generate initials from the user's display name.
    const initials = profile?.name
        ?.trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join('') || '?';

    // Calculate a readable text colour based on the avatar background.
    function getAvatarTextColor(hex: string): string {
        const red = parseInt(hex.slice(1, 3), 16);
        const green = parseInt(hex.slice(3, 5), 16);
        const blue = parseInt(hex.slice(5, 7), 16);
        const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
        return luminance > 0.55 ? '#17181d' : '#ffffff';
    }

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
                'error'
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
                <span
                    className="profile-avatar"
                    style={{
                        backgroundColor: avatarColor,
                        color: getAvatarTextColor(avatarColor)
                    }}
                >
                    {initials}
                </span>
            </button>

            {isOpen && (
                <div className="dropdown-menu">
                    <button 
                        type="button" 
                        className="dropdown-item"
                        onClick={() => navigate('/settings')}
                    >
                        Settings
                    </button>
                    <button type="button" className="dropdown-item" onClick={handleLogout}>
                        Log Out
                    </button>
                </div>
            )}
        </div>
    )
}