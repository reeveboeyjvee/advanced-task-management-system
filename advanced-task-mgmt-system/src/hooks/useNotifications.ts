import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AuthContext } from '../state/AuthContext';
import { getNotifications, markNotificationAsRead, markAllNotificationsAsRead } from '../api/notificationApi';
import type { Notification } from '../types/notification';

// Manage notification data and actions for components that display notifications.
export default function useNotifications() {
    // Get the currently logged-in user from AuthContext.
    const authContext = useContext(AuthContext);

    // Make sure this hook is used inside AuthProvider.
    if (!authContext) {
        throw new Error('useNotifications must be used within AuthProvider.');
    }

    const { user, isLoading: authLoading } = authContext;

    // Store the notifications retrieved from Supabase.
    const [notifications, setNotifications] = useState<Notification[]>([]);

    // Track whether notifications are currently being retrieved.
    const [isLoading, setIsLoading] = useState<boolean>(true);

    // Store an error message if a notification operation fails.
    const [error, setError] = useState<string | null>(null);

    // Count the notifications that have not been read.
    const unreadCount = useMemo(
        () => notifications.filter(notification => !notification.is_read).length,
        [notifications]
    );

    // Retrieve the latest notifications for the currently logged-in user.
    const refresh = useCallback(async () => {
        // Wait until authentication has finished loading.
        if (authLoading) {
            return;
        }

        // Clear notifications when nobody is logged in.
        if (!user) {
            setNotifications([]);
            setIsLoading(false);
            setError(null);
            return;
        }

        setIsLoading(true);
        setError(null);

        try {
            const data = await getNotifications(user.id);
            setNotifications(data);
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Unable to load notifications.';
            setError(message);
        } finally {
            setIsLoading(false);
        }
    }, [authLoading, user]);

    // Load notifications when the logged-in user becomes available or changes.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        refresh();
    }, [refresh]);

    // Mark one notification as read and update the local notification list.
    async function markAsRead(notificationId: string): Promise<void> {
        if (!user) {
            return;
        }

        setError(null);

        try {
            const updatedNotification = await markNotificationAsRead(notificationId, user.id);
            setNotifications(current =>
                current.map(notification =>
                    notification.id === notificationId ? updatedNotification : notification
                )
            );
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Unable to mark notification as read.';
            setError(message);
            throw error;
        }
    }

    // Mark every unread notification as read.
    async function markAllAsRead(): Promise<void> {
        if (!user) {
            return;
        }

        setError(null);

        try {
            const updatedNotifications = await markAllNotificationsAsRead(user.id);

            // Replace the updated notifications in the local list.
            const updatedById = new Map(
                updatedNotifications.map(notification => [notification.id, notification])
            );

            setNotifications(current =>
                current.map(notification =>
                    updatedById.get(notification.id) ?? notification
                )
            );
        } catch (error) {
            const message = error instanceof Error
                ? error.message
                : 'Unable to mark all notifications as read.';
            setError(message);
            throw error;
        }
    }

    // Share notification data and actions with components using this hook.
    return { notifications, unreadCount, isLoading, error, refresh, markAsRead, markAllAsRead }
}