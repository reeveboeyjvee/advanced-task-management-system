import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AuditHistoryPanel from './AuditHistoryPanel';

const { getAuditLogsMock, getUsersMock } = vi.hoisted(() => ({
    getAuditLogsMock: vi.fn(),
    getUsersMock: vi.fn(),
}));

vi.mock('../../api/auditApi', () => ({
    getAuditLogs: getAuditLogsMock,
}));

vi.mock('../../api/userApi', () => ({
    getUsers: getUsersMock,
}));

describe('AuditHistoryPanel', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        getAuditLogsMock.mockResolvedValue([]);
        getUsersMock.mockResolvedValue([]);
    });

    it('loads activity only when expanded and reloads when the refresh key changes', async () => {
        const props = { entity: 'project' as const, entityId: 'project-1' };
        const { rerender } = render(<AuditHistoryPanel {...props} refreshKey={0} />);

        expect(getAuditLogsMock).not.toHaveBeenCalled();
        expect(screen.getByRole('button', { name: 'Show Activity History' })).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Show Activity History' }));
        await waitFor(() => expect(getAuditLogsMock).toHaveBeenCalledTimes(1));
        expect(screen.getByText('No activity recorded yet.')).toBeInTheDocument();

        getAuditLogsMock.mockResolvedValue([
            {
                id: 'audit-1',
                user_id: null,
                entity: 'project',
                entity_id: 'project-1',
                action: 'updated',
                changes: { name: { old: 'Old name', new: 'New name' } },
                changed_at: '2026-11-06T04:00:00.000Z',
            },
        ]);

        rerender(<AuditHistoryPanel {...props} refreshKey={1} />);

        await waitFor(() =>
            expect(screen.getByText('name: Old name → New name')).toBeInTheDocument(),
        );
        expect(getAuditLogsMock).toHaveBeenCalledTimes(2);
    });
});
