import { beforeEach, describe, expect, it, vi } from 'vitest';
import { supabase } from './supabase';
import { createTaskDependency, deleteTaskDependency } from './taskDependencyApi';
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

    it('creates a valid task dependency through Supabase', async () => {
        const createdDependency: TaskDependency = {
            id: 'dependency-001',
            task_id: 'task-001',
            depends_on_task_id: 'task-002',
        };

        const insertSingle = vi.fn().mockResolvedValue({
            data: createdDependency,
            error: null,
        });

        const insertSelect = vi.fn().mockReturnValue({
            single: insertSingle,
        });

        const insert = vi.fn().mockReturnValue({
            select: insertSelect,
        });

        const maybeSingle = vi.fn().mockResolvedValue({
            data: null,
            error: null,
        });

        const dependencySelect = vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                    maybeSingle,
                }),
            }),
        });

        const taskSelect = vi.fn().mockReturnValue({
            in: vi.fn().mockResolvedValue({
                data: existingTasks,
                error: null,
            }),
        });

        vi.mocked(supabase.from).mockImplementation((table) => {
            if (table === 'tasks') {
                return {
                    select: taskSelect,
                } as never;
            }

            return {
                select: dependencySelect,
                insert,
            } as never;
        });

        const result = await createTaskDependency('task-001', 'task-002', []);

        expect(insert).toHaveBeenCalledWith({
            task_id: 'task-001',
            depends_on_task_id: 'task-002',
        });

        expect(insertSelect).toHaveBeenCalledWith('*');
        expect(insertSingle).toHaveBeenCalled();
        expect(result).toEqual(createdDependency);
    });

    it('rejects a dependency that would create a circular relationship', async () => {
        mockDependencyQueries(existingTasks);

        const existingDependencies: TaskDependency[] = [
            {
                id: 'dependency-001',
                task_id: 'task-002',
                depends_on_task_id: 'task-001',
            },
        ];

        await expect(
            createTaskDependency('task-001', 'task-002', existingDependencies),
        ).rejects.toThrow(
            'This dependency would create a circular relationship.',
        );
    });

    it('deletes an existing task dependency through Supabase', async () => {
        const eq = vi.fn().mockResolvedValue({
            error: null,
        });

        const deleteQuery = vi.fn().mockReturnValue({
            eq,
        });

        vi.mocked(supabase.from).mockReturnValue({
            delete: deleteQuery,
        } as never);

        await expect(
            deleteTaskDependency('dependency-001'),
        ).resolves.toBeUndefined();

        expect(supabase.from).toHaveBeenCalledWith('task_dependencies');
        expect(deleteQuery).toHaveBeenCalled();
        expect(eq).toHaveBeenCalledWith('id', 'dependency-001');
    });

    it('throws an error when retrieving task records fails', async () => {
        const databaseError = new Error('Database connection failed');

        vi.mocked(supabase.from).mockReturnValue({
            select: vi.fn().mockReturnValue({
                in: vi.fn().mockResolvedValue({
                    data: null,
                    error: databaseError,
                }),
            }),
        } as never);

        await expect(
            createTaskDependency('task-001', 'task-002', []),
        ).rejects.toThrow('Database connection failed');
    });

    it('throws an error when inserting a dependency fails', async () => {
        const databaseError = new Error('Failed to insert dependency');

        const taskSelect = vi.fn().mockReturnValue({
            in: vi.fn().mockResolvedValue({
                data: existingTasks,
                error: null,
            }),
        });

        const maybeSingle = vi.fn().mockResolvedValue({
            data: null,
            error: null,
        });

        const dependencySelect = vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                    maybeSingle,
                }),
            }),
        });

        const single = vi.fn().mockResolvedValue({
            data: null,
            error: databaseError,
        });

        const select = vi.fn().mockReturnValue({
            single,
        });

        const insert = vi.fn().mockReturnValue({
            select,
        });

        vi.mocked(supabase.from).mockImplementation((table) => {
            if (table === 'tasks') {
                return {
                    select: taskSelect,
                } as never;
            }

            return {
                select: dependencySelect,
                insert,
            } as never;
        });

        await expect(
            createTaskDependency('task-001', 'task-002', []),
        ).rejects.toThrow('Failed to insert dependency');

        expect(insert).toHaveBeenCalledWith({
            task_id: 'task-001',
            depends_on_task_id: 'task-002',
        });
    });
});
