import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AuthContext } from '../state/AuthContext';
import {
    getNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
} from '../api/notificationApi';
import type { Notification } from '../types/notification';

export default function useNotifications() {
    const authContext = useContext(AuthContext);

    if (!authContext) {
        throw new Error('useNotifications must be used within AuthProvider.');
    }

    const { user, isLoading: authLoading } = authContext;

    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);

    // Store dismissed notification IDs separately for each user.
    const [dismissedIds, setDismissedIds] = useState<string[]>([]);
    const [loadedUserId, setLoadedUserId] = useState<string | null>(null);

    const storageKey = user ? `dismissed-notifications-${user.id}` : null;

    // Load dismissed IDs when the logged-in user changes.
    useEffect(() => {
        if (authLoading) return;

        if (!user || !storageKey) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setDismissedIds([]);
            setLoadedUserId(null);
            return;
        }

        try {
            const stored = localStorage.getItem(storageKey);
            const parsed: unknown = stored ? JSON.parse(stored) : [];

            setDismissedIds(
                Array.isArray(parsed)
                    ? parsed.filter((id): id is string => typeof id === 'string')
                    : [],
            );
        } catch {
            setDismissedIds([]);
        }

        setLoadedUserId(user.id);
    }, [authLoading, user, storageKey]);

    // Save dismissed IDs without changing Supabase records.
    useEffect(() => {
        if (!storageKey || !user || loadedUserId !== user.id) return;

        try {
            localStorage.setItem(storageKey, JSON.stringify(dismissedIds));
        } catch {
            // Dismissal remains available for the current session.
        }
    }, [dismissedIds, loadedUserId, storageKey, user]);

    // Only show notifications that have not been dismissed.
    const visibleNotifications = useMemo(
        () => notifications.filter((notification) => !dismissedIds.includes(notification.id)),
        [notifications, dismissedIds],
    );

    // Count unread notifications from the actual notification records.
    const unreadCount = useMemo(
        () => visibleNotifications.filter((notification) => !notification.is_read).length,
        [visibleNotifications],
    );

    const refresh = useCallback(async () => {
        if (authLoading) return;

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
            const message =
                error instanceof Error ? error.message : 'Unable to load notifications.';
            setError(message);
        } finally {
            setIsLoading(false);
        }
    }, [authLoading, user]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        refresh();
    }, [refresh]);

    async function markAsRead(notificationId: string): Promise<void> {
        if (!user) return;

        setError(null);

        try {
            const updatedNotification = await markNotificationAsRead(notificationId, user.id);

            setNotifications((current) =>
                current.map((notification) =>
                    notification.id === notificationId ? updatedNotification : notification,
                ),
            );
        } catch (error) {
            const message =
                error instanceof Error ? error.message : 'Unable to mark notification as read.';
            setError(message);
            throw error;
        }
    }

    async function markAllAsRead(): Promise<void> {
        if (!user) return;

        setError(null);

        try {
            const updatedNotifications = await markAllNotificationsAsRead(user.id);

            const updatedById = new Map(
                updatedNotifications.map((notification) => [notification.id, notification]),
            );

            setNotifications((current) =>
                current.map((notification) => updatedById.get(notification.id) ?? notification),
            );
        } catch (error) {
            const message =
                error instanceof Error
                    ? error.message
                    : 'Unable to mark all notifications as read.';
            setError(message);
            throw error;
        }
    }

    // Hide one notification without deleting or updating its database record.
    function dismissNotification(notificationId: string): void {
        setDismissedIds((current) =>
            current.includes(notificationId) ? current : [...current, notificationId],
        );
    }

    // Hide all currently loaded notifications without changing database records.
    function clearAllNotifications(): void {
        setDismissedIds((current) => [
            ...new Set([...current, ...notifications.map((notification) => notification.id)]),
        ]);
    }

    return {
        notifications: visibleNotifications,
        unreadCount,
        isLoading,
        error,
        refresh,
        markAsRead,
        markAllAsRead,
        dismissNotification,
        clearAllNotifications,
    };
}
