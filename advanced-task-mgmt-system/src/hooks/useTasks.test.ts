import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Task } from '../types/task';
import { useTasks } from './useTasks';

const {
    archiveTaskApi,
    createTaskMock,
    deleteTaskMock,
    dispatchMock,
    duplicateTaskApi,
    getRecurringOccurrenceMock,
    refreshDataMock,
    restoreArchivedTaskApi,
    restoreTaskMock,
    showToastMock,
    updateTaskMock,
    useAppStateMock,
    useToastMock,
} = vi.hoisted(() => ({
    archiveTaskApi: vi.fn(),
    createTaskMock: vi.fn(),
    deleteTaskMock: vi.fn(),
    dispatchMock: vi.fn(),
    duplicateTaskApi: vi.fn(),
    refreshDataMock: vi.fn(),
    restoreArchivedTaskApi: vi.fn(),
    restoreTaskMock: vi.fn(),
    showToastMock: vi.fn(),
    updateTaskMock: vi.fn(),
    useAppStateMock: vi.fn(),
    useToastMock: vi.fn(),
    getRecurringOccurrenceMock: vi.fn(),
}));

vi.mock('../api/taskApi', () => ({
    archiveTask: archiveTaskApi,
    createTask: createTaskMock,
    deleteTask: deleteTaskMock,
    duplicateTask: duplicateTaskApi,
    restoreArchivedTask: restoreArchivedTaskApi,
    restoreTask: restoreTaskMock,
    updateTask: updateTaskMock,
    getRecurringOccurrence: getRecurringOccurrenceMock,
    
}));

vi.mock('../state/StateContext', () => ({
    useAppState: useAppStateMock,
}));

vi.mock('../state/ToastContext', () => ({
    useToast: useToastMock,
}));

const task: Task = {
    id: 'task-1',
    project_id: null,
    section_id: null,
    parent_task_id: null,
    assignee_id: null,
    recurrence_source_id: null,
    title: 'Test task',
    description: null,
    priority: 'Medium',
    status: 'To Do',
    start_date: null,
    due_date: null,
    recurrence: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    archived_at: null,
    deleted_at: null,
};

describe('useTasks', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        useAppStateMock.mockReturnValue({
            tasks: [task],
            refreshData: refreshDataMock,
            dispatch: dispatchMock,
        });
        useToastMock.mockReturnValue({ showToast: showToastMock });
    });

    it('adds a created task to shared state without refreshing all data', async () => {
        createTaskMock.mockResolvedValue(task);
        const { result } = renderHook(() => useTasks());

        await expect(
            result.current.addTask({ title: task.title, priority: task.priority, status: task.status }),
        ).resolves.toBe(true);

        expect(dispatchMock).toHaveBeenCalledWith({ type: 'PREPEND_TASK', payload: task });
        expect(refreshDataMock).not.toHaveBeenCalled();
    });

    it('updates an edited task in shared state when refresh is disabled', async () => {
        const updatedTask = { ...task, title: 'Updated task' };
        updateTaskMock.mockResolvedValue(updatedTask);
        const { result } = renderHook(() => useTasks());

        await expect(
            result.current.editTask(task.id, { title: updatedTask.title }, { refresh: false }),
        ).resolves.toBe(true);

        expect(dispatchMock).toHaveBeenCalledWith({ type: 'UPDATE_TASK', payload: updatedTask });
        expect(refreshDataMock).not.toHaveBeenCalled();
    });
});
