import { beforeEach, describe, expect, it, vi } from 'vitest';
import { supabase } from './supabase';
import { createTask, duplicateTask, updateTask, deleteTask } from './taskApi';
import { addAuditLog } from './auditApi';
import { getTaskTagIds, saveTaskTagIds } from './tagApi';
import type { Task } from '../types/task';
import type { Audit } from '../types/audit';

vi.mock('./supabase', () => ({
    supabase: {
        from: vi.fn(),
        rpc: vi.fn(),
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

const mockAuditLog: Audit = {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    user_id: null,
    entity: 'task',
    entity_id: '11111111-1111-4111-8111-111111111111',
    action: 'created',
    changes: null,
    changed_at: '2026-11-27T00:00:00.000Z',
};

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

describe('Task API creation', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('creates a task through Supabase and returns the created record', async () => {
        const taskInput = {
            title: 'Prepare integration test',
            priority: 'Medium' as const,
            status: 'To Do' as const,
            description: 'Verify task creation through the API',
            project_id: null,
            section_id: null,
            parent_task_id: null,
            assignee_id: null,
        };

        const createdTask: Task = {
            ...originalTask,
            id: '11111111-1111-4111-8111-111111111111',
            ...taskInput,
            created_at: '2026-11-27T00:00:00.000Z',
            updated_at: '2026-11-27T00:00:00.000Z',
        };

        const insert = vi.fn().mockResolvedValue({
            error: null,
        });

        const single = vi.fn().mockResolvedValue({
            data: createdTask,
            error: null,
        });

        const eq = vi.fn().mockReturnValue({ single });
        const select = vi.fn().mockReturnValue({ eq });

        vi.mocked(supabase.from).mockReturnValue({
            insert,
            select,
        } as never);

        vi.spyOn(crypto, 'randomUUID').mockReturnValue(
            '11111111-1111-4111-8111-111111111111',
        );

        vi.mocked(addAuditLog).mockResolvedValue(mockAuditLog);

        const result = await createTask(taskInput);

        expect(insert).toHaveBeenCalledWith({
            ...taskInput,
            id: createdTask.id,
        });

        expect(select).toHaveBeenCalledWith('*');
        expect(eq).toHaveBeenCalledWith('id', createdTask.id);
        expect(single).toHaveBeenCalled();

        expect(result).toEqual(createdTask);

        expect(addAuditLog).toHaveBeenCalledWith({
            entity: 'task',
            entityId: createdTask.id,
            action: 'created',
            changes: {
                title: {
                    old: null,
                    new: createdTask.title,
                },
            },
        });
    });

    it('creates a task with the correct project and section relationships', async () => {
        const taskInput = {
            title: 'Prepare project report',
            priority: 'High' as const,
            status: 'To Do' as const,
            description: 'Task assigned to a project',
            project_id: 'project-001',
            section_id: 'section-001',
            parent_task_id: null,
            assignee_id: null,
        };

        const createdTask: Task = {
            ...originalTask,
            id: '33333333-3333-4333-8333-333333333333',
            ...taskInput,
        };

        const insert = vi.fn().mockResolvedValue({
            error: null,
        });

        const single = vi.fn().mockResolvedValue({
            data: createdTask,
            error: null,
        });

        const eq = vi.fn().mockReturnValue({ single });
        const select = vi.fn().mockReturnValue({ eq });

        vi.mocked(supabase.from)
            .mockReturnValueOnce({
                insert,
            } as never)
            .mockReturnValueOnce({
                select,
            } as never);

        vi.spyOn(crypto, 'randomUUID').mockReturnValue(
            '33333333-3333-4333-8333-333333333333',
        );
        vi.mocked(addAuditLog).mockResolvedValue(mockAuditLog);

        const result = await createTask(taskInput);

        expect(insert).toHaveBeenCalledWith({
            ...taskInput,
            id: createdTask.id,
        });

        expect(result).toEqual(createdTask);
        expect(result.project_id).toBe('project-001');
        expect(result.section_id).toBe('section-001');
    });

    it('throws an error when inserting a task fails', async () => {
        const databaseError = new Error('Failed to insert task');

        const insert = vi.fn().mockResolvedValue({
            error: databaseError,
        });

        vi.mocked(supabase.from).mockReturnValue({
            insert,
        } as never);

        await expect(
            createTask({
                title: 'Failed task',
                priority: 'Medium',
                status: 'To Do',
            }),
        ).rejects.toThrow('Failed to insert task');

        expect(insert).toHaveBeenCalled();
        expect(addAuditLog).not.toHaveBeenCalled();
    });

    it('throws an error when retrieving the created task fails', async () => {
        const databaseError = new Error('Failed to retrieve created task');

        const insert = vi.fn().mockResolvedValue({
            error: null,
        });

        const single = vi.fn().mockResolvedValue({
            data: null,
            error: databaseError,
        });

        const eq = vi.fn().mockReturnValue({ single });
        const select = vi.fn().mockReturnValue({ eq });

        vi.mocked(supabase.from)
            .mockReturnValueOnce({
                insert,
            } as never)
            .mockReturnValueOnce({
                select,
            } as never);

        await expect(
            createTask({
                title: 'Failed retrieval task',
                priority: 'Medium',
                status: 'To Do',
            }),
        ).rejects.toThrow('Failed to retrieve created task');

        expect(single).toHaveBeenCalled();
        expect(addAuditLog).not.toHaveBeenCalled();
    });

    it('throws an error when a network connection fails during task creation', async () => {
        const networkError = new Error('Network request failed');

        const insert = vi.fn().mockResolvedValue({
            error: networkError,
        });

        vi.mocked(supabase.from).mockReturnValue({
            insert,
        } as never);

        await expect(
            createTask({
                title: 'Network failure task',
                priority: 'Medium',
                status: 'To Do',
            }),
        ).rejects.toThrow('Network request failed');

        expect(insert).toHaveBeenCalled();
        expect(addAuditLog).not.toHaveBeenCalled();
    });

    it('handles an empty response when retrieving the created task', async () => {
        const insert = vi.fn().mockResolvedValue({
            error: null,
        });

        const single = vi.fn().mockResolvedValue({
            data: null,
            error: null,
        });

        const eq = vi.fn().mockReturnValue({ single });
        const select = vi.fn().mockReturnValue({ eq });

        vi.mocked(supabase.from)
            .mockReturnValueOnce({
                insert,
            } as never)
            .mockReturnValueOnce({
                select,
            } as never);

        await expect(
            createTask({
                title: 'Unexpected response task',
                priority: 'Medium',
                status: 'To Do',
            }),
        ).rejects.toThrow('Unable to retrieve the created task.');

        expect(single).toHaveBeenCalled();
        expect(addAuditLog).not.toHaveBeenCalled();
    });
});

describe('Task API editing', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('updates an existing task through Supabase and returns the updated record', async () => {
        const updatedTask: Task = {
            ...originalTask,
            title: 'Updated report',
            updated_at: '2026-11-27T00:00:00.000Z',
        };

        // Mock retrieving the existing task.
        const existingSingle = vi.fn().mockResolvedValue({
            data: originalTask,
            error: null,
        });

        const existingIs = vi.fn().mockReturnValue({
            single: existingSingle,
        });

        const existingEq = vi.fn().mockReturnValue({
            is: existingIs,
        });

        const existingSelect = vi.fn().mockReturnValue({
            eq: existingEq,
        });

        // Mock updating and retrieving the updated task.
        const updatedSingle = vi.fn().mockResolvedValue({
            data: updatedTask,
            error: null,
        });

        const updatedSelect = vi.fn().mockReturnValue({
            single: updatedSingle,
        });

        const updatedIs = vi.fn().mockReturnValue({
            select: updatedSelect,
        });

        const updatedEq = vi.fn().mockReturnValue({
            is: updatedIs,
        });

        const update = vi.fn().mockReturnValue({
            eq: updatedEq,
        });

        vi.mocked(supabase.from)
            .mockReturnValueOnce({
                select: existingSelect,
            } as never)
            .mockReturnValueOnce({
                update,
            } as never);

        vi.mocked(addAuditLog).mockResolvedValue(mockAuditLog);

        const result = await updateTask(originalTask.id, {
            title: 'Updated report',
        });

        expect(existingSelect).toHaveBeenCalledWith('*');
        expect(existingEq).toHaveBeenCalledWith('id', originalTask.id);

        expect(update).toHaveBeenCalledWith(
            expect.objectContaining({
                title: 'Updated report',
            }),
        );

        expect(result).toEqual(updatedTask);
        expect(addAuditLog).toHaveBeenCalled();
    });

    it('completes a subtask through Supabase and records the status change', async () => {
        const subtask: Task = {
            ...originalTask,
            id: 'task-sub-001',
            parent_task_id: originalTask.id,
            title: 'Review report',
            status: 'To Do',
        };

        const completedSubtask: Task = {
            ...subtask,
            status: 'Done',
            updated_at: '2026-11-27T00:00:00.000Z',
        };

        // Mock retrieving the existing subtask.
        const existingSingle = vi.fn().mockResolvedValue({
            data: subtask,
            error: null,
        });

        const existingIs = vi.fn().mockReturnValue({
            single: existingSingle,
        });

        const existingEq = vi.fn().mockReturnValue({
            is: existingIs,
        });

        const existingSelect = vi.fn().mockReturnValue({
            eq: existingEq,
        });

        // Mock updating and retrieving the completed subtask.
        const updatedSingle = vi.fn().mockResolvedValue({
            data: completedSubtask,
            error: null,
        });

        const updatedSelect = vi.fn().mockReturnValue({
            single: updatedSingle,
        });

        const updatedIs = vi.fn().mockReturnValue({
            select: updatedSelect,
        });

        const updatedEq = vi.fn().mockReturnValue({
            is: updatedIs,
        });

        const update = vi.fn().mockReturnValue({
            eq: updatedEq,
        });

        vi.mocked(supabase.from)
            .mockReturnValueOnce({
                select: existingSelect,
            } as never)
            .mockReturnValueOnce({
                update,
            } as never);

        vi.mocked(addAuditLog).mockResolvedValue(mockAuditLog);

        const result = await updateTask(subtask.id, {
            status: 'Done',
        });

        expect(update).toHaveBeenCalledWith({
            status: 'Done',
        });

        expect(result).toEqual(completedSubtask);
        expect(result.parent_task_id).toBe(originalTask.id);
        expect(result.status).toBe('Done');

        expect(addAuditLog).toHaveBeenCalledWith(
            expect.objectContaining({
                entity: 'task',
                entityId: subtask.id,
                action: 'updated',
            }),
        );
    });

    it('updates a task status through Supabase and returns the updated record', async () => {
        const updatedTask: Task = {
            ...originalTask,
            status: 'Done',
            updated_at: '2026-11-27T00:00:00.000Z',
        };

        const existingSingle = vi.fn().mockResolvedValue({
            data: originalTask,
            error: null,
        });

        const existingIs = vi.fn().mockReturnValue({
            single: existingSingle,
        });

        const existingEq = vi.fn().mockReturnValue({
            is: existingIs,
        });

        const existingSelect = vi.fn().mockReturnValue({
            eq: existingEq,
        });

        const updatedSingle = vi.fn().mockResolvedValue({
            data: updatedTask,
            error: null,
        });

        const updatedSelect = vi.fn().mockReturnValue({
            single: updatedSingle,
        });

        const updatedIs = vi.fn().mockReturnValue({
            select: updatedSelect,
        });

        const updatedEq = vi.fn().mockReturnValue({
            is: updatedIs,
        });

        const update = vi.fn().mockReturnValue({
            eq: updatedEq,
        });

        vi.mocked(supabase.from)
            .mockReturnValueOnce({
                select: existingSelect,
            } as never)
            .mockReturnValueOnce({
                update,
            } as never);

        vi.mocked(addAuditLog).mockResolvedValue(mockAuditLog);

        const result = await updateTask(originalTask.id, {
            status: 'Done',
        });

        expect(update).toHaveBeenCalledWith(
            expect.objectContaining({
                status: 'Done',
            }),
        );

        expect(result.status).toBe('Done');
        expect(result).toEqual(updatedTask);
        expect(addAuditLog).toHaveBeenCalled();
    });

    it('updates a task project assignment through the Supabase RPC', async () => {
        const updatedTask: Task = {
            ...originalTask,
            project_id: 'project-001',
            section_id: 'section-001',
        };

        const existingSingle = vi.fn().mockResolvedValue({
            data: originalTask,
            error: null,
        });

        const existingIs = vi.fn().mockReturnValue({
            single: existingSingle,
        });

        const existingEq = vi.fn().mockReturnValue({
            is: existingIs,
        });

        const existingSelect = vi.fn().mockReturnValue({
            eq: existingEq,
        });

        const updatedSingle = vi.fn().mockResolvedValue({
            data: updatedTask,
            error: null,
        });

        const updatedIs = vi.fn().mockReturnValue({
            single: updatedSingle,
        });

        const updatedEq = vi.fn().mockReturnValue({
            is: updatedIs,
        });

        const updatedSelect = vi.fn().mockReturnValue({
            eq: updatedEq,
        });

        vi.mocked(supabase.from)
            .mockReturnValueOnce({
                select: existingSelect,
            } as never)
            .mockReturnValueOnce({
                select: updatedSelect,
            } as never);

        vi.mocked(supabase.rpc).mockResolvedValue({
            error: null,
        } as never);

        vi.mocked(addAuditLog).mockResolvedValue(mockAuditLog);

        const result = await updateTask('task-001', {
            project_id: 'project-001',
            section_id: 'section-001',
        });

        expect(supabase.rpc).toHaveBeenCalledWith('update_task_project_assignment', {
            p_task_id: 'task-001',
            p_project_id: 'project-001',
            p_section_id: 'section-001',
        });

        expect(result).toEqual(updatedTask);
        expect(result.project_id).toBe('project-001');
        expect(result.section_id).toBe('section-001');
    });

    it('handles an empty response after updating a task project assignment', async () => {
        const existingSingle = vi.fn().mockResolvedValue({
            data: originalTask,
            error: null,
        });

        const existingIs = vi.fn().mockReturnValue({ single: existingSingle });
        const existingEq = vi.fn().mockReturnValue({ is: existingIs });
        const existingSelect = vi.fn().mockReturnValue({ eq: existingEq });

        const updatedSingle = vi.fn().mockResolvedValue({
            data: null,
            error: null,
        });

        const updatedIs = vi.fn().mockReturnValue({ single: updatedSingle });
        const updatedEq = vi.fn().mockReturnValue({ is: updatedIs });
        const updatedSelect = vi.fn().mockReturnValue({ eq: updatedEq });

        vi.mocked(supabase.from)
            .mockReturnValueOnce({
                select: existingSelect,
            } as never)
            .mockReturnValueOnce({
                select: updatedSelect,
            } as never);

        vi.mocked(supabase.rpc).mockResolvedValue({
            error: null,
        } as never);

        await expect(
            updateTask(originalTask.id, {
                project_id: 'project-001',
                section_id: 'section-001',
            }),
        ).rejects.toThrow('Unable to retrieve the updated task.');

        expect(supabase.rpc).toHaveBeenCalled();
        expect(updatedSingle).toHaveBeenCalled();
        expect(addAuditLog).not.toHaveBeenCalled();
    });

    it('throws an error when retrieving an existing task fails', async () => {
        const databaseError = new Error('Failed to retrieve existing task');

        const single = vi.fn().mockResolvedValue({
            data: null,
            error: databaseError,
        });

        const is = vi.fn().mockReturnValue({ single });
        const eq = vi.fn().mockReturnValue({ is });
        const select = vi.fn().mockReturnValue({ eq });

        vi.mocked(supabase.from).mockReturnValue({
            select,
        } as never);

        await expect(
            updateTask(originalTask.id, {
                title: 'Updated report',
            }),
        ).rejects.toThrow('Failed to retrieve existing task');

        expect(single).toHaveBeenCalled();
        expect(addAuditLog).not.toHaveBeenCalled();
    });

    it('handles an empty response when retrieving an existing task', async () => {
        const single = vi.fn().mockResolvedValue({
            data: null,
            error: null,
        });

        const is = vi.fn().mockReturnValue({ single });
        const eq = vi.fn().mockReturnValue({ is });
        const select = vi.fn().mockReturnValue({ eq });

        vi.mocked(supabase.from).mockReturnValue({
            select,
        } as never);

        await expect(
            updateTask(originalTask.id, {
                title: 'Updated report',
            }),
        ).rejects.toThrow('Unable to retrieve the existing task.');

        expect(single).toHaveBeenCalled();
        expect(addAuditLog).not.toHaveBeenCalled();
    });

    it('handles an empty response when retrieving the updated task', async () => {
        const existingSingle = vi.fn().mockResolvedValue({
            data: originalTask,
            error: null,
        });

        const existingIs = vi.fn().mockReturnValue({ single: existingSingle });
        const existingEq = vi.fn().mockReturnValue({ is: existingIs });
        const existingSelect = vi.fn().mockReturnValue({ eq: existingEq });

        const updatedSingle = vi.fn().mockResolvedValue({
            data: null,
            error: null,
        });

        const updatedSelect = vi.fn().mockReturnValue({ single: updatedSingle });
        const updatedIs = vi.fn().mockReturnValue({ select: updatedSelect });
        const updatedEq = vi.fn().mockReturnValue({ is: updatedIs });
        const update = vi.fn().mockReturnValue({ eq: updatedEq });

        vi.mocked(supabase.from)
            .mockReturnValueOnce({
                select: existingSelect,
            } as never)
            .mockReturnValueOnce({
                update,
            } as never);

        await expect(
            updateTask(originalTask.id, {
                title: 'Updated report',
            }),
        ).rejects.toThrow('Unable to retrieve the updated task.');

        expect(updatedSingle).toHaveBeenCalled();
        expect(addAuditLog).not.toHaveBeenCalled();
    });

    it('throws an error when updating an existing task fails', async () => {
        const databaseError = new Error('Failed to update task');

        const existingSingle = vi.fn().mockResolvedValue({
            data: originalTask,
            error: null,
        });

        const existingIs = vi.fn().mockReturnValue({
            single: existingSingle,
        });

        const existingEq = vi.fn().mockReturnValue({
            is: existingIs,
        });

        const existingSelect = vi.fn().mockReturnValue({
            eq: existingEq,
        });

        const updatedSingle = vi.fn().mockResolvedValue({
            data: null,
            error: databaseError,
        });

        const updatedSelect = vi.fn().mockReturnValue({
            single: updatedSingle,
        });

        const updatedIs = vi.fn().mockReturnValue({
            select: updatedSelect,
        });

        const updatedEq = vi.fn().mockReturnValue({
            is: updatedIs,
        });

        const update = vi.fn().mockReturnValue({
            eq: updatedEq,
        });

        vi.mocked(supabase.from)
            .mockReturnValueOnce({
                select: existingSelect,
            } as never)
            .mockReturnValueOnce({
                update,
            } as never);

        await expect(
            updateTask(originalTask.id, {
                title: 'Updated report',
            }),
        ).rejects.toThrow('Failed to update task');

        expect(update).toHaveBeenCalled();
        expect(addAuditLog).not.toHaveBeenCalled();
    });
});

describe('Task API deletion', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('soft-deletes a task through Supabase and records the audit log', async () => {
        const deletedTask: Task = {
            ...originalTask,
            deleted_at: '2026-11-27T00:00:00.000Z',
        };

        // Mock retrieving active tasks.
        const existingIs = vi.fn().mockResolvedValue({
            data: [originalTask],
            error: null,
        });

        const existingSelect = vi.fn().mockReturnValue({
            is: existingIs,
        });

        // Mock updating the task's deleted_at field.
        const updatedSelect = vi.fn().mockResolvedValue({
            data: [deletedTask],
            error: null,
        });

        const updatedIs = vi.fn().mockReturnValue({
            select: updatedSelect,
        });

        const updateIn = vi.fn().mockReturnValue({
            is: updatedIs,
        });

        const update = vi.fn().mockReturnValue({
            in: updateIn,
        });

        vi.mocked(supabase.from)
            .mockReturnValueOnce({
                select: existingSelect,
            } as never)
            .mockReturnValueOnce({
                update,
            } as never);

        vi.mocked(addAuditLog).mockResolvedValue(mockAuditLog);

        const result = await deleteTask(originalTask.id);

        expect(existingSelect).toHaveBeenCalledWith('*');
        expect(existingIs).toHaveBeenCalledWith('deleted_at', null);

        expect(update).toHaveBeenCalledWith({
            deleted_at: expect.any(String),
        });

        expect(updateIn).toHaveBeenCalledWith('id', [originalTask.id]);
        expect(updatedIs).toHaveBeenCalledWith('deleted_at', null);

        expect(result).toEqual(deletedTask);

        expect(addAuditLog).toHaveBeenCalledWith({
            entity: 'task',
            entityId: originalTask.id,
            action: 'deleted',
            changes: {
                title: {
                    old: originalTask.title,
                    new: null,
                },
            },
        });
    });

    it('throws an error when retrieving active tasks for deletion fails', async () => {
        const databaseError = new Error('Failed to retrieve active tasks');

        const is = vi.fn().mockResolvedValue({
            data: null,
            error: databaseError,
        });

        const select = vi.fn().mockReturnValue({ is });

        vi.mocked(supabase.from).mockReturnValue({
            select,
        } as never);

        await expect(deleteTask(originalTask.id)).rejects.toThrow(
            'Failed to retrieve active tasks',
        );

        expect(is).toHaveBeenCalledWith('deleted_at', null);
        expect(addAuditLog).not.toHaveBeenCalled();
    });

    it('throws an error when the task deletion request fails', async () => {
        const databaseError = new Error('Failed to delete task');

        const existingIs = vi.fn().mockResolvedValue({
            data: [originalTask],
            error: null,
        });

        const existingSelect = vi.fn().mockReturnValue({
            is: existingIs,
        });

        const updatedSelect = vi.fn().mockResolvedValue({
            data: null,
            error: databaseError,
        });

        const updatedIs = vi.fn().mockReturnValue({
            select: updatedSelect,
        });

        const updateIn = vi.fn().mockReturnValue({
            is: updatedIs,
        });

        const update = vi.fn().mockReturnValue({
            in: updateIn,
        });

        vi.mocked(supabase.from)
            .mockReturnValueOnce({
                select: existingSelect,
            } as never)
            .mockReturnValueOnce({
                update,
            } as never);

        await expect(deleteTask(originalTask.id)).rejects.toThrow('Failed to delete task');

        expect(update).toHaveBeenCalled();
        expect(addAuditLog).not.toHaveBeenCalled();
    });
});

describe('Task API subtask creation', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('creates a subtask under its parent task through Supabase', async () => {
        const subtaskInput = {
            title: 'Review report',
            priority: 'Medium' as const,
            status: 'To Do' as const,
            description: '',
            project_id: null,
            section_id: null,
            parent_task_id: originalTask.id,
            assignee_id: null,
        };

        const createdSubtask: Task = {
            ...originalTask,
            id: '22222222-2222-4222-8222-222222222222',
            ...subtaskInput,
        };

        // Mock retrieving active tasks for parent validation.
        const validationIs = vi.fn().mockResolvedValue({
            data: [originalTask],
            error: null,
        });

        const validationSelect = vi.fn().mockReturnValue({
            is: validationIs,
        });

        // Mock inserting and retrieving the new subtask.
        const insert = vi.fn().mockResolvedValue({
            error: null,
        });

        const single = vi.fn().mockResolvedValue({
            data: createdSubtask,
            error: null,
        });

        const eq = vi.fn().mockReturnValue({
            single,
        });

        const select = vi.fn().mockReturnValue({
            eq,
        });

        vi.mocked(supabase.from)
            .mockReturnValueOnce({
                select: validationSelect,
            } as never)
            .mockReturnValueOnce({
                insert,
            } as never)
            .mockReturnValueOnce({
                select,
            } as never);

        vi.spyOn(crypto, 'randomUUID').mockReturnValue(
            '22222222-2222-4222-8222-222222222222',
        );
        vi.mocked(addAuditLog).mockResolvedValue(mockAuditLog);

        const result = await createTask(subtaskInput);

        expect(validationSelect).toHaveBeenCalledWith('*');
        expect(validationIs).toHaveBeenCalledWith('deleted_at', null);

        expect(insert).toHaveBeenCalledWith({
            ...subtaskInput,
            id: createdSubtask.id,
        });

        expect(result).toEqual(createdSubtask);
        expect(result.parent_task_id).toBe(originalTask.id);
    });
});
