import { supabase } from './supabase';
import type { Notification } from '../types/notification';

// Retrieve notifications belonging to the specified user.
export async function getNotifications(userId: string): Promise<Notification[]> {
    const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

    // Stop and report the error if Supabase cannot retrieve the notifications.
    if (error) {
        throw new Error(error.message);
    }

    return (data ?? []) as Notification[];
}

// Mark one notification as read.
export async function markNotificationAsRead(
    notificationId: string,
    userId: string,
): Promise<Notification> {
    const { data, error } = await supabase
        .from('notifications')
        .update({
            is_read: true,
            read_at: new Date().toISOString(),
        })
        .eq('id', notificationId)
        .eq('user_id', userId)
        .select()
        .single();

    // Stop and report the error if the notification could not be updated.
    if (error) {
        throw new Error(error.message);
    }

    return data as Notification;
}

// Mark all unread notifications belonging to the user as read.
export async function markAllNotificationsAsRead(userId: string): Promise<Notification[]> {
    const { data, error } = await supabase
        .from('notifications')
        .update({
            is_read: true,
            read_at: new Date().toISOString(),
        })
        .eq('user_id', userId)
        .eq('is_read', false)
        .select();

    // Stop and report the error if the notifications could not be updated.
    if (error) {
        throw new Error(error.message);
    }

    return (data ?? []) as Notification[];
}
