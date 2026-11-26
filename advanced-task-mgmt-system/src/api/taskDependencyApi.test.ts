import { beforeEach, describe, expect, it, vi } from 'vitest';
import { supabase } from './supabase';
import { createTaskDependency } from './taskDependencyApi';
import type { TaskDependency } from '../types/task';

vi.mock('./supabase', () => ({
    supabase: {
        from: vi.fn(),
    },
}));

type DependencyTaskRecord = {
    id: string;
    project_id: string | null;
    parent_task_id: string | null;
    archived_at: string | null;
    deleted_at: string | null;
};

const createTaskRecord = (
    id: string,
    overrides: Partial<DependencyTaskRecord> = {},
): DependencyTaskRecord => ({
    id,
    project_id: 'project-001',
    parent_task_id: null,
    archived_at: null,
    deleted_at: null,
    ...overrides,
});

function mockDependencyQueries(
    taskRecords: DependencyTaskRecord[],
    existingDependency: { id: string } | null = null,
) {
    const insert = vi.fn();

    const taskSelect = vi.fn().mockReturnValue({
        in: vi.fn().mockResolvedValue({
            data: taskRecords,
            error: null,
        }),
    });

    const maybeSingle = vi.fn().mockResolvedValue({
        data: existingDependency,
        error: null,
    });

    const dependencySelect = vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
                maybeSingle,
            }),
        }),
    });

    vi.mocked(supabase.from).mockImplementation((table) => {
        if (table === 'tasks') {
            return { select: taskSelect } as never;
        }

        return {
            select: dependencySelect,
            insert,
        } as never;
    });

    return { maybeSingle, insert };
}

const existingTasks = [
    createTaskRecord('task-001'),
    createTaskRecord('task-002'),
];

describe('Task dependency API validation', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('rejects a task depending on itself', async () => {
        await expect(
            createTaskDependency('task-001', 'task-001', []),
        ).rejects.toThrow('A task cannot depend on itself.');

        expect(supabase.from).not.toHaveBeenCalled();
    });

    it('rejects a dependency when either task cannot be found', async () => {
        mockDependencyQueries([existingTasks[0]]);

        await expect(
            createTaskDependency('task-001', 'task-002', []),
        ).rejects.toThrow('Unable to find both tasks for this dependency.');
    });

    it('rejects dependencies involving subtasks', async () => {
        mockDependencyQueries([
            createTaskRecord('task-001', {
                parent_task_id: 'parent-001',
            }),
            existingTasks[1],
        ]);

        await expect(
            createTaskDependency('task-001', 'task-002', []),
        ).rejects.toThrow(
            'Dependencies can only be created between active main tasks.',
        );
    });

    it('rejects dependencies involving archived tasks', async () => {
        mockDependencyQueries([
            existingTasks[0],
            createTaskRecord('task-002', {
                archived_at: '2026-11-20T00:00:00.000Z',
            }),
        ]);

        await expect(
            createTaskDependency('task-001', 'task-002', []),
        ).rejects.toThrow(
            'Dependencies can only be created between active main tasks.',
        );
    });

    it('rejects dependencies involving deleted tasks', async () => {
        mockDependencyQueries([
            createTaskRecord('task-001', {
                deleted_at: '2026-11-20T00:00:00.000Z',
            }),
            existingTasks[1],
        ]);

        await expect(
            createTaskDependency('task-001', 'task-002', []),
        ).rejects.toThrow(
            'Dependencies can only be created between active main tasks.',
        );
    });

    it('rejects dependencies between different projects', async () => {
        mockDependencyQueries([
            existingTasks[0],
            createTaskRecord('task-002', {
                project_id: 'project-002',
            }),
        ]);

        await expect(
            createTaskDependency('task-001', 'task-002', []),
        ).rejects.toThrow(
            'Tasks must belong to the same project to create a dependency.',
        );
    });

    it('rejects duplicate dependencies already in shared state', async () => {
        const { maybeSingle } = mockDependencyQueries(existingTasks);

        const existingDependencies: TaskDependency[] = [
            {
                id: 'dependency-001',
                task_id: 'task-001',
                depends_on_task_id: 'task-002',
            },
        ];

        await expect(
            createTaskDependency('task-001', 'task-002', existingDependencies),
        ).rejects.toThrow('This task dependency already exists.');

        expect(maybeSingle).not.toHaveBeenCalled();
    });

    it('rejects duplicate dependencies already in the database', async () => {
        mockDependencyQueries(existingTasks, { id: 'dependency-001' });

        await expect(
            createTaskDependency('task-001', 'task-002', []),
        ).rejects.toThrow('This task dependency already exists.');
    });
});
