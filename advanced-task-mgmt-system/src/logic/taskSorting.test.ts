import { describe, expect, it } from 'vitest';
import type { Task } from '../types/task';
import { filterTasks } from './taskFilters';
import { sortTasks } from './taskSorting';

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

describe('Task sorting', () => {
    it('sorts task titles in ascending order', () => {
        const tasks = [
            createTask({ id: 'task-1', title: 'Zebra' }),
            createTask({ id: 'task-2', title: 'Apple' }),
            createTask({ id: 'task-3', title: 'Mango' }),
        ];

        const result = sortTasks(tasks, {
            field: 'title',
            direction: 'asc',
        });

        expect(result.map((task) => task.title)).toEqual([
            'Apple',
            'Mango',
            'Zebra',
        ]);
    });

    it('sorts task titles in descending order', () => {
        const tasks = [
            createTask({ id: 'task-1', title: 'Apple' }),
            createTask({ id: 'task-2', title: 'Zebra' }),
            createTask({ id: 'task-3', title: 'Mango' }),
        ];

        const result = sortTasks(tasks, {
            field: 'title',
            direction: 'desc',
        });

        expect(result.map((task) => task.title)).toEqual([
            'Zebra',
            'Mango',
            'Apple',
        ]);
    });

    it('sorts priorities by their defined importance order', () => {
        const tasks = [
            createTask({ id: 'task-1', priority: 'Urgent' }),
            createTask({ id: 'task-2', priority: 'Low' }),
            createTask({ id: 'task-3', priority: 'High' }),
            createTask({ id: 'task-4', priority: 'Medium' }),
        ];

        const result = sortTasks(tasks, {
            field: 'priority',
            direction: 'asc',
        });

        expect(result.map((task) => task.priority)).toEqual([
            'Low',
            'Medium',
            'High',
            'Urgent',
        ]);
    });

    it('sorts statuses by their task workflow order', () => {
        const tasks = [
            createTask({ id: 'task-1', status: 'Done' }),
            createTask({ id: 'task-2', status: 'Backlog' }),
            createTask({ id: 'task-3', status: 'In Progress' }),
            createTask({ id: 'task-4', status: 'To Do' }),
        ];

        const result = sortTasks(tasks, {
            field: 'status',
            direction: 'asc',
        });

        expect(result.map((task) => task.status)).toEqual([
            'Backlog',
            'To Do',
            'In Progress',
            'Done',
        ]);
    });

    it('sorts projects by their names instead of project IDs', () => {
        const tasks = [
            createTask({ id: 'task-1', project_id: 'project-1' }),
            createTask({ id: 'task-2', project_id: 'project-2' }),
        ];

        const projectNames = new Map([
            ['project-1', 'Zebra Project'],
            ['project-2', 'Alpha Project'],
        ]);

        const result = sortTasks(tasks, {
            field: 'project',
            direction: 'asc',
            projectNames,
        });

        expect(result.map((task) => task.project_id)).toEqual([
            'project-2',
            'project-1',
        ]);
    });

    it('sorts assignees by their names instead of user IDs', () => {
        const tasks = [
            createTask({ id: 'task-1', assignee_id: 'user-1' }),
            createTask({ id: 'task-2', assignee_id: 'user-2' }),
        ];

        const userNames = new Map([
            ['user-1', 'Zara'],
            ['user-2', 'Alex'],
        ]);

        const result = sortTasks(tasks, {
            field: 'assignee',
            direction: 'asc',
            userNames,
        });

        expect(result.map((task) => task.assignee_id)).toEqual([
            'user-2',
            'user-1',
        ]);
    });

    it('sorts tasks by due date in ascending order', () => {
        const tasks = [
            createTask({ id: 'task-1', due_date: '2026-11-27' }),
            createTask({ id: 'task-2', due_date: '2026-11-23' }),
            createTask({ id: 'task-3', due_date: '2026-11-25' }),
        ];

        const result = sortTasks(tasks, {
            field: 'due_date',
            direction: 'asc',
        });

        expect(result.map((task) => task.due_date)).toEqual([
            '2026-11-23',
            '2026-11-25',
            '2026-11-27',
        ]);
    });

    it('keeps tasks with missing due dates at the bottom when sorting descending', () => {
        const tasks = [
            createTask({ id: 'task-1', due_date: null }),
            createTask({ id: 'task-2', due_date: '2026-11-23' }),
            createTask({ id: 'task-3', due_date: '2026-11-27' }),
        ];

        const result = sortTasks(tasks, {
            field: 'due_date',
            direction: 'desc',
        });

        expect(result.map((task) => task.id)).toEqual([
            'task-3',
            'task-2',
            'task-1',
        ]);
    });

    it('does not modify the original task array when sorting', () => {
        const tasks = [
            createTask({ id: 'task-1', title: 'Zebra' }),
            createTask({ id: 'task-2', title: 'Apple' }),
        ];

        const originalIds = tasks.map((task) => task.id);

        sortTasks(tasks, {
            field: 'title',
            direction: 'asc',
        });

        expect(tasks.map((task) => task.id)).toEqual(originalIds);
    });

    it('filters tasks before sorting the matching results', () => {
        const tasks = [
            createTask({ id: 'task-1', title: 'Zebra task', priority: 'High' }),
            createTask({ id: 'task-2', title: 'Apple task', priority: 'High' }),
            createTask({ id: 'task-3', title: 'Mango task', priority: 'Low' }),
        ];

        const filteredTasks = filterTasks(tasks, {
            priority: 'High',
        });

        const result = sortTasks(filteredTasks, {
            field: 'title',
            direction: 'asc',
        });

        expect(result.map((task) => task.id)).toEqual([
            'task-2',
            'task-1',
        ]);
    });
});
