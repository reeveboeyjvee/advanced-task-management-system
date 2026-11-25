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

    // Used to move focus into the menu when it opens, and back to the button when it closes.
    const profileButtonRef = useRef<HTMLButtonElement>(null);
    const firstItemRef = useRef<HTMLButtonElement>(null);
    const lastItemRef = useRef<HTMLButtonElement>(null);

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

    // When the menu opens: focus "Settings", and let ESC close the menu.
    useEffect(() => {
        if (!isOpen) return;

        // Move keyboard focus to the first menu item (Settings).
        firstItemRef.current?.focus();

        function handleKeyDown(event: KeyboardEvent) {
            // Close the user menu dialog.
            if (event.key === 'Escape') {
                setIsOpen(false);
                profileButtonRef.current?.focus();
                return;
            }

            // Keep Tab inside the menu: Settings <-> Log Out only.
            if (event.key === 'Tab') {
                event.preventDefault();
                const active = document.activeElement;
                if (event.shiftKey) {
                    // Shift+Tab: go backwards (Settings wraps to Log Out).
                    (active === lastItemRef.current ? firstItemRef : lastItemRef).current?.focus();
                } else {
                    // Tab: go forwards (Log Out wraps to Settings).
                    (active === firstItemRef.current ? lastItemRef : firstItemRef).current?.focus();
                }
            }
        }

        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [isOpen]);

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
        <div className={`user-menu${isOpen ? ' is-open' : ''}`} ref={menuRef}>
            <button
                type="button"
                className="profile-button"
                ref={profileButtonRef}
                // Toggle the dropdown using the previous state.
                onClick={() => setIsOpen((currentState) => !currentState)}
                aria-label="User menu"
                aria-expanded={isOpen}
                aria-haspopup="true"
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
                        ref={firstItemRef}
                        // Hovering moves the focus ring to this item, so only one item is highlighted.
                        onMouseEnter={(event) => event.currentTarget.focus()}
                        // Navigate to Settings when the user selects this menu item.
                        onClick={() => {
                            setIsOpen(false);
                            navigate('/settings');
                        }}
                    >
                        Settings
                    </button>
                    <button
                        type="button"
                        className="dropdown-item"
                        ref={lastItemRef}
                        onMouseEnter={(event) => event.currentTarget.focus()}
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
