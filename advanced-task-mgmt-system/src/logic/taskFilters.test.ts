import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Task } from '../types/task';
import { filterTasks, getOverdueTasks, isTaskOverdue } from './taskFilters';

const createTask = (overrides: Partial<Task> = {}): Task => ({
    id: 'task-1',
    project_id: null,
    section_id: null,
    parent_task_id: null,
    assignee_id: null,
    created_by: 'user-1',
    recurrence_source_id: null,
    title: 'Test task',
    description: null,
    priority: 'Medium',
    status: 'To Do',
    start_date: null,
    due_date: '2026-11-25',
    recurrence: null,
    created_at: '2026-11-20T00:00:00.000Z',
    updated_at: '2026-11-20T00:00:00.000Z',
    archived_at: null,
    deleted_at: null,
    ...overrides,
});

describe('Task overdue detection', () => {
    beforeEach(() => {
        // Keep today's date fixed at 26 November 2026.
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-11-26T04:00:00.000Z'));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('returns true when a task due date is before today', () => {
        const task = createTask({ due_date: '2026-11-25' });

        expect(isTaskOverdue(task)).toBe(true);
    });

    it('returns false when a task is due today', () => {
        const task = createTask({ due_date: '2026-11-26' });

        expect(isTaskOverdue(task)).toBe(false);
    });

    it('returns false when a task has a future due date', () => {
        const task = createTask({ due_date: '2026-11-27' });

        expect(isTaskOverdue(task)).toBe(false);
    });

    it('returns false when a task is completed', () => {
        const task = createTask({
            status: 'Done',
            due_date: '2026-11-25',
        });

        expect(isTaskOverdue(task)).toBe(false);
    });

    it('returns false when a task is archived', () => {
        const task = createTask({
            due_date: '2026-11-25',
            archived_at: '2026-11-26T00:00:00.000Z',
        });

        expect(isTaskOverdue(task)).toBe(false);
    });

    it('returns false when a task is deleted', () => {
        const task = createTask({
            due_date: '2026-11-25',
            deleted_at: '2026-11-26T00:00:00.000Z',
        });

        expect(isTaskOverdue(task)).toBe(false);
    });

    it('returns false when a task has no due date', () => {
        const task = createTask({ due_date: null });

        expect(isTaskOverdue(task)).toBe(false);
    });

    it('returns false when a task has an invalid due date', () => {
        const task = createTask({ due_date: '2026-02-30' });

        expect(isTaskOverdue(task)).toBe(false);
    });

    it('returns only overdue tasks from a task list', () => {
        const tasks = [
            createTask({ id: 'overdue-1', due_date: '2026-11-24' }),
            createTask({ id: 'today', due_date: '2026-11-26' }),
            createTask({ id: 'upcoming', due_date: '2026-11-27' }),
            createTask({ id: 'completed', status: 'Done', due_date: '2026-11-24' }),
        ];

        expect(getOverdueTasks(tasks).map((task) => task.id)).toEqual(['overdue-1']);
    });
});

describe('Task filtering with multiple conditions', () => {
    it('returns only tasks matching both status and priority filters', () => {
        const tasks = [
            createTask({ id: 'task-1', status: 'To Do', priority: 'High' }),
            createTask({ id: 'task-2', status: 'To Do', priority: 'Low' }),
            createTask({ id: 'task-3', status: 'Done', priority: 'High' }),
        ];

        const result = filterTasks(tasks, {
            status: 'To Do',
            priority: 'High',
        });

        expect(result.map((task) => task.id)).toEqual(['task-1']);
    });

    it('returns only tasks matching search, project and assignee filters', () => {
        const tasks = [
            createTask({
                id: 'task-1',
                title: 'Complete testing',
                project_id: 'project-1',
                assignee_id: 'user-1',
            }),
            createTask({
                id: 'task-2',
                title: 'Complete testing',
                project_id: 'project-2',
                assignee_id: 'user-1',
            }),
            createTask({
                id: 'task-3',
                title: 'Complete testing',
                project_id: 'project-1',
                assignee_id: 'user-2',
            }),
            createTask({
                id: 'task-4',
                title: 'Update documentation',
                project_id: 'project-1',
                assignee_id: 'user-1',
            }),
        ];

        const result = filterTasks(tasks, {
            search: 'testing',
            projectId: 'project-1',
            assigneeId: 'user-1',
        });

        expect(result.map((task) => task.id)).toEqual(['task-1']);
    });

    it('returns only tasks matching both tag and status filters', () => {
        const tasks = [
            createTask({ id: 'task-1', status: 'To Do' }),
            createTask({ id: 'task-2', status: 'Done' }),
            createTask({ id: 'task-3', status: 'To Do' }),
        ];

        const tagAssignments = [
            { task_id: 'task-1', tag_id: 'tag-1' },
            { task_id: 'task-2', tag_id: 'tag-1' },
            { task_id: 'task-3', tag_id: 'tag-2' },
        ];

        const result = filterTasks(tasks, {
            status: 'To Do',
            tagId: 'tag-1',
            tagAssignments,
        });

        expect(result.map((task) => task.id)).toEqual(['task-1']);
    });
});

describe('Task filtering with invalid combinations', () => {
    beforeEach(() => {
        // Keep today's date fixed at 26 November 2026.
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-11-26T04:00:00.000Z'));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('returns no tasks when a specific project and no-project condition conflict', () => {
        const tasks = [
            createTask({ id: 'task-1', project_id: 'project-1' }),
            createTask({ id: 'task-2', project_id: null }),
        ];

        const result = filterTasks(tasks, {
            projectId: 'project-1',
        }).filter((task) => task.project_id === null);

        expect(result).toEqual([]);
    });

    it('returns no tasks when a specific assignee and unassigned condition conflict', () => {
        const tasks = [
            createTask({ id: 'task-1', assignee_id: 'user-1' }),
            createTask({ id: 'task-2', assignee_id: null }),
        ];

        const result = filterTasks(tasks, {
            assigneeId: 'user-1',
        }).filter((task) => task.assignee_id === null);

        expect(result).toEqual([]);
    });

    it('returns no tasks when today and no-date conditions conflict', () => {
        const tasks = [
            createTask({ id: 'task-1', due_date: '2026-11-26' }),
            createTask({ id: 'task-2', due_date: null }),
        ];

        const result = filterTasks(tasks, {
            datePreset: 'today',
        }).filter((task) => task.due_date === null);

        expect(result).toEqual([]);
    });

    it('returns no tasks when overdue and today date conditions conflict', () => {
        const tasks = [
            createTask({ id: 'task-1', due_date: '2026-11-25' }),
            createTask({ id: 'task-2', due_date: '2026-11-26' }),
        ];

        const result = filterTasks(tasks, {
            datePreset: 'overdue',
        }).filter((task) => task.due_date === '2026-11-26');

        expect(result).toEqual([]);
    });

    it('returns no tasks when a custom date range has its start date after its end date', () => {
        const tasks = [
            createTask({ id: 'task-1', due_date: '2026-11-25' }),
            createTask({ id: 'task-2', due_date: '2026-11-27' }),
        ];

        const result = filterTasks(tasks, {
            datePreset: 'custom',
            dateFrom: '2026-11-27',
            dateTo: '2026-11-25',
        });

        expect(result).toEqual([]);
    });
});
