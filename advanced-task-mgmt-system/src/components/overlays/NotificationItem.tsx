import type { Notification } from '../../types/notification';

// Define the information and functions this component receives from its parent.
interface NotificationItemProps {
    notification: Notification;
    onMarkAsRead: (notificationId: string) => Promise<void>;
    onDismiss: (notificationId: string) => void;
}

// Convert UTC timestamps inside notification messages into DD/MM/YYYY.
function formatNotificationMessage(message: string): string {
    return message.replace(
        /\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:\s*(?:UTC|GMT|Z|[+-]\d{2}(?::?\d{2})?))?/gi,
        (timestamp) => {
            const normalizedTimestamp = timestamp
                .replace(' ', 'T')
                .replace(/\s*(UTC|GMT)$/i, 'Z')
                .replace(/([+-]\d{2})$/, '$1:00');

            const date = new Date(normalizedTimestamp);

            if (Number.isNaN(date.getTime())) {
                return timestamp;
            }

            return new Intl.DateTimeFormat('en-GB', {
                timeZone: 'Asia/Kuala_Lumpur',
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
            }).format(date);
        },
    );
}

// Display one notification with its read status and management actions.
export default function NotificationItem({
    notification,
    onMarkAsRead,
    onDismiss,
}: NotificationItemProps) {
    // Display the notification creation date AND time.
    const formattedDate = new Date(notification.created_at).toLocaleString(undefined, {
        timeZone: 'Asia/Kuala_Lumpur',
    });

    // Format dates inside the notification message without displaying their times.
    const formattedMessage = notification.message
        ? formatNotificationMessage(notification.message)
        : null;

    return (
        <div
            className={`notification-item ${notification.is_read ? 'read' : 'unread'} 
            notification-${notification.type}`}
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
                    <span className="notification-message">{formattedMessage}</span>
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
