import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Task } from '../types/task';
import { useTasks } from './useTasks';
import { isTaskUpcomingDue } from '../logic/taskFilters';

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

// Test the upcoming deadline detection logic.
// These tests check the function directly without rendering a React component.
describe('isTaskUpcomingDue', () => {

    // Get today's date and reset its time to midnight.
    // This makes our test dates consistent with the function's date comparison.
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Create a helper to generate a date a certain number of days from today.
    // This avoids hardcoding dates that will become outdated.
    function getDateAfterDays(days: number): string {
        const date = new Date(today);
        date.setDate(date.getDate() + days);

        // Convert the date into YYYY-MM-DD format for the Task due_date.
        return date.toLocaleDateString('en-CA');
    }

    // Create a reusable task with default values.
    // Spread syntax (...) lets each test override only the properties it needs.
    const testTask: Task = {
        id: 'upcoming-test',
        project_id: null,
        section_id: null,
        parent_task_id: null,
        assignee_id: null,
        recurrence_source_id: null,
        title: 'Upcoming test task',
        description: null,
        priority: 'Medium',
        status: 'To Do',
        start_date: null,
        due_date: getDateAfterDays(1),
        recurrence: null,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
        archived_at: null,
        deleted_at: null,
    };

    it('returns true for a task due tomorrow', () => {
        expect(isTaskUpcomingDue(testTask)).toBe(true);
    });

    it('returns true for a task due in 7 days', () => {
        const task = { ...testTask, due_date: getDateAfterDays(7) };
        expect(isTaskUpcomingDue(task)).toBe(true);
    });

    it('returns false for a task due in 8 days', () => {
        const task = { ...testTask, due_date: getDateAfterDays(8) };
        expect(isTaskUpcomingDue(task)).toBe(false);
    });

    it('returns true for a task due today', () => {
        const task = { ...testTask, due_date: getDateAfterDays(0) };
        expect(isTaskUpcomingDue(task)).toBe(true);
    });

    it('returns false for an overdue task', () => {
        const task = { ...testTask, due_date: getDateAfterDays(-1) };
        expect(isTaskUpcomingDue(task)).toBe(false);
    });

    it('returns false for a task without a due date', () => {
        const task = { ...testTask, due_date: null };
        expect(isTaskUpcomingDue(task)).toBe(false);
    });

    it('returns false for a completed task', () => {
        const task = { ...testTask, status: 'Done' as const };
        expect(isTaskUpcomingDue(task)).toBe(false);
    });

    it('returns false for an archived task', () => {
        const task = { ...testTask, archived_at: new Date().toISOString() };
        expect(isTaskUpcomingDue(task)).toBe(false);
    });

    it('returns false for a deleted task', () => {
        const task = { ...testTask, deleted_at: new Date().toISOString() };
        expect(isTaskUpcomingDue(task)).toBe(false);
    });
});