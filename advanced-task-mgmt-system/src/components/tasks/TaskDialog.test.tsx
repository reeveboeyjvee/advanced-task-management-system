import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { Task } from '../../types/task';
import TaskDialog from './TaskDialog';
import { createTaskDependency } from '../../api/taskDependencyApi';

const mocks = vi.hoisted(() => ({
    tasks: [] as unknown[],
    dependencies: [] as unknown[],
    addTask: vi.fn(),
    editTask: vi.fn(),
    removeTask: vi.fn(),
    showToast: vi.fn(),
    notifyTaskTagsChanged: vi.fn(),
    refreshDependencies: vi.fn(),
    addDependencyToState: vi.fn(),
    removeDependencyFromState: vi.fn(),
    isLoadingDependencies: false,
    dependencyError: null as string | null,
}));

vi.mock('../../hooks/useTasks', () => ({
    useTasks: () => ({
        addTask: mocks.addTask,
        addTaskWithResult: vi.fn(),
        editTask: mocks.editTask,
        removeTask: mocks.removeTask,
    }),
}));

vi.mock('../../state/StateContext', () => ({
    useTaskState: () => ({
        tasks: mocks.tasks,
        notifyTaskTagsChanged: mocks.notifyTaskTagsChanged,
    }),
    useProjectState: () => ({
        projects: [],
        sections: [],
    }),
    useDependencyState: () => ({
        dependencies: mocks.dependencies,
        isLoadingDependencies: mocks.isLoadingDependencies,
        dependencyError: mocks.dependencyError,
        refreshDependencies: mocks.refreshDependencies,
        addDependencyToState: mocks.addDependencyToState,
        removeDependencyFromState: mocks.removeDependencyFromState,
    }),
}));

vi.mock('../../state/ToastContext', () => ({
    useToast: () => ({
        showToast: mocks.showToast,
    }),
}));

vi.mock('../../hooks/useAuth', () => ({
    useAuth: () => ({
        user: { id: 'user-001' },
    }),
}));

vi.mock('./TaskForm', () => ({
    default: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

vi.mock('./CommentForm', () => ({
    default: () => null,
}));

vi.mock('./CommentList', () => ({
    default: () => null,
}));

vi.mock('./AuditHistoryPanel', () => ({
    default: () => null,
}));

vi.mock('../../api/tagApi', () => ({
    getTaskTagIds: vi.fn(),
    getTagsByIds: vi.fn(),
    saveTaskTagIds: vi.fn(),
}));

vi.mock('../../api/auditApi', () => ({
    addAuditLog: vi.fn(),
}));

vi.mock('../../api/taskDependencyApi', () => ({
    createTaskDependency: vi.fn(),
    deleteTaskDependency: vi.fn(),
}));

const parentTask: Task = {
    id: 'task-001',
    project_id: 'project-001',
    section_id: 'section-001',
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

const subtask: Task = {
    ...parentTask,
    id: 'subtask-001',
    parent_task_id: 'task-001',
    title: 'Write introduction',
    status: 'To Do',
};

const prerequisiteTask: Task = {
    ...parentTask,
    id: 'task-002',
    title: 'Complete research',
    status: 'To Do',
};

describe('TaskDialog subtask interactions', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        mocks.tasks = [parentTask];
        mocks.dependencies = [];
        mocks.addTask.mockResolvedValue(true);
        mocks.editTask.mockResolvedValue(true);
        mocks.isLoadingDependencies = false;
        mocks.dependencyError = null;

        HTMLDialogElement.prototype.showModal = function () {
            this.open = true;
        };

        HTMLDialogElement.prototype.close = function () {
            this.open = false;
        };
    });

    it('creates a subtask with the correct parent, project and section', async () => {
        render(<TaskDialog task={parentTask} onClose={vi.fn()} />);

        const input = screen.getByRole('textbox', {
            name: 'New checklist',
        });

        fireEvent.change(input, {
            target: { value: 'Write introduction' },
        });

        const subtasksSection = screen.getByRole('heading', {
            name: 'Subtasks',
        }).parentElement!;

        fireEvent.click(within(subtasksSection).getByRole('button', { name: 'Add' }));

        await waitFor(() => {
            expect(mocks.addTask).toHaveBeenCalledWith({
                title: 'Write introduction',
                priority: 'Medium',
                status: 'To Do',
                parent_task_id: 'task-001',
                project_id: 'project-001',
                section_id: 'section-001',
            });
        });

        expect(input).toHaveValue('');
    });

    it('prevents subtask creation when the title is empty or whitespace-only', () => {
        render(<TaskDialog task={parentTask} onClose={vi.fn()} />);

        const input = screen.getByRole('textbox', {
            name: 'New checklist',
        });

        const subtasksSection = screen.getByRole('heading', {
            name: 'Subtasks',
        }).parentElement!;

        const addButton = within(subtasksSection).getByRole('button', {
            name: 'Add',
        });

        expect(addButton).toBeDisabled();

        fireEvent.change(input, {
            target: { value: '   ' },
        });

        expect(addButton).toBeDisabled();
        expect(mocks.addTask).not.toHaveBeenCalled();
    });

    it('optimistically checks a subtask while its completion is being saved', async () => {
        let resolveUpdate!: (success: boolean) => void;

        mocks.tasks = [parentTask, subtask];

        mocks.editTask.mockReturnValue(
            new Promise<boolean>((resolve) => {
                resolveUpdate = resolve;
            }),
        );

        render(<TaskDialog task={parentTask} onClose={vi.fn()} />);

        const checkbox = screen.getByRole('checkbox', {
            name: 'Mark Write introduction complete',
        });

        expect(checkbox).not.toBeChecked();

        fireEvent.click(checkbox);

        expect(mocks.editTask).toHaveBeenCalledWith(
            'subtask-001',
            { status: 'Done' },
            { refresh: false },
        );

        expect(checkbox).toBeChecked();
        expect(checkbox).toBeDisabled();

        await act(async () => {
            resolveUpdate(true);
        });
    });

    it('restores the unchecked state when subtask completion fails', async () => {
        let resolveUpdate!: (success: boolean) => void;

        mocks.tasks = [parentTask, subtask];

        mocks.editTask.mockReturnValue(
            new Promise<boolean>((resolve) => {
                resolveUpdate = resolve;
            }),
        );

        render(<TaskDialog task={parentTask} onClose={vi.fn()} />);

        const checkbox = screen.getByRole('checkbox', {
            name: 'Mark Write introduction complete',
        });

        fireEvent.click(checkbox);

        expect(checkbox).toBeChecked();

        await act(async () => {
            resolveUpdate(false);
        });

        await waitFor(() => {
            expect(checkbox).not.toBeChecked();
            expect(checkbox).toBeEnabled();
        });
    });
});

describe('TaskDialog dependency interactions', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        mocks.tasks = [parentTask, prerequisiteTask];
        mocks.dependencies = [];

        vi.mocked(createTaskDependency).mockResolvedValue({
            id: 'dependency-001',
            task_id: 'task-001',
            depends_on_task_id: 'task-002',
        } as Awaited<ReturnType<typeof createTaskDependency>>);
    });

    it('creates a dependency when a prerequisite task is selected', async () => {
        render(<TaskDialog task={parentTask} onClose={vi.fn()} />);

        const dependencySection = screen.getByRole('heading', {
            name: 'Depends On',
        }).parentElement!;

        fireEvent.change(
            within(dependencySection).getByRole('combobox', {
                name: 'Depends on',
            }),
            { target: { value: 'task-002' } },
        );

        fireEvent.click(
            within(dependencySection).getByRole('button', {
                name: 'Add',
            }),
        );

        await waitFor(() => {
            expect(createTaskDependency).toHaveBeenCalledWith('task-001', 'task-002', []);

            expect(mocks.addDependencyToState).toHaveBeenCalledWith({
                id: 'dependency-001',
                task_id: 'task-001',
                depends_on_task_id: 'task-002',
            });
        });

        expect(mocks.showToast).toHaveBeenCalledWith(
            'Task dependency added successfully.',
            'success',
        );
    });

    it('rejects a circular dependency and displays the validation error', async () => {
        vi.mocked(createTaskDependency).mockRejectedValue(
            new Error('This dependency would create a circular relationship.'),
        );

        render(<TaskDialog task={parentTask} onClose={vi.fn()} />);

        const dependencySection = screen.getByRole('heading', {
            name: 'Depends On',
        }).parentElement!;

        fireEvent.change(
            within(dependencySection).getByRole('combobox', {
                name: 'Depends on',
            }),
            { target: { value: 'task-002' } },
        );

        fireEvent.click(
            within(dependencySection).getByRole('button', {
                name: 'Add',
            }),
        );

        expect(await within(dependencySection).findByRole('alert')).toHaveTextContent(
            'This dependency would create a circular relationship.',
        );

        expect(mocks.addDependencyToState).not.toHaveBeenCalled();
        expect(mocks.showToast).not.toHaveBeenCalledWith(
            'Task dependency added successfully.',
            'success',
        );
    });
});

describe('TaskDialog dependency states', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        mocks.tasks = [parentTask, prerequisiteTask];
        mocks.dependencies = [];
        mocks.isLoadingDependencies = false;
        mocks.dependencyError = null;
    });

    it('displays the loading state and disables dependency controls', () => {
        mocks.isLoadingDependencies = true;

        render(<TaskDialog task={parentTask} onClose={vi.fn()} />);

        const dependencySection = screen.getByRole('heading', {
            name: 'Depends On',
        }).parentElement!;

        expect(
            within(dependencySection).getByText('Loading task dependencies...'),
        ).toBeInTheDocument();

        expect(
            within(dependencySection).getByRole('combobox', {
                name: 'Depends on',
            }),
        ).toBeDisabled();

        expect(
            within(dependencySection).getByRole('button', {
                name: 'Add',
            }),
        ).toBeDisabled();
    });

    it('displays the loading error and retries dependency loading', () => {
        mocks.dependencyError = 'Unable to load task dependencies.';

        render(<TaskDialog task={parentTask} onClose={vi.fn()} />);

        const dependencySection = screen.getByRole('heading', {
            name: 'Depends On',
        }).parentElement!;

        expect(within(dependencySection).getByRole('alert')).toHaveTextContent(
            'Unable to load task dependencies.',
        );

        fireEvent.click(
            within(dependencySection).getByRole('button', {
                name: 'Retry',
            }),
        );

        expect(mocks.refreshDependencies).toHaveBeenCalledTimes(1);
    });

    it('displays empty states when no dependencies exist', () => {
        render(<TaskDialog task={parentTask} onClose={vi.fn()} />);

        expect(screen.getByText('No dependencies added yet.')).toBeInTheDocument();
        expect(screen.getByText('No tasks depend on this task.')).toBeInTheDocument();
        expect(screen.getByText('No checklist yet.')).toBeInTheDocument();
    });
});

describe('TaskDialog keyboard interactions', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        mocks.tasks = [parentTask, prerequisiteTask];
        mocks.dependencies = [];
        mocks.isLoadingDependencies = false;
        mocks.dependencyError = null;

        HTMLDialogElement.prototype.showModal = function () {
            this.open = true;
        };

        HTMLDialogElement.prototype.close = function () {
            this.open = false;
        };

        // JSDOM does not calculate element layout.
        // Treat rendered elements as visible for focus-trap testing.
        const rect = new DOMRect(0, 0, 100, 100);

        const rectList: DOMRectList = {
            0: rect,
            length: 1,
            item: (index: number) => (index === 0 ? rect : null),
            [Symbol.iterator]: () => [rect].values(),
        };

        vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue(rectList);
    });

    it('moves focus to the last control when Shift+Tab is pressed on the first control', () => {
        render(<TaskDialog task={parentTask} onClose={vi.fn()} />);

        const dialog = screen.getByRole('dialog');
        const focusableElements = dialog.querySelectorAll<HTMLElement>(
            'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
        );

        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];

        firstElement.focus();

        fireEvent.keyDown(dialog, {
            key: 'Tab',
            shiftKey: true,
        });

        expect(lastElement).toHaveFocus();
    });

    it('moves focus to the first control when Tab is pressed on the last control', () => {
        render(<TaskDialog task={parentTask} onClose={vi.fn()} />);

        const dialog = screen.getByRole('dialog');
        const focusableElements = dialog.querySelectorAll<HTMLElement>(
            'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
        );

        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];

        lastElement.focus();

        fireEvent.keyDown(dialog, {
            key: 'Tab',
        });

        expect(firstElement).toHaveFocus();
    });

    it('keeps focus inside the dialog when focus is outside it', () => {
        const outsideButton = document.createElement('button');
        document.body.appendChild(outsideButton);

        try {
            render(<TaskDialog task={parentTask} onClose={vi.fn()} />);

            const dialog = screen.getByRole('dialog');
            const firstElement = dialog.querySelector<HTMLElement>(
                'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
            );

            outsideButton.focus();

            fireEvent.keyDown(dialog, {
                key: 'Tab',
            });

            expect(firstElement).toHaveFocus();
        } finally {
            outsideButton.remove();
        }
    });

    it('closes the dialog and calls onClose when Escape is pressed', () => {
        const onClose = vi.fn();

        render(<TaskDialog task={parentTask} onClose={onClose} />);

        const dialog = screen.getByRole('dialog');

        fireEvent(
            dialog,
            new Event('cancel', {
                bubbles: false,
                cancelable: true,
            }),
        );

        expect(onClose).toHaveBeenCalledTimes(1);
    });
});
