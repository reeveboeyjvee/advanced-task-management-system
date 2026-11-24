import { beforeEach, describe, expect, it, vi } from 'vitest';
import { supabase } from './supabase';
import { duplicateTask } from './taskApi';
import { getTaskTagIds, saveTaskTagIds } from './tagApi';
import type { Task } from '../types/task';

vi.mock('./supabase', () => ({
    supabase: {
        from: vi.fn(),
        auth: {
            getUser: vi.fn(),
        },
    },
}));

vi.mock('./tagApi', () => ({
    getTaskTagIds: vi.fn(),
    saveTaskTagIds: vi.fn(),
}));

vi.mock('./auditApi', () => ({
    addAuditLog: vi.fn(),
}));

const originalTask: Task = {
    id: 'task-001',
    project_id: null,
    section_id: null,
    parent_task_id: null,
    assignee_id: 'user-002',
    created_by: 'user-002',
    recurrence_source_id: null,
    title: 'Prepare report',
    description: 'Compile the weekly report',
    priority: 'High',
    status: 'In Review',
    start_date: '2026-11-20',
    due_date: '2026-11-25',
    recurrence: null,
    position: 3,
    created_at: '2026-11-20T00:00:00.000Z',
    updated_at: '2026-11-20T00:00:00.000Z',
    archived_at: null,
    deleted_at: null,
};

describe('Task API duplication', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('copies the original task tags to the duplicated task', async () => {
        vi.mocked(supabase.auth.getUser).mockResolvedValue({
            data: { user: { id: 'user-001' } },
            error: null,
        } as never);

        vi.mocked(getTaskTagIds).mockResolvedValue(['tag-001', 'tag-002']);

        const duplicatedTask: Task = {
            ...originalTask,
            id: 'task-002',
            title: 'Prepare report (1)',
            assignee_id: 'user-001',
        };

        const insert = vi.fn().mockResolvedValue({
            data: null,
            error: null,
        });

        const single = vi.fn().mockResolvedValue({
            data: duplicatedTask,
            error: null,
        });

        const eq = vi.fn().mockReturnValue({ single });
        const select = vi.fn().mockReturnValue({ eq });
        vi.mocked(supabase.from).mockReturnValue({
            insert,
            select,
        } as never);

        vi.mocked(saveTaskTagIds).mockResolvedValue();

        const result = await duplicateTask(originalTask);

        expect(getTaskTagIds).toHaveBeenCalledWith('task-001');
        expect(saveTaskTagIds).toHaveBeenCalledWith('task-002', ['tag-001', 'tag-002']);
        expect(result).toEqual(duplicatedTask);
    });
});
