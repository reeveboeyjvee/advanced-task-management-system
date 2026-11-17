import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import NotificationPanel from './NotificationPanel';
import type { Notification } from '../../types/notification';

// Create sample notifications for testing.
const mockNotifications = [
    {
        id: 'notification-1',
        is_read: false,
        message: 'You have been assigned a task.',
    },
    {
        id: 'notification-2',
        is_read: true,
        message: 'Your task status has changed.',
    },
] as Notification[];

function renderNotificationPanel(
    notifications: Notification[] = mockNotifications,
    unreadCount = 1,
    isLoading = false,
    error: string | null = null,
) {
    return render(
        <NotificationPanel
            notifications={notifications}
            unreadCount={unreadCount}
            isLoading={isLoading}
            error={error}
            onMarkAsRead={vi.fn().mockResolvedValue(undefined)}
            onMarkAllAsRead={vi.fn().mockResolvedValue(undefined)}
            onDismiss={vi.fn()}
            onClearAll={vi.fn()}
        />,
    );
}

describe('NotificationPanel', () => {
    it('displays the notification heading and unread count', () => {
        renderNotificationPanel();

        expect(screen.getByText('Notifications')).toBeInTheDocument();
        expect(screen.getByText('1 unread')).toBeInTheDocument();
    });

    it('displays the empty state when there are no notifications', () => {
        renderNotificationPanel([], 0);

        expect(screen.getByText('No notifications yet.')).toBeInTheDocument();
    });

    it('filters notifications when Unread only is clicked', async () => {
        const user = userEvent.setup();

        renderNotificationPanel();

        expect(screen.getByText('You have been assigned a task.')).toBeInTheDocument();
        expect(screen.getByText('Your task status has changed.')).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Unread only' }));

        expect(screen.getByText('You have been assigned a task.')).toBeInTheDocument();
        expect(screen.queryByText('Your task status has changed.')).not.toBeInTheDocument();
    });

    it('displays all notifications again when Show all is clicked', async () => {
        const user = userEvent.setup();

        renderNotificationPanel();

        await user.click(screen.getByRole('button', { name: 'Unread only' }));
        await user.click(screen.getByRole('button', { name: 'Show all' }));

        expect(screen.getByText('You have been assigned a task.')).toBeInTheDocument();
        expect(screen.getByText('Your task status has changed.')).toBeInTheDocument();
    });

    it('disables Mark all as read when there are no unread notifications', () => {
        renderNotificationPanel([], 0);

        expect(screen.getByRole('button', { name: 'Mark all as read' })).toBeDisabled();
    });

    it('displays the loading message while notifications are loading', () => {
        renderNotificationPanel([], 0, true);

        expect(screen.getByText('Loading notifications...')).toBeInTheDocument();
        expect(screen.queryByText('No notifications yet.')).not.toBeInTheDocument();
    });

    it('displays an error message when notification loading fails', () => {
        renderNotificationPanel([], 0, false, 'Unable to load notifications.');

        expect(screen.getByText('Unable to load notifications.')).toBeInTheDocument();
        expect(screen.queryByText('No notifications yet.')).not.toBeInTheDocument();
    });

    it('calls onMarkAllAsRead when Mark all as read is clicked', async () => {
        const user = userEvent.setup();
        const onMarkAllAsRead = vi.fn().mockResolvedValue(undefined);

        render(
            <NotificationPanel
                notifications={mockNotifications}
                unreadCount={1}
                isLoading={false}
                error={null}
                onMarkAsRead={vi.fn().mockResolvedValue(undefined)}
                onMarkAllAsRead={onMarkAllAsRead}
                onDismiss={vi.fn()}
                onClearAll={vi.fn()}
            />,
        );

        await user.click(screen.getByRole('button', { name: 'Mark all as read' }));

        expect(onMarkAllAsRead).toHaveBeenCalledTimes(1);
    });

    it('calls onClearAll when Clear all is clicked', async () => {
        const user = userEvent.setup();
        const onClearAll = vi.fn();

        render(
            <NotificationPanel
                notifications={mockNotifications}
                unreadCount={1}
                isLoading={false}
                error={null}
                onMarkAsRead={vi.fn().mockResolvedValue(undefined)}
                onMarkAllAsRead={vi.fn().mockResolvedValue(undefined)}
                onDismiss={vi.fn()}
                onClearAll={onClearAll}
            />,
        );

        await user.click(screen.getByRole('button', { name: 'Clear all' }));

        expect(onClearAll).toHaveBeenCalledTimes(1);
    });

    it('calls onDismiss with the correct notification ID', async () => {
        const user = userEvent.setup();
        const onDismiss = vi.fn();

        render(
            <NotificationPanel
                notifications={mockNotifications}
                unreadCount={1}
                isLoading={false}
                error={null}
                onMarkAsRead={vi.fn().mockResolvedValue(undefined)}
                onMarkAllAsRead={vi.fn().mockResolvedValue(undefined)}
                onDismiss={onDismiss}
                onClearAll={vi.fn()}
            />,
        );

        const dismissButtons = screen.getAllByRole('button', {
            name: 'Dismiss notification',
        });

        await user.click(dismissButtons[0]);

        expect(onDismiss).toHaveBeenCalledTimes(1);
        expect(onDismiss).toHaveBeenCalledWith('notification-1');
    });
});
