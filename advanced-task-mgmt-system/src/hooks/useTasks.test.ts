import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { Task, TaskDependency } from '../types/task';
import { useTasks } from './useTasks';

const mocks = vi.hoisted(() => ({
    tasks: [] as unknown[],
    dispatch: vi.fn(),
    refreshData: vi.fn(),
    showToast: vi.fn(),
    getTaskDependencies: vi.fn(),
    getTasks: vi.fn(),
    createTask: vi.fn(),
    updateTask: vi.fn(),
    deleteTask: vi.fn(),
    restoreTask: vi.fn(),
}));

vi.mock('../state/StateContext', () => ({
    useTaskState: () => ({
        tasks: mocks.tasks,
        dispatch: mocks.dispatch,
    }),
    useAppStatus: () => ({
        refreshData: mocks.refreshData,
    }),
}));

vi.mock('../state/ToastContext', () => ({
    useToast: () => ({
        showToast: mocks.showToast,
    }),
}));

vi.mock('../api/taskDependencyApi', () => ({
    getTaskDependencies: mocks.getTaskDependencies,
}));

vi.mock('../api/taskApi', () => ({
    createTask: mocks.createTask,
    getTasks: mocks.getTasks,
    updateTask: mocks.updateTask,
    deleteTask: mocks.deleteTask,
    restoreTask: mocks.restoreTask,
    duplicateTask: vi.fn(),
    archiveTask: vi.fn(),
    restoreArchivedTask: vi.fn(),
    getRecurringOccurrence: vi.fn(),
    createRecurringOccurrence: vi.fn(),
}));

const currentTask: Task = {
    id: 'task-001',
    project_id: null,
    section_id: null,
    parent_task_id: null,
    assignee_id: null,
    created_by: 'user-001',
    recurrence_source_id: null,
    title: 'Prepare report',
    description: null,
    priority: 'Medium',
    status: 'In Progress',
    start_date: null,
    due_date: null,
    recurrence: null,
    created_at: '2026-11-20T00:00:00.000Z',
    updated_at: '2026-11-20T00:00:00.000Z',
    archived_at: null,
    deleted_at: null,
};

const requiredTask: Task = {
    ...currentTask,
    id: 'task-002',
    title: 'Complete research',
    status: 'Done',
};

const subtaskTask: Task = {
    ...currentTask,
    id: 'subtask-001',
    parent_task_id: 'task-001',
    title: 'Write introduction',
    status: 'In Progress',
};

const dependency: TaskDependency = {
    id: 'dependency-001',
    task_id: 'task-001',
    depends_on_task_id: 'task-002',
};

describe('useTasks task completion', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        mocks.tasks = [currentTask];
        mocks.getTaskDependencies.mockResolvedValue([]);
        mocks.getTasks.mockResolvedValue([currentTask]);
        mocks.updateTask.mockImplementation(async (_taskId, updates) => ({
            ...currentTask,
            ...updates,
        }));
        mocks.deleteTask.mockResolvedValue(currentTask);
        mocks.restoreTask.mockResolvedValue([currentTask]);
        mocks.refreshData.mockResolvedValue(undefined);
    });

    it('completes a task without dependencies', async () => {
        const { result } = renderHook(() => useTasks());

        let success = false;

        await act(async () => {
            success = await result.current.editTask('task-001', {
                status: 'Done',
            });
        });

        expect(success).toBe(true);
        expect(mocks.updateTask).toHaveBeenCalledWith(
            'task-001',
            { status: 'Done' },
            undefined,
        );
        expect(mocks.dispatch).toHaveBeenCalledWith({
            type: 'UPDATE_TASK',
            payload: expect.objectContaining({ status: 'Done' }),
        });
    });

    it('completes a task when all required tasks are already completed', async () => {
        mocks.getTaskDependencies.mockResolvedValue([dependency]);
        mocks.getTasks.mockResolvedValue([currentTask, requiredTask]);

        const { result } = renderHook(() => useTasks());

        let success = false;

        await act(async () => {
            success = await result.current.editTask('task-001', {
                status: 'Done',
            });
        });

        expect(success).toBe(true);
        expect(mocks.updateTask).toHaveBeenCalledTimes(1);
    });

    it('rejects completion when a required task is incomplete', async () => {
        const incompleteTask = {
            ...requiredTask,
            status: 'In Progress' as const,
        };

        mocks.getTaskDependencies.mockResolvedValue([dependency]);
        mocks.getTasks.mockResolvedValue([currentTask, incompleteTask]);

        const { result } = renderHook(() => useTasks());

        let success = true;

        await act(async () => {
            success = await result.current.editTask('task-001', {
                status: 'Done',
            });
        });

        expect(success).toBe(false);
        expect(mocks.updateTask).not.toHaveBeenCalled();
        expect(mocks.showToast).toHaveBeenCalledWith(
            'Cannot complete this yet. Finish "Complete research" first.',
            'error',
        );
    });

    it('rejects completion when a required task cannot be found', async () => {
        mocks.getTaskDependencies.mockResolvedValue([dependency]);
        mocks.getTasks.mockResolvedValue([currentTask]);

        const { result } = renderHook(() => useTasks());

        let success = true;

        await act(async () => {
            success = await result.current.editTask('task-001', {
                status: 'Done',
            });
        });

        expect(success).toBe(false);
        expect(mocks.updateTask).not.toHaveBeenCalled();
        expect(mocks.showToast).toHaveBeenCalledWith(
            'Cannot complete this yet. Finish "the required task" first.',
            'error',
        );
    });

    it('returns false when the task update API request fails', async () => {
        mocks.updateTask.mockRejectedValue(new Error('Network error'));

        const { result } = renderHook(() => useTasks());

        let success = true;

        await act(async () => {
            success = await result.current.editTask('task-001', {
                status: 'Done',
            });
        });

        expect(success).toBe(false);
        expect(mocks.dispatch).not.toHaveBeenCalled();
        expect(mocks.showToast).toHaveBeenCalledWith(
            'Failed to update task "Prepare report".',
            'error',
        );
    });

    it('deletes a task successfully', async () => {
        const { result } = renderHook(() => useTasks());

        let success = false;

        await act(async () => {
            success = await result.current.removeTask('task-001');
        });

        expect(success).toBe(true);
        expect(mocks.deleteTask).toHaveBeenCalledWith('task-001');
        expect(mocks.dispatch).toHaveBeenCalledWith({
            type: 'DELETE_TASK',
            payload: 'task-001',
        });
        expect(mocks.showToast).toHaveBeenCalledWith(
            'Task "Prepare report" deleted.',
            'success',
            expect.objectContaining({
                label: 'Undo',
                onClick: expect.any(Function),
            }),
        );
    });

    it('returns false when the task deletion API request fails', async () => {
        mocks.deleteTask.mockRejectedValue(new Error('Network error'));

        const { result } = renderHook(() => useTasks());

        let success = true;

        await act(async () => {
            success = await result.current.removeTask('task-001');
        });

        expect(success).toBe(false);
        expect(mocks.dispatch).not.toHaveBeenCalled();
        expect(mocks.showToast).toHaveBeenCalledWith(
            'Failed to delete task "Prepare report".',
            'error',
        );
    });

    it('restores a deleted task when the Undo action is clicked', async () => {
        const { result } = renderHook(() => useTasks());

        await act(async () => {
            await result.current.removeTask('task-001');
        });

        const undoAction = mocks.showToast.mock.calls[0][2];

        await act(async () => {
            undoAction.onClick();
        });

        expect(mocks.restoreTask).toHaveBeenCalledWith('task-001');
        expect(mocks.dispatch).toHaveBeenCalledWith({
            type: 'RESTORE_TASKS',
            payload: [currentTask],
        });
        expect(mocks.showToast).toHaveBeenCalledWith(
            'Task "Prepare report" restored successfully.',
            'success',
        );
    });
});

describe('useTasks subtask creation', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        mocks.tasks = [currentTask];
        mocks.createTask.mockImplementation(async (task) => ({
            ...currentTask,
            ...task,
            id: 'subtask-001',
            parent_task_id: 'task-001',
        }));
    });

    it('creates a subtask successfully under a valid parent task', async () => {
        const { result } = renderHook(() => useTasks());

        let createdTask: Task | null = null;

        await act(async () => {
            createdTask = await result.current.addTaskWithResult({
                title: 'Write introduction',
                project_id: null,
                section_id: null,
                parent_task_id: 'task-001',
                assignee_id: null,
                created_by: 'user-001',
                description: null,
                priority: 'Medium',
                status: 'To Do',
                start_date: null,
                due_date: null,
                recurrence: null,
                recurrence_source_id: null,
            });
        });

        expect(createdTask).not.toBeNull();
        expect(mocks.createTask).toHaveBeenCalledTimes(1);
        expect(mocks.dispatch).toHaveBeenCalledWith({
            type: 'ADD_TASK',
            payload: expect.objectContaining({
                id: 'subtask-001',
                parent_task_id: 'task-001',
                title: 'Write introduction',
            }),
        });
        expect(mocks.showToast).toHaveBeenCalledWith(
            'Subtask "Write introduction" created successfully.',
            'success',
        );
    });

    it('rejects subtask creation when the parent task does not exist', async () => {
        const { result } = renderHook(() => useTasks());

        let createdTask: Task | null = null;

        await act(async () => {
            createdTask = await result.current.addTaskWithResult({
                title: 'Write introduction',
                project_id: null,
                section_id: null,
                parent_task_id: 'missing-task',
                assignee_id: null,
                created_by: 'user-001',
                description: null,
                priority: 'Medium',
                status: 'To Do',
                start_date: null,
                due_date: null,
                recurrence: null,
                recurrence_source_id: null,
            });
        });

        expect(createdTask).toBeNull();
        expect(mocks.createTask).not.toHaveBeenCalled();
        expect(mocks.dispatch).not.toHaveBeenCalled();
        expect(mocks.showToast).toHaveBeenCalledWith(
            'Unable to add subtask. Invalid parent task.',
            'error',
        );
    });

    it('rejects subtask creation when the parent task is archived', async () => {
        mocks.tasks = [
            {
                ...currentTask,
                archived_at: '2026-11-25T00:00:00.000Z',
            },
        ];

        const { result } = renderHook(() => useTasks());

        let createdTask: Task | null = null;

        await act(async () => {
            createdTask = await result.current.addTaskWithResult({
                title: 'Write introduction',
                project_id: null,
                section_id: null,
                parent_task_id: 'task-001',
                assignee_id: null,
                created_by: 'user-001',
                description: null,
                priority: 'Medium',
                status: 'To Do',
                start_date: null,
                due_date: null,
                recurrence: null,
                recurrence_source_id: null,
            });
        });

        expect(createdTask).toBeNull();
        expect(mocks.createTask).not.toHaveBeenCalled();
    });

    it('rejects subtask creation when the parent task is deleted', async () => {
        mocks.tasks = [
            {
                ...currentTask,
                deleted_at: '2026-11-25T00:00:00.000Z',
            },
        ];

        const { result } = renderHook(() => useTasks());

        let createdTask: Task | null = null;

        await act(async () => {
            createdTask = await result.current.addTaskWithResult({
                title: 'Write introduction',
                project_id: null,
                section_id: null,
                parent_task_id: 'task-001',
                assignee_id: null,
                created_by: 'user-001',
                description: null,
                priority: 'Medium',
                status: 'To Do',
                start_date: null,
                due_date: null,
                recurrence: null,
                recurrence_source_id: null,
            });
        });

        expect(createdTask).toBeNull();
        expect(mocks.createTask).not.toHaveBeenCalled();
    });

    it('rejects subtask creation when the title contains only whitespace', async () => {
        const { result } = renderHook(() => useTasks());

        let createdTask: Task | null = null;

        await act(async () => {
            createdTask = await result.current.addTaskWithResult({
                title: '   ',
                project_id: null,
                section_id: null,
                parent_task_id: 'task-001',
                assignee_id: null,
                created_by: 'user-001',
                description: null,
                priority: 'Medium',
                status: 'To Do',
                start_date: null,
                due_date: null,
                recurrence: null,
                recurrence_source_id: null,
            });
        });

        expect(createdTask).toBeNull();
        expect(mocks.createTask).not.toHaveBeenCalled();
        expect(mocks.showToast).toHaveBeenCalledWith(
            'Subtask title cannot be empty.',
            'error',
        );
    });

    it('rejects checklist creation beyond the maximum nesting depth', async () => {
        const subtask: Task = {
            ...currentTask,
            id: 'subtask-001',
            parent_task_id: 'task-001',
            title: 'Write introduction',
        };

        const checklist: Task = {
            ...currentTask,
            id: 'checklist-001',
            parent_task_id: 'subtask-001',
            title: 'Check grammar',
        };

        mocks.tasks = [currentTask, subtask, checklist];

        const { result } = renderHook(() => useTasks());

        let createdTask: Task | null = null;

        await act(async () => {
            createdTask = await result.current.addTaskWithResult({
                title: 'Another nested item',
                project_id: null,
                section_id: null,
                parent_task_id: 'checklist-001',
                assignee_id: null,
                created_by: 'user-001',
                description: null,
                priority: 'Medium',
                status: 'To Do',
                start_date: null,
                due_date: null,
                recurrence: null,
                recurrence_source_id: null,
            });
        });

        expect(createdTask).toBeNull();
        expect(mocks.createTask).not.toHaveBeenCalled();
        expect(mocks.showToast).toHaveBeenCalledWith(
            'Unable to add task. Invalid parent task.',
            'error',
        );
    });
});

describe('useTasks subtask completion', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        mocks.tasks = [currentTask, subtaskTask];
        mocks.getTaskDependencies.mockResolvedValue([]);
        mocks.getTasks.mockResolvedValue([currentTask, subtaskTask]);
        mocks.updateTask.mockImplementation(async (taskId, updates) => {
            const task = [currentTask, subtaskTask].find(
                (item) => item.id === taskId,
            );

            if (!task) {
                throw new Error('Task not found');
            }

            return {
                ...task,
                ...updates,
            };
        });
        mocks.refreshData.mockResolvedValue(undefined);
    });

    it('completes a subtask successfully', async () => {
        const { result } = renderHook(() => useTasks());

        let success = false;

        await act(async () => {
            success = await result.current.editTask('subtask-001', {
                status: 'Done',
            });
        });

        expect(success).toBe(true);
        expect(mocks.updateTask).toHaveBeenCalledWith(
            'subtask-001',
            { status: 'Done' },
            undefined,
        );
        expect(mocks.dispatch).toHaveBeenCalledWith({
            type: 'UPDATE_TASK',
            payload: expect.objectContaining({
                id: 'subtask-001',
                status: 'Done',
            }),
        });
        expect(mocks.showToast).toHaveBeenCalledWith(
            'Subtask "Write introduction" updated successfully.',
            'success',
        );
    });

    it('returns false when the subtask completion API request fails', async () => {
        mocks.updateTask.mockRejectedValue(new Error('Network error'));

        const { result } = renderHook(() => useTasks());

        let success = true;

        await act(async () => {
            success = await result.current.editTask('subtask-001', {
                status: 'Done',
            });
        });

        expect(success).toBe(false);
        expect(mocks.dispatch).not.toHaveBeenCalled();
        expect(mocks.showToast).toHaveBeenCalledWith(
            'Failed to update subtask "Write introduction".',
            'error',
        );
    });
});