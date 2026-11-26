import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Task } from '../../types/task';
import TaskForm from './TaskForm';

// Mock the authenticated user used by the form.
vi.mock('../../hooks/useAuth', () => ({
    useAuth: () => ({ user: { id: 'user-001' } }),
}));

// Return the current user as an eligible assignee.
vi.mock('../../api/userApi', () => ({
    getUsers: vi.fn().mockResolvedValue([{ id: 'user-001', name: 'Test User' }]),
}));

vi.mock('../../api/teamMemberApi', () => ({
    getTeamMembers: vi.fn().mockResolvedValue([]),
}));

vi.mock('../../api/tagApi', () => ({
    getTaskTagIds: vi.fn().mockResolvedValue([]),
}));

// Tag selection is not part of the task validation being tested.
vi.mock('./TagSelect', () => ({
    default: () => null,
}));

const existingTask: Task = {
    id: 'task-001',
    project_id: null,
    section_id: null,
    parent_task_id: null,
    assignee_id: null,
    created_by: 'user-001',
    recurrence_source_id: null,
    title: 'Existing task',
    description: null,
    priority: 'Medium',
    status: 'To Do',
    start_date: null,
    due_date: null,
    recurrence: null,
    created_at: '2026-11-20T00:00:00.000Z',
    updated_at: '2026-11-20T00:00:00.000Z',
    archived_at: null,
    deleted_at: null,
};

function renderTaskForm(task: Task | null = null) {
    const onSubmit = vi.fn().mockResolvedValue(true);

    const result = render(
        <TaskForm
            task={task}
            projects={[]}
            sections={[]}
            tasks={[]}
            dependencies={[]}
            onRescheduleTask={vi.fn().mockResolvedValue(true)}
            onSubmit={onSubmit}
            onCancel={vi.fn()}
        />,
    );

    return { ...result, onSubmit };
}

async function submitForm() {
    await waitFor(() => {
        expect(screen.queryByText('Loading users...')).not.toBeInTheDocument();
    });

    const form = document.querySelector('form');

    if (!form) throw new Error('Task form was not found.');

    // Trigger the submit handler directly so native browser validation
    // does not prevent the component's own validation from being tested.
    await act(async () => {
        fireEvent.submit(form);
    });
}

describe('TaskForm validation', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.clearAllMocks();
    });

    it('rejects an empty task title', async () => {
        const { onSubmit } = renderTaskForm();

        await submitForm();

        expect(screen.getByRole('alert')).toHaveTextContent(
            'Task title is required.',
        );
        expect(onSubmit).not.toHaveBeenCalled();
    });

    it('rejects a task title containing only whitespace', async () => {
        const { onSubmit } = renderTaskForm();

        fireEvent.change(screen.getByLabelText('Task Title'), {
            target: { value: '   ' },
        });

        await submitForm();

        expect(screen.getByRole('alert')).toHaveTextContent(
            'Task title is required.',
        );
        expect(onSubmit).not.toHaveBeenCalled();
    });

    it('rejects a due date earlier than the start date', async () => {
        const { onSubmit } = renderTaskForm();

        fireEvent.change(screen.getByLabelText('Task Title'), {
            target: { value: 'Test task' },
        });

        fireEvent.change(screen.getByLabelText('Start Date'), {
            target: { value: '2026-11-20' },
        });

        fireEvent.change(screen.getByLabelText('Due Date'), {
            target: { value: '2026-11-19' },
        });

        await submitForm();

        expect(screen.getByRole('alert')).toHaveTextContent(
            'Due date cannot be earlier than start date.',
        );
        expect(onSubmit).not.toHaveBeenCalled();
    });

    it('trims the task title before submitting valid task data', async () => {
        const { onSubmit } = renderTaskForm();

        fireEvent.change(screen.getByLabelText('Task Title'), {
            target: { value: '  Test task  ' },
        });

        await submitForm();

        await waitFor(() => {
            expect(onSubmit).toHaveBeenCalledTimes(1);
        });

        expect(onSubmit).toHaveBeenCalledWith(
            expect.objectContaining({
                title: 'Test task',
                priority: 'Medium',
                status: 'To Do',
                project_id: null,
                section_id: null,
                assignee_id: null,
                recurrence: null,
                tagIds: [],
            }),
        );
    });

    it('rejects an edited task with a whitespace-only title', async () => {
        const { onSubmit } = renderTaskForm(existingTask);

        fireEvent.change(screen.getByLabelText('Task Title'), {
            target: { value: '   ' },
        });

        await submitForm();

        expect(screen.getByRole('alert')).toHaveTextContent(
            'Task title is required.',
        );
        expect(onSubmit).not.toHaveBeenCalled();
    });

    it('rejects an edited task with a due date earlier than its start date', async () => {
        const { onSubmit } = renderTaskForm(existingTask);

        fireEvent.change(screen.getByLabelText('Task Title'), {
            target: { value: 'Updated task' },
        });

        fireEvent.change(screen.getByLabelText('Start Date'), {
            target: { value: '2026-11-20' },
        });

        fireEvent.change(screen.getByLabelText('Due Date'), {
            target: { value: '2026-11-19' },
        });

        await submitForm();

        expect(screen.getByRole('alert')).toHaveTextContent(
            'Due date cannot be earlier than start date.',
        );
        expect(onSubmit).not.toHaveBeenCalled();
    });

    it('trims the title when submitting valid edited task data', async () => {
        const { onSubmit } = renderTaskForm(existingTask);

        fireEvent.change(screen.getByLabelText('Task Title'), {
            target: { value: '  Updated task  ' },
        });

        await submitForm();

        await waitFor(() => {
            expect(onSubmit).toHaveBeenCalledTimes(1);
        });

        // Find the submitted task data without depending on the callback's
        // other arguments.
        const submittedTaskData = onSubmit.mock.calls
            .flat()
            .find(
                (value): value is Record<string, unknown> =>
                    typeof value === 'object' &&
                    value !== null &&
                    'title' in value,
            );

        expect(submittedTaskData).toEqual(
            expect.objectContaining({
                title: 'Updated task',
            }),
        );
    });
});

describe('TaskForm creation', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.clearAllMocks();
    });

    it('displays the default values when creating a new task', async () => {
        renderTaskForm();

        await waitFor(() => {
            expect(screen.queryByText('Loading users...')).not.toBeInTheDocument();
        });

        expect(screen.getByRole('heading', { name: 'Create Task' })).toBeInTheDocument();
        expect(screen.getByLabelText('Task Title')).toHaveValue('');
        expect(screen.getByLabelText('Description')).toHaveValue('');
        expect(screen.getByLabelText('Project')).toHaveValue('');
        expect(screen.getByLabelText('Section')).toHaveValue('');
        expect(screen.getByLabelText('Priority')).toHaveValue('Medium');
        expect(screen.getByLabelText('Status')).toHaveValue('To Do');
        expect(screen.getByLabelText('Assignee')).toHaveValue('');
        expect(screen.getByLabelText('Start Date')).toHaveValue('');
        expect(screen.getByLabelText('Due Date')).toHaveValue('');
        expect(screen.getByLabelText('Repeat')).toHaveValue('');
        expect(screen.getByRole('button', { name: 'Create Task' })).toBeInTheDocument();
    });

    it('updates the form fields when the user changes their values', async () => {
        renderTaskForm();

        await waitFor(() => {
            expect(screen.queryByText('Loading users...')).not.toBeInTheDocument();
        });

        fireEvent.change(screen.getByLabelText('Task Title'), {
            target: { value: 'Prepare project report' },
        });

        fireEvent.change(screen.getByLabelText('Description'), {
            target: { value: 'Complete the documentation' },
        });

        fireEvent.change(screen.getByLabelText('Priority'), {
            target: { value: 'High' },
        });

        fireEvent.change(screen.getByLabelText('Status'), {
            target: { value: 'In Progress' },
        });

        fireEvent.change(screen.getByLabelText('Start Date'), {
            target: { value: '2026-11-20' },
        });

        fireEvent.change(screen.getByLabelText('Due Date'), {
            target: { value: '2026-11-25' },
        });

        fireEvent.change(screen.getByLabelText('Repeat'), {
            target: { value: 'weekly' },
        });

        expect(screen.getByLabelText('Task Title')).toHaveValue('Prepare project report');
        expect(screen.getByLabelText('Description')).toHaveValue('Complete the documentation');
        expect(screen.getByLabelText('Priority')).toHaveValue('High');
        expect(screen.getByLabelText('Status')).toHaveValue('In Progress');
        expect(screen.getByLabelText('Start Date')).toHaveValue('2026-11-20');
        expect(screen.getByLabelText('Due Date')).toHaveValue('2026-11-25');
        expect(screen.getByLabelText('Repeat')).toHaveValue('weekly');
    });

    it('submits all entered task details with the correct values', async () => {
        const { onSubmit } = renderTaskForm();

        fireEvent.change(screen.getByLabelText('Task Title'), {
            target: { value: '  Prepare project report  ' },
        });

        fireEvent.change(screen.getByLabelText('Description'), {
            target: { value: '  Complete the documentation  ' },
        });

        fireEvent.change(screen.getByLabelText('Priority'), {
            target: { value: 'High' },
        });

        fireEvent.change(screen.getByLabelText('Status'), {
            target: { value: 'In Progress' },
        });

        fireEvent.change(screen.getByLabelText('Start Date'), {
            target: { value: '2026-11-20' },
        });

        fireEvent.change(screen.getByLabelText('Due Date'), {
            target: { value: '2026-11-25' },
        });

        fireEvent.change(screen.getByLabelText('Repeat'), {
            target: { value: 'weekly' },
        });

        await submitForm();

        await waitFor(() => {
            expect(onSubmit).toHaveBeenCalledTimes(1);
        });

        expect(onSubmit).toHaveBeenCalledWith(
            expect.objectContaining({
                title: 'Prepare project report',
                description: 'Complete the documentation',
                priority: 'High',
                status: 'In Progress',
                start_date: '2026-11-19T16:00:00.000Z',
                due_date: '2026-11-25T15:59:00.000Z',
                project_id: null,
                section_id: null,
                assignee_id: null,
                recurrence: 'weekly',
                tagIds: [],
            }),
        );
    });
});
