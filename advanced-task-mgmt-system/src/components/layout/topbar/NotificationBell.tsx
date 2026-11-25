import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import useNotifications from '../../../hooks/useNotifications';
import NotificationPanel from '../../overlays/NotificationPanel';
import notificationIcon from '../../../assets/images/notification.png';

// Display the notification bell and its dropdown panel.
export default function NotificationBell() {
    const [isOpen, setIsOpen] = useState<boolean>(false);
    const [actionMessage, setActionMessage] = useState<string | null>(null);
    const [dropdownStyle, setDropdownStyle] = useState<CSSProperties | null>(null);

    // True once the dropdown has a position, so it is visible and can receive focus.
    const isPositioned = dropdownStyle !== null;

    const notificationRef = useRef<HTMLDivElement>(null);
    const bellRef = useRef<HTMLButtonElement>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);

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

    // Position the dropdown within the visible screen.
    useEffect(() => {
        if (!isOpen) return;

        function updateDropdownPosition() {
            const bell = bellRef.current;
            const dropdown = dropdownRef.current;

            if (!bell || !dropdown) return;

            const bellRect = bell.getBoundingClientRect();

            const screenWidth = window.innerWidth;
            const screenHeight = window.innerHeight;

            const margin = 8;
            const dropdownWidth = Math.min(380, screenWidth - margin * 2);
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

            setDropdownStyle({
                position: 'fixed',
                top,
                left,
                width: dropdownWidth,
                maxHeight: screenHeight - margin * 2,
            });
        }

        const frame = window.requestAnimationFrame(updateDropdownPosition);

        window.addEventListener('resize', updateDropdownPosition);
        window.addEventListener('orientationchange', updateDropdownPosition);
        window.addEventListener('scroll', updateDropdownPosition, true);

        const observer = new ResizeObserver(updateDropdownPosition);
        if (dropdownRef.current) {
            observer.observe(dropdownRef.current);
        }

        return () => {
            window.cancelAnimationFrame(frame);
            window.removeEventListener('resize', updateDropdownPosition);
            window.removeEventListener('orientationchange', updateDropdownPosition);
            window.removeEventListener('scroll', updateDropdownPosition, true);
            observer.disconnect();
        };
    }, [isOpen]);

    // Close the dropdown when the user clicks outside it.
    useEffect(() => {
        if (!isOpen) return;

        function handleOutsideClick(event: PointerEvent) {
            const target = event.target as Node;

            if (
                notificationRef.current?.contains(target) ||
                dropdownRef.current?.contains(target)
            ) {
                return;
            }

            setIsOpen(false);
        }

        document.addEventListener('pointerdown', handleOutsideClick);

        return () => {
            document.removeEventListener('pointerdown', handleOutsideClick);
        };
    }, [isOpen]);

    // While the panel is open: focus inside it, keep Tab inside it, and let ESC close it.
    useEffect(() => {
        if (!isOpen) return;

        // Collect the focusable elements currently inside the panel.
        function getFocusableElements(): HTMLElement[] {
            const panel = dropdownRef.current;
            if (!panel) return [];

            return Array.from(
                panel.querySelectorAll<HTMLElement>(
                    'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
                ),
            );
        }

        // Move focus into the panel once it is visible.
        if (isPositioned && !dropdownRef.current?.contains(document.activeElement)) {
            getFocusableElements()[0]?.focus();
        }

        // Press 'ESC' to close the notification panel.
        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === 'Escape') {
                setIsOpen(false);
                // Give focus back to the bell so keyboard users don't lose their place.
                bellRef.current?.focus();
                return;
            }

            if (event.key !== 'Tab') return;

            const focusable = getFocusableElements();

            // Nothing to focus: stay where we are.
            if (focusable.length === 0) {
                event.preventDefault();
                return;
            }

            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            const active = document.activeElement as HTMLElement | null;
            const isInsidePanel = !!active && !!dropdownRef.current?.contains(active);

            // Wrap around at the ends, and pull focus back in if it is outside the panel
            // (for example after the focused item was dismissed).
            if (event.shiftKey && (active === first || !isInsidePanel)) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && (active === last || !isInsidePanel)) {
                event.preventDefault();
                first.focus();
            }
        }

        document.addEventListener('keydown', handleKeyDown);

        return () => {
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen, isPositioned]);

    // Toggle the notification dropdown.
    function toggleNotifications() {
        setIsOpen((current) => !current);
        setActionMessage(null);
    }

    // Handle dismissal until secure backend deletion is available.
    function handleDismiss(notificationId: string) {
        dismissNotification(notificationId);
    }

    return (
        <div className={`notification-bell-container${isOpen ? ' is-open' : ''}`} ref={notificationRef}>
            <button
                ref={bellRef}
                type="button"
                className="notification-bell"
                onClick={toggleNotifications}
                aria-label={`Notifications, ${unreadCount} unread`}
                aria-expanded={isOpen}
                aria-haspopup="true"
            >
                <img src={notificationIcon} alt="notification" className="bell-icon" />
                {unreadCount > 0 && (
                    <span className="notification-count">
                        {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                )}
            </button>
            {isOpen &&
                createPortal(
                    <div
                        className="notification-dropdown"
                        ref={dropdownRef}
                        style={dropdownStyle ?? { visibility: 'hidden' }}
                    >
                        <NotificationPanel
                            notifications={notifications}
                            unreadCount={unreadCount}
                            isLoading={isLoading}
                            error={error}
                            onMarkAsRead={markAsRead}
                            onMarkAllAsRead={markAllAsRead}
                            onDismiss={handleDismiss}
                            onClearAll={clearAllNotifications}
                        />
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
