import { beforeEach, describe, expect, it, vi } from 'vitest';
import { supabase } from './supabase';
import { getAllAuditLogs, getAuditLogs, addAuditLog } from './auditApi';

// Mock the Supabase client so tests do not modify the real database.
vi.mock('./supabase', () => ({
    supabase: {
        from: vi.fn(),
        auth: {
            getUser: vi.fn(),
        },
    },
}));

const mockAudit = {
    id: 'audit-001',
    user_id: 'user-001',
    entity: 'task' as const,
    entity_id: 'task-001',
    action: 'updated' as const,
    changes: {
        priority: {
            old: 'Medium',
            new: 'High',
        },
    },
    changed_at: '2026-11-17T04:13:47.629Z',
};

describe('Audit API', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('retrieves all audit logs', async () => {
        const order = vi.fn().mockResolvedValue({
            data: [mockAudit],
            error: null,
        });

        const select = vi.fn().mockReturnValue({ order });
        const from = vi.mocked(supabase.from);

        from.mockReturnValue({ select } as never);

        const result = await getAllAuditLogs();

        expect(from).toHaveBeenCalledWith('audit_logs');
        expect(order).toHaveBeenCalledWith('changed_at', { ascending: false });
        expect(result).toEqual([mockAudit]);
    });

    it('retrieves audit logs for a specific entity', async () => {
        const taskRows = [
            { id: 'task-002', parent_task_id: 'task-001' },
            { id: 'task-003', parent_task_id: 'task-002' },
        ];

        const taskIn = vi
            .fn()
            .mockResolvedValueOnce({
                data: [taskRows[0]],
                error: null,
            })
            .mockResolvedValueOnce({
                data: [taskRows[1]],
                error: null,
            })
            .mockResolvedValueOnce({
                data: [],
                error: null,
            });

        const auditOrder = vi.fn().mockResolvedValue({
            data: [mockAudit],
            error: null,
        });

        const auditIn = vi.fn().mockReturnValue({
            order: auditOrder,
        });

        const auditEq = vi.fn().mockReturnValue({
            in: auditIn,
        });

        const auditSelect = vi.fn().mockReturnValue({
            eq: auditEq,
        });

        const taskSelect = vi.fn().mockReturnValue({
            in: taskIn,
        });

        const from = vi.mocked(supabase.from);

        from.mockImplementation(((table: string) => {
            if (table === 'tasks') {
                return { select: taskSelect } as never;
            }

            return { select: auditSelect } as never;
        }) as typeof supabase.from);

        const result = await getAuditLogs('task', 'task-001');

        expect(taskIn).toHaveBeenNthCalledWith(1, 'parent_task_id', ['task-001']);
        expect(taskIn).toHaveBeenNthCalledWith(2, 'parent_task_id', ['task-002']);
        expect(taskIn).toHaveBeenNthCalledWith(3, 'parent_task_id', ['task-003']);

        expect(auditEq).toHaveBeenCalledWith('entity', 'task');
        expect(auditIn).toHaveBeenCalledWith('entity_id', ['task-001', 'task-002', 'task-003']);

        expect(result).toEqual([mockAudit]);
    });

    it('adds an audit log for the logged-in user', async () => {
        vi.mocked(supabase.auth.getUser).mockResolvedValue({
            data: {
                user: { id: 'user-001' },
            },
            error: null,
        } as never);

        const single = vi.fn().mockResolvedValue({
            data: mockAudit,
            error: null,
        });

        const select = vi.fn().mockReturnValue({ single });
        const insert = vi.fn().mockReturnValue({ select });
        const from = vi.mocked(supabase.from);

        from.mockReturnValue({ insert } as never);

        const result = await addAuditLog({
            entity: 'task',
            entityId: 'task-001',
            action: 'updated',
            changes: mockAudit.changes,
        });

        expect(insert).toHaveBeenCalledWith({
            user_id: 'user-001',
            entity: 'task',
            entity_id: 'task-001',
            action: 'updated',
            changes: mockAudit.changes,
        });

        expect(result).toEqual(mockAudit);
    });
});
