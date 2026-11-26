import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { Task, TaskDependency, TaskStatus } from '../../types/task';
import KanbanBoard from './KanbanBoard';

const mocks = vi.hoisted(() => ({
    tasks: [] as Task[],
    dependencies: [] as TaskDependency[],
    isLoadingDependencies: false,
    dependencyError: null as string | null,
    dispatch: vi.fn(),
    editTask: vi.fn(),
    showToast: vi.fn(),
    getTags: vi.fn(),
    getTaskTagAssignments: vi.fn(),
    onDragEnd: null as ((event: never) => unknown) | null,
}));

vi.mock('@dnd-kit/react', () => ({
    DragDropProvider: ({
        children,
        onDragEnd,
    }: {
        children: ReactNode;
        onDragEnd: (event: never) => unknown;
    }) => {
        mocks.onDragEnd = onDragEnd as (event: never) => unknown;
        return <>{children}</>;
    },
}));

vi.mock('../../state/StateContext', () => ({
    useTaskState: () => ({
        tasks: mocks.tasks,
        dispatch: mocks.dispatch,
    }),
    useProjectState: () => ({
        projects: [],
    }),
    useDependencyState: () => ({
        dependencies: mocks.dependencies,
        isLoadingDependencies: mocks.isLoadingDependencies,
        dependencyError: mocks.dependencyError,
    }),
    usePeopleState: () => ({
        users: [],
        avatarColors: {},
        avatarUrls: {},
    }),
}));

vi.mock('../../hooks/useTasks', () => ({
    useTasks: () => ({
        editTask: mocks.editTask,
    }),
}));

vi.mock('../../state/ToastContext', () => ({
    useToast: () => ({
        showToast: mocks.showToast,
    }),
}));

vi.mock('../../api/tagApi', () => ({
    getTags: mocks.getTags,
    getTaskTagAssignments: mocks.getTaskTagAssignments,
}));

vi.mock('./TaskCard', () => ({
    default: ({ task }: { task: Task }) => <div>{task.title}</div>,
}));

vi.mock('./KanbanColumn', () => ({
    default: ({
        status,
        children,
    }: {
        status: TaskStatus;
        children: ReactNode;
    }) => (
        <div data-testid={`column-${status}`}>
            {children}
        </div>
    ),
}));

vi.mock('../../components/tasks/TaskDialog', () => ({
    default: () => null,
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
    status: 'In Progress',
};

const dependency: TaskDependency = {
    id: 'dependency-001',
    task_id: 'task-001',
    depends_on_task_id: 'task-002',
};

async function dragTaskToStatus(status: TaskStatus) {
    if (!mocks.onDragEnd) {
        throw new Error('Drag-and-drop handler was not registered.');
    }

    await act(async () => {
        await mocks.onDragEnd?.({
            canceled: false,
            operation: {
                source: { id: 'task-001' },
                target: { id: status },
            },
        } as never);
    });
}

describe('KanbanBoard task completion interactions', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        mocks.tasks = [currentTask];
        mocks.dependencies = [];
        mocks.isLoadingDependencies = false;
        mocks.dependencyError = null;
        mocks.onDragEnd = null;

        mocks.getTags.mockResolvedValue([]);
        mocks.getTaskTagAssignments.mockResolvedValue([]);
        mocks.editTask.mockResolvedValue(true);
    });

    it('completes a task when it is moved into the Done column', async () => {
        render(<KanbanBoard />);

        await dragTaskToStatus('Done');

        expect(mocks.dispatch).toHaveBeenCalledWith({
            type: 'UPDATE_TASK',
            payload: expect.objectContaining({
                id: 'task-001',
                status: 'Done',
            }),
        });

        expect(mocks.editTask).toHaveBeenCalledWith(
            'task-001',
            expect.objectContaining({
                status: 'Done',
            }),
            {
                refresh: false,
                showToast: true,
            },
        );
    });

    it('prevents completion when dependency information is still loading', async () => {
        mocks.isLoadingDependencies = true;

        render(<KanbanBoard />);

        await dragTaskToStatus('Done');

        expect(mocks.editTask).not.toHaveBeenCalled();
        expect(mocks.dispatch).not.toHaveBeenCalled();

        expect(mocks.showToast).toHaveBeenCalledWith(
            'Unable to verify task dependencies. Please try again.',
            'error',
        );
    });

    it('does not optimistically complete a task when a prerequisite is unfinished', async () => {
        mocks.tasks = [currentTask, requiredTask];
        mocks.dependencies = [dependency];
        mocks.editTask.mockResolvedValue(false);

        render(<KanbanBoard />);

        await dragTaskToStatus('Done');

        expect(mocks.editTask).toHaveBeenCalledWith(
            'task-001',
            expect.objectContaining({
                status: 'Done',
            }),
            {
                refresh: false,
                showToast: true,
            },
        );

        expect(mocks.dispatch).not.toHaveBeenCalled();
    });

    it('restores the original task when saving the completion fails', async () => {
        mocks.editTask.mockResolvedValue(false);

        render(<KanbanBoard />);

        await dragTaskToStatus('Done');

        expect(mocks.dispatch).toHaveBeenCalledTimes(2);

        expect(mocks.dispatch).toHaveBeenNthCalledWith(1, {
            type: 'UPDATE_TASK',
            payload: expect.objectContaining({
                id: 'task-001',
                status: 'Done',
            }),
        });

        expect(mocks.dispatch).toHaveBeenNthCalledWith(2, {
            type: 'UPDATE_TASK',
            payload: currentTask,
        });
    });
});
