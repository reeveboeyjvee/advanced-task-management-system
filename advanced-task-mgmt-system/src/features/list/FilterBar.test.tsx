import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import FilterBar from './FilterBar';
import type { TaskDatePreset } from '../../logic/taskFilters';
import type { TaskGroupBy } from '../../logic/taskGrouping';

const defaultProps = {
    status: 'all',
    onStatusChange: vi.fn(),
    priority: 'all',
    onPriorityChange: vi.fn(),
    projectId: 'all',
    onProjectChange: vi.fn(),
    projects: [
        { id: 'project-001', name: 'Website Redesign' },
    ],
    assigneeId: 'all',
    onAssigneeChange: vi.fn(),
    users: [
        { id: 'user-001', name: 'Alex' },
    ],
    isLoadingUsers: false,
    tagId: '',
    onTagChange: vi.fn(),
    tags: [
        {
            id: 'tag-001',
            name: 'Urgent',
            color: '#ff0000',
        },
        {
            id: 'tag-002',
            name: 'Bug',
            color: '#0000ff',
        },
    ],
    isLoadingTags: false,
    tagLoadError: null,
    datePreset: 'all' as TaskDatePreset,
    onDatePresetChange: vi.fn(),
    dateFrom: '',
    onDateFromChange: vi.fn(),
    dateTo: '',
    onDateToChange: vi.fn(),
    groupBy: 'none' as TaskGroupBy,
    onGroupByChange: vi.fn(),
    onClear: vi.fn(),
};

describe('FilterBar UI interactions', () => {
    it('updates multiple filter selections through the UI', () => {
        render(<FilterBar {...defaultProps} />);

        fireEvent.change(
            screen.getByRole('combobox', {
                name: 'Filter tasks by status',
            }),
            { target: { value: 'In Progress' } },
        );

        fireEvent.change(
            screen.getByRole('combobox', {
                name: 'Filter tasks by priority',
            }),
            { target: { value: 'High' } },
        );

        fireEvent.change(
            screen.getByRole('combobox', {
                name: 'Filter tasks by project',
            }),
            { target: { value: 'project-001' } },
        );

        expect(defaultProps.onStatusChange).toHaveBeenCalledWith('In Progress');
        expect(defaultProps.onPriorityChange).toHaveBeenCalledWith('High');
        expect(defaultProps.onProjectChange).toHaveBeenCalledWith('project-001');
    });

    it('updates assignee and tag filters through the UI', () => {
        render(<FilterBar {...defaultProps} />);

        fireEvent.change(
            screen.getByRole('combobox', {
                name: 'Filter tasks by assignee',
            }),
            { target: { value: 'user-001' } },
        );

        fireEvent.change(
            screen.getByRole('combobox', {
                name: 'Filter tasks by tag',
            }),
            { target: { value: 'tag-001' } },
        );

        expect(defaultProps.onAssigneeChange).toHaveBeenCalledWith('user-001');
        expect(defaultProps.onTagChange).toHaveBeenCalledWith('tag-001');
    });

    it('updates the due-date preset through the UI', () => {
        render(<FilterBar {...defaultProps} />);

        fireEvent.change(
            screen.getByRole('combobox', {
                name: 'Filter by due date',
            }),
            { target: { value: 'overdue' } },
        );

        expect(defaultProps.onDatePresetChange).toHaveBeenCalledWith('overdue');
    });

    it('displays and updates custom date range inputs', () => {
        render(
            <FilterBar
                {...defaultProps}
                datePreset="custom"
                dateFrom="2026-11-20"
                dateTo="2026-11-25"
            />,
        );

        const dateFrom = screen.getByLabelText('Due date from');
        const dateTo = screen.getByLabelText('Due date to');

        expect(dateFrom).toHaveValue('2026-11-20');
        expect(dateTo).toHaveValue('2026-11-25');
        expect(dateTo).toHaveAttribute('min', '2026-11-20');

        fireEvent.change(dateFrom, {
            target: { value: '2026-11-21' },
        });

        fireEvent.change(dateTo, {
            target: { value: '2026-11-26' },
        });

        expect(defaultProps.onDateFromChange).toHaveBeenCalledWith('2026-11-21');
        expect(defaultProps.onDateToChange).toHaveBeenCalledWith('2026-11-26');
    });

    it('updates the grouping selection through the UI', () => {
        render(<FilterBar {...defaultProps} />);

        fireEvent.change(
            screen.getByRole('combobox', {
                name: 'Group tasks by',
            }),
            { target: { value: 'priority' } },
        );

        expect(defaultProps.onGroupByChange).toHaveBeenCalledWith('priority');
    });

    it('calls the clear filters callback when clicked', () => {
        render(<FilterBar {...defaultProps} />);

        fireEvent.click(
            screen.getByRole('button', {
                name: 'Clear filters',
            }),
        );

        expect(defaultProps.onClear).toHaveBeenCalledTimes(1);
    });

    it('disables assignee and tag filters while their data is loading', () => {
        render(
            <FilterBar
                {...defaultProps}
                isLoadingUsers
                isLoadingTags
            />,
        );

        expect(
            screen.getByRole('combobox', {
                name: 'Filter tasks by assignee',
            }),
        ).toBeDisabled();

        expect(
            screen.getByRole('combobox', {
                name: 'Filter tasks by tag',
            }),
        ).toBeDisabled();
    });
});
