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
        <div className="notification-bell-container" ref={notificationRef}>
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
