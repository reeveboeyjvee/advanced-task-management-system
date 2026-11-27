import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import useNotifications from '../../../hooks/useNotifications';
import NotificationPanel from '../../overlays/NotificationPanel';
import notificationIcon from '../../../assets/images/notification.png';

// Display the notification bell and its dropdown panel.
export default function NotificationBell() {
    // Track whether the notification dropdown is currently open.
    const [isOpen, setIsOpen] = useState<boolean>(false);

    // Store an optional message to display after a notification action.
    const [actionMessage, setActionMessage] = useState<string | null>(null);

    // Store the calculated position and dimensions of the dropdown.
    const [dropdownStyle, setDropdownStyle] = useState<CSSProperties | null>(null);

    // True once the dropdown has a position, so it is visible and can receive focus.
    const isPositioned = dropdownStyle !== null;

    // Keep references to the notification container, bell button and dropdown.
    // These references allow the component to access their DOM elements when needed.
    const notificationRef = useRef<HTMLDivElement>(null);
    const bellRef = useRef<HTMLButtonElement>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);

    // Get notification data, loading information and notification management functions.
    const {
        notifications,
        unreadCount,
        isLoading,
        error,
        markAsRead,
        markAllAsRead,
        dismissNotification,
        clearAllNotifications,
    } = useNotifications();

    // Calculate the dropdown position whenever it is opened.
    useEffect(() => {
        // No positioning or event listeners are needed while the dropdown is closed.
        if (!isOpen) return;

        function updateDropdownPosition() {
            const bell = bellRef.current;
            const dropdown = dropdownRef.current;

            // Wait until both the bell and dropdown elements are available.
            if (!bell || !dropdown) return;

            // Get the bell's position and dimensions relative to the visible browser window.
            const bellRect = bell.getBoundingClientRect();

            // Get the available width and height of the browser window.
            const screenWidth = window.innerWidth;
            const screenHeight = window.innerHeight;

            // Leave a small gap between the dropdown and the edges of the screen.
            const margin = 8;

            // Limit the dropdown width to 380 pixels or the available screen width.
            const dropdownWidth = Math.min(380, screenWidth - margin * 2);

            // Limit the dropdown height so it does not exceed the available screen space.
            const dropdownHeight = Math.min(
                dropdown.getBoundingClientRect().height,
                screenHeight - margin * 2,
            );

            // Keep the dropdown within the screen horizontally.
            const left = Math.max(
                margin,
                Math.min(bellRect.right - dropdownWidth, screenWidth - dropdownWidth - margin),
            );

            // Show below the bell when space is available.
            let top = bellRect.bottom + margin;

            // Move above the bell when the bottom space is insufficient.
            if (top + dropdownHeight > screenHeight - margin) {
                top = bellRect.top - dropdownHeight - margin;
            }

            // Keep the dropdown visible even when neither side has enough space.
            top = Math.max(margin, Math.min(top, screenHeight - dropdownHeight - margin));

            // Apply the calculated position and dimensions to the dropdown.
            setDropdownStyle({
                position: 'fixed',
                top,
                left,
                width: dropdownWidth,
                maxHeight: screenHeight - margin * 2,
            });
        }

        // Schedule the initial position calculation for the next browser animation frame.
        const frame = window.requestAnimationFrame(updateDropdownPosition);

        // Recalculate the dropdown position when the browser window changes size or orientation.
        window.addEventListener('resize', updateDropdownPosition);
        window.addEventListener('orientationchange', updateDropdownPosition);

        // Listen for scrolling anywhere in the page so the dropdown stays aligned with the bell.
        window.addEventListener('scroll', updateDropdownPosition, true);

        // Observe changes to the dropdown's dimensions and recalculate its position when needed.
        const observer = new ResizeObserver(updateDropdownPosition);
        if (dropdownRef.current) {
            observer.observe(dropdownRef.current);
        }

        // Remove event listeners and stop observing the dropdown when it closes or unmounts.
        return () => {
            window.cancelAnimationFrame(frame);
            window.removeEventListener('resize', updateDropdownPosition);
            window.removeEventListener('orientationchange', updateDropdownPosition);
            window.removeEventListener('scroll', updateDropdownPosition, true);
            observer.disconnect();
        };
    }, [isOpen]);

    // Close the dropdown when the user clicks outside the notification area.
    useEffect(() => {
        // Only listen for outside clicks while the dropdown is open.
        if (!isOpen) return;

        function handleOutsideClick(event: PointerEvent) {
            // Get the element that received the pointer interaction.
            const target = event.target as Node;

            // Keep the dropdown open if the click occurred inside the bell container or dropdown.
            if (
                notificationRef.current?.contains(target) ||
                dropdownRef.current?.contains(target)
            ) {
                return;
            }

            // Close the dropdown when the click occurs outside both elements.
            setIsOpen(false);
        }

        document.addEventListener('pointerdown', handleOutsideClick);

        // Remove the listener when the dropdown closes or the component unmounts.
        return () => {
            document.removeEventListener('pointerdown', handleOutsideClick);
        };
    }, [isOpen]);

    // Manage keyboard focus while the notification panel is open.
    // Move focus into the panel, keep Tab navigation inside it and allow Escape to close it.
    useEffect(() => {
        // Keyboard handling is only needed while the panel is open.
        if (!isOpen) return;

        // Collect the focusable elements currently inside the panel.
        function getFocusableElements(): HTMLElement[] {
            const panel = dropdownRef.current;
            if (!panel) return [];

            // Find buttons, links, form controls and other elements that can receive keyboard focus.
            return Array.from(
                panel.querySelectorAll<HTMLElement>(
                    'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
                ),
            );
        }

        // Move focus into the panel once it has been positioned and is visible.
        if (isPositioned && !dropdownRef.current?.contains(document.activeElement)) {
            getFocusableElements()[0]?.focus();
        }

        // Handle keyboard interactions while the notification panel is open.
        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === 'Escape') {
                // Close the notification panel when the user presses Escape.
                setIsOpen(false);

                // Return focus to the bell so keyboard users can continue from where they opened the panel.
                bellRef.current?.focus();
                return;
            }

            // Only handle Tab and Shift+Tab for focus navigation.
            if (event.key !== 'Tab') return;

            const focusable = getFocusableElements();

            // Prevent focus from moving elsewhere if the panel has no focusable elements.
            if (focusable.length === 0) {
                event.preventDefault();
                return;
            }

            // Identify the first and last focusable elements inside the panel.
            const first = focusable[0];
            const last = focusable[focusable.length - 1];

            // Check which element currently has keyboard focus.
            const active = document.activeElement as HTMLElement | null;
            const isInsidePanel = !!active && !!dropdownRef.current?.contains(active);

            // Wrap around at the ends, and pull focus back in if it is outside the panel
            // (for example after the focused item was dismissed).
            if (event.shiftKey && (active === first || !isInsidePanel)) {
                // Move focus to the last element when navigating backwards from the first element.
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && (active === last || !isInsidePanel)) {
                // Move focus to the first element when navigating forwards from the last element.
                event.preventDefault();
                first.focus();
            }
        }

        document.addEventListener('keydown', handleKeyDown);

        // Remove the keyboard listener when the panel closes or the component unmounts.
        return () => {
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen, isPositioned]);

    // Open or close the notification dropdown when the bell is clicked.
    function toggleNotifications() {
        setIsOpen((current) => !current);

        // Clear any previous action message when the dropdown is toggled.
        setActionMessage(null);
    }

    // Handle dismissal of a notification by calling the notification management hook.
    function handleDismiss(notificationId: string) {
        dismissNotification(notificationId);
    }

    return (
        <div
            className={`notification-bell-container${isOpen ? ' is-open' : ''}`}
            ref={notificationRef}
        >
            <button
                ref={bellRef}
                type="button"
                className="notification-bell"
                onClick={toggleNotifications}
                // Announce the notification count to assistive technologies.
                aria-label={`Notifications, ${unreadCount} unread`}
                // Communicate whether the notification dropdown is currently expanded.
                aria-expanded={isOpen}
                // Indicate that the button opens a popup.
                aria-haspopup="true"
            >
                <img src={notificationIcon} alt="notification" className="bell-icon" />

                {/* Only display the unread count when there are unread notifications. */}
                {unreadCount > 0 && (
                    <span className="notification-count">
                        {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                )}
            </button>

            {isOpen &&
                // Render the dropdown directly under the document body using a React portal.
                // This helps prevent parent containers from clipping the dropdown.
                createPortal(
                    <div
                        className="notification-dropdown"
                        ref={dropdownRef}
                        // Keep the dropdown hidden until its position has been calculated.
                        style={dropdownStyle ?? { visibility: 'hidden' }}
                    >
                        <NotificationPanel
                            // Pass notification data and status to the reusable notification panel.
                            notifications={notifications}
                            unreadCount={unreadCount}
                            isLoading={isLoading}
                            error={error}
                            // Pass functions for marking notifications as read or dismissing them.
                            onMarkAsRead={markAsRead}
                            onMarkAllAsRead={markAllAsRead}
                            onDismiss={handleDismiss}
                            onClearAll={clearAllNotifications}
                        />

                        {/* Display an optional message when a notification action provides one. */}
                        {actionMessage && (
                            <p className="notification-action-message" role="status">
                                {actionMessage}
                            </p>
                        )}
                    </div>,
                    document.body,
                )}
        </div>
    );
}
