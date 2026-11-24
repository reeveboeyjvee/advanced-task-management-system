import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../state/ToastContext';
import { useProfileState } from '../../../state/StateContext';

// Displays the user profile button and its dropdown menu.
export default function UserMenu() {
    // Track whether the dropdown menu is currently visible.
    const [isOpen, setIsOpen] = useState<boolean>(false);

    // Keep a reference to the menu container to detect clicks outside it.
    const menuRef = useRef<HTMLDivElement>(null);

    // Access navigation so users can move to other application pages.
    const navigate = useNavigate();

    // Access the logout function from AuthContext.
    const { logout } = useAuth();

    // Use toast messages to display the result of the logout operation.
    const { showToast } = useToast();

    // Retrieve the current user's profile and shared avatar colour and image URL.
    const { profile, avatarColor, avatarUrl } = useProfileState();

    // Generate initials from the user's display name for the default avatar.
    const initials =
        profile?.name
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

        // Use the calculated luminance to choose dark or light text for better contrast.
        const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
        return luminance > 0.55 ? '#17181d' : '#ffffff';
    }

    // Detect clicks outside the user menu.
    useEffect(() => {
        function handleOutsideClick(event: MouseEvent) {
            // Close the dropdown when the click target is outside the menu container.
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        }

        // Listen for mouse clicks across the document while the component is mounted.
        document.addEventListener('mousedown', handleOutsideClick);

        return () => {
            // Remove the event listener when the component unmounts to prevent unnecessary listeners.
            document.removeEventListener('mousedown', handleOutsideClick);
        };
    }, []);

    // Log out the current user and return to the login page.
    async function handleLogout() {
        try {
            // Wait for the authentication context to complete the logout operation.
            await logout();

            // Close the dropdown and notify the user after a successful logout.
            setIsOpen(false);
            showToast('Logged out successfully.', 'success');

            // Redirect the user to the login page.
            navigate('/login');
        } catch (error) {
            // Display the error returned by the logout operation.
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
                // Toggle the dropdown using the previous state.
                onClick={() => setIsOpen((currentState) => !currentState)}
                aria-label="User menu"
                aria-expanded={isOpen}
            >
                <span
                    className="profile-avatar"
                    style={{
                        // Use a transparent background when a profile picture is available.
                        backgroundColor: avatarUrl ? 'transparent' : avatarColor,
                        color: getAvatarTextColor(avatarColor),
                    }}
                >
                    {avatarUrl ? (
                        // Display the user's profile picture when its signed URL is available.
                        <img src={avatarUrl} alt="Profile" />
                    ) : (
                        // Display the user's initials when no profile picture is available.
                        initials
                    )}
                </span>
            </button>

            {isOpen && (
                <div className="dropdown-menu">
                    <button
                        type="button"
                        className="dropdown-item"
                        // Navigate to Settings when the user selects this menu item.
                        onClick={() => navigate('/settings')}
                    >
                        Settings
                    </button>
                    <button
                        type="button"
                        className="dropdown-item"
                        // Run the logout handler when the user selects Log Out.
                        onClick={handleLogout}
                    >
                        Log Out
                    </button>
                </div>
            )}
        </div>
    );
}
