import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AuthContext } from '../state/AuthContext';
import {
    getNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
} from '../api/notificationApi';
import { supabase } from '../api/supabase';
import type { Notification } from '../types/notification';

export default function useNotifications() {
    // Access the authenticated user so notifications can be loaded
    // and updated based on the currently logged-in account.
    const authContext = useContext(AuthContext);

    if (!authContext) {
        throw new Error('useNotifications must be used within AuthProvider.');
    }

    const { user, isLoading: authLoading } = authContext;

    // Store the notification records retrieved from the database.
    const [notifications, setNotifications] = useState<Notification[]>([]);

    // Track whether notifications are currently being retrieved.
    const [isLoading, setIsLoading] = useState<boolean>(true);

    // Store an error message if a notification operation fails.
    const [error, setError] = useState<string | null>(null);

    // Store dismissed notification IDs separately from database records.
    // This allows users to hide notifications without deleting them.
    const [dismissedIds, setDismissedIds] = useState<string[]>([]);

    // Track which user's dismissed notification IDs have been loaded.
    // This prevents dismissed IDs from being saved under the wrong account.
    const [loadedUserId, setLoadedUserId] = useState<string | null>(null);

    // Use a separate localStorage key for each user so notification
    // dismissals do not carry over when switching accounts.
    const storageKey = user ? `dismissed-notifications-${user.id}` : null;

    // Load dismissed notification IDs when the logged-in user changes.
    useEffect(() => {
        // Wait until authentication finishes before checking the user.
        if (authLoading) return;

        if (!user || !storageKey) {
            // Clear the dismissed IDs when no user is logged in.
            // This prevents another user's dismissed IDs from remaining.
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setDismissedIds([]);
            setLoadedUserId(null);
            return;
        }

        try {
            // Retrieve the dismissed notification IDs saved in localStorage.
            const stored = localStorage.getItem(storageKey);

            // Convert the stored JSON string back into an array.
            // Use an empty array when no previous dismissal data exists.
            const parsed: unknown = stored ? JSON.parse(stored) : [];

            // Check that the stored data is an array containing strings
            // before using it as the list of dismissed notification IDs.
            setDismissedIds(
                Array.isArray(parsed)
                    ? parsed.filter((id): id is string => typeof id === 'string')
                    : [],
            );
        } catch {
            // Use an empty array if the stored data is invalid or cannot
            // be parsed as JSON.
            setDismissedIds([]);
        }

        // Record the user whose dismissal data has been loaded.
        setLoadedUserId(user.id);
    }, [authLoading, user, storageKey]);

    // Save dismissed notification IDs whenever they change.
    // localStorage is used instead of Supabase because dismissing a
    // notification should not modify or delete its database record.
    useEffect(() => {
        // Only save after the current user's dismissal data has been loaded.
        if (!storageKey || !user || loadedUserId !== user.id) return;

        try {
            // Convert the dismissed IDs into JSON and save them locally.
            localStorage.setItem(storageKey, JSON.stringify(dismissedIds));
        } catch {
            // Keep the dismissed IDs in React state if localStorage fails.
            // They will still remain available during the current session.
        }
    }, [dismissedIds, loadedUserId, storageKey, user]);

    // Filter out dismissed notifications so they are not displayed
    // in the notification list.
    const visibleNotifications = useMemo(
        () => notifications.filter((notification) => !dismissedIds.includes(notification.id)),
        [notifications, dismissedIds],
    );

    // Count unread notifications that are still visible to the user.
    // Dismissed notifications are excluded from the unread count.
    const unreadCount = useMemo(
        () => visibleNotifications.filter((notification) => !notification.is_read).length,
        [visibleNotifications],
    );

    // Retrieve the latest notification records for the logged-in user.
    // useCallback keeps the function reference stable unless its dependencies change.
    const refresh = useCallback(async () => {
        // Do not retrieve notifications until authentication is complete.
        if (authLoading) return;

        if (!user) {
            // Clear notification data when no user is logged in.
            setNotifications([]);
            setIsLoading(false);
            setError(null);
            return;
        }

        // Show the loading state and clear any previous error.
        setIsLoading(true);
        setError(null);

        try {
            // Retrieve the notification records belonging to the current user.
            const data = await getNotifications(user.id);

            // Update the notification list with the latest database records.
            setNotifications((current) => {
                const notificationMap = new Map(
                    current.map((notification) => [notification.id, notification]),
                );

                data.forEach((notification) => {
                    notificationMap.set(notification.id, notification);
                });

                return Array.from(notificationMap.values()).sort(
                    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
                );
            });
        } catch (error) {
            // Display the actual error message when available.
            const message =
                error instanceof Error ? error.message : 'Unable to load notifications.';
            setError(message);
        } finally {
            // Stop the loading state whether the request succeeds or fails.
            setIsLoading(false);
        }
    }, [authLoading, user]);

    // Load notifications when the refresh function changes.
    // This ensures notifications are retrieved when the authenticated user changes.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        refresh();
    }, [refresh]);

    // Subscribe to new notifications for the currently authenticated user.
    // This allows the notification bell to update without requiring a page refresh.
    useEffect(() => {
        // Wait until authentication finishes before creating a subscription.
        if (authLoading || !user) return;

        const channel = supabase
            .channel(`notifications-${user.id}`)
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'notifications',
                    filter: `user_id=eq.${user.id}`,
                },
                (payload) => {
                    // Convert the incoming database record into a notification.
                    const newNotification = payload.new as Notification;

                    // Add the notification only if it is not already in the list.
                    setNotifications((current) => {
                        const alreadyExists = current.some(
                            (notification) => notification.id === newNotification.id,
                        );

                        if (alreadyExists) return current;

                        return [newNotification, ...current];
                    });
                },
            )
            .subscribe((status) => {
                // Refresh notifications after the Realtime subscription becomes active.
                // This helps retrieve notifications created during the initial loading period.
                if (status === 'SUBSCRIBED') {
                    refresh();
                }
            });

        // Remove the Realtime subscription when the user changes or logs out.
        return () => {
            supabase.removeChannel(channel);
        };
    }, [authLoading, refresh, user]);

    // Mark an individual notification as read.
    async function markAsRead(notificationId: string): Promise<void> {
        if (!user) return;

        // Clear any previous error before starting the update.
        setError(null);

        try {
            // Update the notification's read status in the database.
            const updatedNotification = await markNotificationAsRead(notificationId, user.id);

            // Update only the matching notification in React state.
            // Other notification records remain unchanged.
            setNotifications((current) =>
                current.map((notification) =>
                    notification.id === notificationId ? updatedNotification : notification,
                ),
            );
        } catch (error) {
            // Store the error message and pass the error to the caller
            // so the component using this hook can handle the failure.
            const message =
                error instanceof Error ? error.message : 'Unable to mark notification as read.';
            setError(message);
            throw error;
        }
    }

    // Mark all notifications belonging to the current user as read.
    async function markAllAsRead(): Promise<void> {
        if (!user) return;

        setError(null);

        try {
            // Update all notification records in the database.
            const updatedNotifications = await markAllNotificationsAsRead(user.id);

            // Create a Map to match updated notification records by their IDs.
            // This makes it easier to find the updated version of each record.
            const updatedById = new Map(
                updatedNotifications.map((notification) => [notification.id, notification]),
            );

            // Replace the existing notification records with their updated versions.
            // Notifications not returned by the API remain unchanged.
            setNotifications((current) =>
                current.map((notification) => updatedById.get(notification.id) ?? notification),
            );
        } catch (error) {
            // Store the error message and pass the error to the caller.
            const message =
                error instanceof Error
                    ? error.message
                    : 'Unable to mark all notifications as read.';
            setError(message);
            throw error;
        }
    }

    // Dismiss an individual notification from the displayed list.
    // The notification remains in Supabase because dismissal only affects localStorage.
    function dismissNotification(notificationId: string): void {
        setDismissedIds((current) =>
            // Avoid adding the same notification ID more than once.
            current.includes(notificationId) ? current : [...current, notificationId],
        );
    }

    // Dismiss all currently loaded notifications.
    // This hides them from the interface without changing their database records.
    function clearAllNotifications(): void {
        setDismissedIds((current) => [
            // Set removes duplicate IDs before converting the result back into an array.
            ...new Set([...current, ...notifications.map((notification) => notification.id)]),
        ]);
    }

    // Return the notification data, loading status and functions
    // so components can display and manage them.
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
