import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useRef, useState } from 'react';
import type { Task } from '../../types/task';
import { useTasks } from '../../hooks/useTasks';
import { ToastProvider } from '../../state/ToastContext';
import DeleteConfirmMenu from './DeleteConfirmMenu';

const mocks = vi.hoisted(() => ({
    tasks: [] as Task[],
    dispatch: vi.fn(),
    refreshData: vi.fn(),
    getTaskDependencies: vi.fn(),
    getTasks: vi.fn(),
    deleteTask: vi.fn(),
    restoreTask: vi.fn(),
}));

vi.mock('../../state/StateContext', () => ({
    useTaskState: () => ({
        tasks: mocks.tasks,
        dispatch: mocks.dispatch,
    }),
    useAppStatus: () => ({
        refreshData: mocks.refreshData,
    }),
}));

vi.mock('../../api/taskDependencyApi', () => ({
    getTaskDependencies: mocks.getTaskDependencies,
}));

vi.mock('../../api/taskApi', () => ({
    createTask: vi.fn(),
    getTasks: mocks.getTasks,
    updateTask: vi.fn(),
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

// Provides the real deletion hook and confirmation menu in a small test harness.
function TaskDeletionHarness() {
    const { removeTask } = useTasks();
    const [isDeleteMenuOpen, setIsDeleteMenuOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    async function handleDelete() {
        const success = await removeTask(currentTask.id);

        if (success) {
            setIsDeleteMenuOpen(false);
        }
    }

    return (
        <>
            <button
                type="button"
                onClick={() => setIsDeleteMenuOpen(true)}
            >
                Delete task
            </button>

            {isDeleteMenuOpen && (
                <DeleteConfirmMenu
                    id={`delete-menu-${currentTask.id}`}
                    label={`Delete options for ${currentTask.title}`}
                    position={{ top: 100, left: 100 }}
                    menuRef={menuRef}
                    dependents={[]}
                    dependentsTitle="Delete task?"
                    dependentsNote="This action will delete the selected task."
                    confirmLabel="Confirm Delete"
                    onConfirm={() => void handleDelete()}
                    onCancel={() => setIsDeleteMenuOpen(false)}
                />
            )}
        </>
    );
}

function renderDeletionHarness() {
    return render(
        <ToastProvider>
            <TaskDeletionHarness />
        </ToastProvider>,
    );
}

describe('Task deletion and Undo interactions', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        mocks.tasks = [currentTask];

        mocks.getTaskDependencies.mockResolvedValue([]);
        mocks.getTasks.mockResolvedValue([currentTask]);
        mocks.deleteTask.mockResolvedValue(currentTask);
        mocks.restoreTask.mockResolvedValue([currentTask]);
        mocks.refreshData.mockResolvedValue(undefined);
    });

    it('opens the delete confirmation menu', () => {
        renderDeletionHarness();

        fireEvent.click(screen.getByRole('button', { name: 'Delete task' }));

        expect(
            screen.getByRole('dialog', {
                name: 'Delete options for Prepare report',
            }),
        ).toBeInTheDocument();

        expect(mocks.deleteTask).not.toHaveBeenCalled();
    });

    it('cancels deletion without deleting the task', () => {
        renderDeletionHarness();

        fireEvent.click(screen.getByRole('button', { name: 'Delete task' }));

        fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

        expect(
            screen.queryByRole('dialog', {
                name: 'Delete options for Prepare report',
            }),
        ).not.toBeInTheDocument();

        expect(mocks.deleteTask).not.toHaveBeenCalled();
        expect(mocks.dispatch).not.toHaveBeenCalled();
    });

    it('deletes the task and restores it when Undo is clicked', async () => {
        renderDeletionHarness();

        // Open the confirmation menu.
        fireEvent.click(screen.getByRole('button', { name: 'Delete task' }));

        // Confirm deletion.
        fireEvent.click(
            screen.getByRole('button', { name: 'Confirm Delete' }),
        );

        await waitFor(() => {
            expect(mocks.deleteTask).toHaveBeenCalledWith('task-001');
        });

        expect(mocks.dispatch).toHaveBeenCalledWith({
            type: 'DELETE_TASK',
            payload: 'task-001',
        });

        // Verify that the success notification and Undo action are displayed.
        expect(
            await screen.findByText('Task "Prepare report" deleted.'),
        ).toBeInTheDocument();

        // Click the actual Undo button rendered by Toast.
        fireEvent.click(screen.getByRole('button', { name: 'Undo' }));

        await waitFor(() => {
            expect(mocks.restoreTask).toHaveBeenCalledWith('task-001');
        });

        expect(mocks.dispatch).toHaveBeenCalledWith({
            type: 'RESTORE_TASKS',
            payload: [currentTask],
        });

        expect(
            await screen.findByText(
                'Task "Prepare report" restored successfully.',
            ),
        ).toBeInTheDocument();
    });
});