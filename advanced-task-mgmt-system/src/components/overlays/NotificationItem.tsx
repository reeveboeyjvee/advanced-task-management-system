import type { Notification } from '../../types/notification';

// Define the information and functions this component receives from its parent.
interface NotificationItemProps {
    notification: Notification;
    onMarkAsRead: (notificationId: string) => Promise<void>;
    onDismiss: (notificationId: string) => void;
}

// Display one notification with its read status and management actions.
export default function NotificationItem({
    notification,
    onMarkAsRead,
    onDismiss
}: NotificationItemProps) {
    // Convert the notification date into a readable format.
    const formattedDate = new Date(notification.created_at).toLocaleString();

    return (
        <div
            className={`notification-item ${notification.is_read ? 'read' : 'unread'} notification-${notification.type}`}
        >
            {/* Show a bullet only when the notification is unread. */}
            <span className="notification-indicator">
                {!notification.is_read && <span className="unread-dot"></span>}
            </span>

            {/* Display the notification content and mark it as read when clicked. */}
            <button
                type="button"
                className="notification-content"
                onClick={() => {
                    if (!notification.is_read) {
                        onMarkAsRead(notification.id);
                    }
                }}
            >
                <span className="notification-title">{notification.title}</span>
                {notification.message && (
                    <span className="notification-message">{notification.message}</span>
                )}
                <span className="notification-date">{formattedDate}</span>
            </button>

            {/* Allow the user to dismiss the notification. */}
            <button
                type="button"
                className="notification-dismiss"
                aria-label="Dismiss notification"
                onClick={() => onDismiss(notification.id)}
            >
                ×
            </button>
        </div>
    );
}
