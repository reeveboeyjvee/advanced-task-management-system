import { useState } from 'react';
import type { Notification } from '../../types/notification';
import NotificationItem from './NotificationItem';
import '../../styles/NotificationPanel.css';

// Define the information and functions this component receives from its parent.
interface NotificationPanelProps {
    notifications: Notification[];
    unreadCount: number;
    isLoading: boolean;
    error: string | null;
    onMarkAsRead: (notificationId: string) => Promise<void>;
    onMarkAllAsRead: () => Promise<void>;
    onDismiss: (notificationId: string) => void;
}

// Display the notification dropdown and its management controls.
export default function NotificationPanel({ notifications, unreadCount, isLoading, error, onMarkAsRead,
    onMarkAllAsRead, onDismiss
}: NotificationPanelProps) {

    // Control whether all notifications or only unread notifications are displayed.
    const [showUnread, setShowUnread] = useState<boolean>(false);

    // Filter the notifications when the user selects Show unread.
    const filteredNotifications = showUnread
        ? notifications.filter(notification => !notification.is_read)
        : notifications;

    return (
        <div className="notification-panel">

            {/* Display the panel title and unread notification count. */}
            <div className="notification-panel-header">
                <h3>Notifications</h3>
                <span className="notification-unread-count">{unreadCount} unread</span>
            </div>

            {/* Provide controls for managing the notification list. */}
            <div className="notification-panel-controls">
                <button
                    type="button"
                    className={showUnread ? 'active' : ''}
                    onClick={() => setShowUnread(!showUnread)}
                >
                    {showUnread ? 'Show all' : 'Unread only'}
                </button>
                <button
                    type="button"
                    onClick={() => void onMarkAllAsRead()}
                    disabled={unreadCount === 0 || isLoading}
                >
                    Mark all as read
                </button>
                <button
                    type="button"
                    disabled
                    title="Clear all is not available yet"
                >
                    Clear all
                </button>
            </div>

            {/* Display a loading message while notifications are being retrieved. */}
            {isLoading && <p className="notification-status">Loading notifications...</p>}

            {/* Display an error if retrieving or updating notifications fails. */}
            {!isLoading && error && (
                <p className="notification-error">{error}</p>
            )}

            {/* Display a message when there are no notifications to show. */}
            {!isLoading && !error && filteredNotifications.length === 0 && (
                <p className="notification-empty">
                    {showUnread ? 'No unread notifications.' : 'No notifications yet.'}
                </p>
            )}

            {/* Display the filtered notification items. */}
            {!isLoading && !error && filteredNotifications.length > 0 && (
                <div className="notification-list">
                    {filteredNotifications.map(notification => (
                        <NotificationItem
                            key={notification.id}
                            notification={notification}
                            onMarkAsRead={onMarkAsRead}
                            onDismiss={onDismiss}
                        />
                    ))}
                </div>
            )}
        </div>
    )
}