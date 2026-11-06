import { useState } from 'react';

function NotificationBell() {
    // Store the number of notifications by the user and the initial value is supposed to be 0
    const [notificationCount /*, setNotificationCount*/] = useState<number>(0);

    return (
        <div className="notification-bell">
            <span className="bell-icon">🔔</span>
            <span className="notification-count">{notificationCount}</span>
            {/* notificationCount displays the number of unread notifications */}
        </div>
    );
}

export default NotificationBell;
