import { useEffect, useRef, useState } from 'react';
import type { SavedViewConfiguration } from '../../types/savedView';
import type { TaskDateField, TaskDatePreset } from '../../logic/taskFilters';
import type { TaskSortField, SortDirection } from '../../logic/taskSorting';
import type { TaskGroupBy } from '../../logic/taskGrouping';
import { TASK_PRIORITIES, TASK_STATUSES } from '../../types/task';

// Available layouts for a saved view.
type SavedLayout = 'list' | 'board' | 'calendar' | 'timeline';

// These are the values needed to display the save form.
interface SaveViewDialogProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (name: string, configuration: SavedViewConfiguration) => void;
    initialConfiguration: SavedViewConfiguration;
    projects: { id: string; name: string }[];
    users: { id: string; name: string }[];
    tags: { id: string; name: string; color: string | null }[];
}

// Displays a form for creating a saved view.
export default function SaveViewDialog({
    isOpen,
    onClose,
    onSave,
    initialConfiguration,
    projects,
    users,
    tags,
}: SaveViewDialogProps) {
    // useRef provides access to the native HTML dialog element.
    const dialogRef = useRef<HTMLDialogElement>(null);

    // ----- View name state -----
    const [viewName, setViewName] = useState('');

    // ----- Filter form state -----
    // Store the current filter values entered or selected by the user.
    const [searchText, setSearchText] = useState('');
    const [selectedProjectId, setSelectedProjectId] = useState('all');
    const [selectedStatus, setSelectedStatus] = useState('all');
    const [selectedPriority, setSelectedPriority] = useState('all');
    const [selectedAssigneeId, setSelectedAssigneeId] = useState('all');
    const [selectedTagId, setSelectedTagId] = useState('');
    const [selectedDateField, setSelectedDateField] = useState<TaskDateField>('due_date');
    const [selectedDatePreset, setSelectedDatePreset] = useState<TaskDatePreset>('all');
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');

    // ----- Sorting, grouping and layout form state -----
    // These states control how tasks will be organised in the saved view.
    const [sortField, setSortField] = useState<TaskSortField>('title');
    const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
    const [groupBy, setGroupBy] = useState<TaskGroupBy>('section');
    const [layout, setLayout] = useState<SavedLayout>('list');

    // Open or close the dialog when its visibility changes.
    useEffect(() => {
        const dialog = dialogRef.current;   
        if (!dialog) return;

        // Open the dialog and focus its container instead of the first input.
        if (isOpen && !dialog.open) {
            dialog.showModal();
                
            // Reset the dialog's scroll position when it opens.
            dialog.scrollTop = 0;

            dialog.focus();
        } else if (!isOpen && dialog.open) {
            dialog.close();
        }
    }, [isOpen]);

    // Load the current ListPage settings when the dialog opens.
    useEffect(() => {
        // Do not reset the form when the dialog is closed.
        if (!isOpen) return;

        // Reset the form fields when opening the dialog.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setViewName('');

        // Load the current filter values from the active ListPage configuration.
        setSearchText(initialConfiguration.filters.searchText);
        setSelectedProjectId(initialConfiguration.filters.selectedProjectId);
        setSelectedStatus(initialConfiguration.filters.selectedStatus);
        setSelectedPriority(initialConfiguration.filters.selectedPriority);
        setSelectedAssigneeId(initialConfiguration.filters.selectedAssigneeId);
        setSelectedTagId(initialConfiguration.filters.selectedTagId);
        setSelectedDateField(initialConfiguration.filters.selectedDateField);
        setSelectedDatePreset(initialConfiguration.filters.selectedDatePreset);
        setDateFrom(initialConfiguration.filters.dateFrom);
        setDateTo(initialConfiguration.filters.dateTo);

        // Load the current sorting and grouping values.
        setSortField(initialConfiguration.sorting.sortField);
        setSortDirection(initialConfiguration.sorting.sortDirection);
        setGroupBy(initialConfiguration.grouping.groupBy);

        // Load the current layout.
        setLayout(initialConfiguration.layout.viewType);
    }, [isOpen, initialConfiguration]);

    // Keep keyboard focus within the open saved view dialog.
    function handleDialogKeyDown(e: React.KeyboardEvent<HTMLDialogElement>) {
        // Only handle Tab navigation.
        if (e.key !== 'Tab') return;

        const dialog = dialogRef.current;
        if (!dialog) return;

        // Find all visible and enabled elements that can receive keyboard focus.
        // Hidden or disabled elements should not be included in the focus order.
        const focusableElements = Array.from(
            dialog.querySelectorAll<HTMLElement>(
                'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
            ),
        ).filter(
            (element) =>
                element.getAttribute('aria-hidden') !== 'true' &&
                element.getClientRects().length > 0,
        );

        // Keep focus on the dialog if there are no focusable elements.
        if (focusableElements.length === 0) {
            e.preventDefault();
            dialog.focus();
            return;
        }

        // Get the first and last focusable elements to control
        // where keyboard focus moves when reaching either end.
        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];
        const activeElement = document.activeElement;

        // Move focus to the last control when Shift + Tab is pressed
        // on the first control or when focus is outside the dialog.
        if (
            e.shiftKey &&
            (activeElement === firstElement || !dialog.contains(activeElement))
        ) {
            e.preventDefault();
            lastElement.focus();
        }

        // Return focus to the first control when Tab is pressed
        // on the last control or when focus is outside the dialog.
        else if (
            !e.shiftKey &&
            (activeElement === lastElement || !dialog.contains(activeElement))
        ) {
            e.preventDefault();
            firstElement.focus();
        }
    }

    // Submit the new saved view and its complete configuration.
    function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        // Prevent the browser from refreshing the page on form submission.
        e.preventDefault();

        // Remove unnecessary spaces from the beginning and end of the view name.
        const trimmedName = viewName.trim();

        // Do not allow an empty or whitespace-only view name.
        if (!trimmedName) return;

        // Collect all current form values into the saved-view configuration.
        const configuration: SavedViewConfiguration = {
            filters: {
                searchText,
                selectedProjectId,
                selectedStatus,
                selectedPriority,
                selectedAssigneeId,
                selectedTagId,
                selectedDateField,
                selectedDatePreset,
                dateFrom,
                dateTo,
            },
            sorting: {
                sortField,
                sortDirection,
            },
            grouping: {
                groupBy,
            },
            layout: {
                viewType: layout,
            },
        };

        // Pass the cleaned name and complete configuration to the parent component.
        onSave(trimmedName, configuration);
    }

    return (
        <dialog
            ref={dialogRef}
            className="save-view-dialog"
            aria-labelledby="saved-view-dialog-title"
            onKeyDown={handleDialogKeyDown}
            tabIndex={-1}
            onCancel={(e) => {
                // Prevent the native dialog from closing before
                // the parent component handles the close action.
                e.preventDefault();
                onClose();
            }}
            onClick={(e) => {
                // Close the dialog when the user clicks outside its content.
                if (e.target === e.currentTarget) {
                    onClose();
                }
            }}
        >
            <div className="saved-view-dialog-header">
                <h2 id="saved-view-dialog-title">Save View</h2>
                <p className="saved-view-dialog-description">
                    Give your view a name and configure its filters, sorting, grouping and layout.
                </p>
            </div>

            <form onSubmit={handleSubmit}>
                {/* View name. */}
                <div className="save-view-form-group">
                    <label htmlFor="saved-view-name">View Name</label>
                    <input
                        id="saved-view-name"
                        type="text"
                        value={viewName}
                        onChange={(e) => setViewName(e.target.value)}
                        placeholder="Enter view name"
                        required
                    />
                </div>

                {/* Search and filter settings. */}
                <div className="save-view-form-group">
                    <label htmlFor="save-view-search">Search Tasks</label>
                    <input
                        id="save-view-search"
                        type="text"
                        value={searchText}
                        onChange={(e) => setSearchText(e.target.value)}
                        placeholder="Search by task title or description"
                    />
                </div>

                <div className="save-view-form-group">
                    <label htmlFor="save-view-project">Project</label>
                    <select
                        id="save-view-project"
                        value={selectedProjectId}
                        onChange={(e) => setSelectedProjectId(e.target.value)}
                    >
                        <option value="all">All Projects</option>
                        <option value="no-project">No Project</option>
                        {projects.map((project) => (
                            // Use the project ID as the key so React can
                            // identify each option when the list changes.
                            <option key={project.id} value={project.id}>
                                {project.name}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="save-view-form-group">
                    <label htmlFor="save-view-status">Status</label>
                    <select
                        id="save-view-status"
                        value={selectedStatus}
                        onChange={(e) => setSelectedStatus(e.target.value)}
                    >
                        <option value="all">All Statuses</option>
                        {TASK_STATUSES.map((status) => (
                            <option key={status} value={status}>
                                {status}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="save-view-form-group">
                    <label htmlFor="save-view-priority">Priority</label>
                    <select
                        id="save-view-priority"
                        value={selectedPriority}
                        onChange={(e) => setSelectedPriority(e.target.value)}
                    >
                        <option value="all">All Priorities</option>
                        {TASK_PRIORITIES.map((priority) => (
                            <option key={priority} value={priority}>
                                {priority}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="save-view-form-group">
                    <label htmlFor="save-view-assignee">Assignee</label>
                    <select
                        id="save-view-assignee"
                        value={selectedAssigneeId}
                        onChange={(e) => setSelectedAssigneeId(e.target.value)}
                    >
                        <option value="all">All Assignees</option>
                        <option value="unassigned">Unassigned</option>
                        {users.map((user) => (
                            <option key={user.id} value={user.id}>
                                {user.name}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="save-view-form-group">
                    <label htmlFor="save-view-tag">Tag</label>
                    <select
                        id="save-view-tag"
                        value={selectedTagId}
                        onChange={(e) => setSelectedTagId(e.target.value)}
                    >
                        <option value="">All Tags</option>
                        {tags.map((tag) => (
                            <option key={tag.id} value={tag.id}>
                                {tag.name}
                            </option>
                        ))}
                    </select>
                </div>

                {/* Date filter settings. */}
                <div className="save-view-form-group">
                    <label htmlFor="save-view-date-field">Date Field</label>
                    <select
                        id="save-view-date-field"
                        value={selectedDateField}
                        // Type assertion tells TypeScript that the selected
                        // value matches one of the supported date fields.
                        onChange={(e) => setSelectedDateField(e.target.value as TaskDateField)}
                    >
                        <option value="due_date">Due Date</option>
                        <option value="start_date">Start Date</option>
                    </select>
                </div>

                <div className="save-view-form-group">
                    <label htmlFor="save-view-date-preset">Date Filter</label>
                    <select
                        id="save-view-date-preset"
                        value={selectedDatePreset}
                        onChange={(e) => setSelectedDatePreset(e.target.value as TaskDatePreset)}
                    >
                        <option value="all">All Dates</option>
                        <option value="overdue">Overdue</option>
                        <option value="today">Today</option>
                        <option value="upcoming">Upcoming (Next 7 Days)</option>
                        <option value="no-date">No Date</option>
                        <option value="custom">Custom Date Range</option>
                    </select>
                </div>

                {/* Show the custom date inputs only when the custom
                    date preset is selected. */}
                {selectedDatePreset === 'custom' && (
                    <div>
                        <div className="save-view-form-group">
                            <label htmlFor="save-view-date-from">From</label>
                            <input
                                id="save-view-date-from"
                                type="date"
                                value={dateFrom}
                                onChange={(e) => setDateFrom(e.target.value)}
                            />
                        </div>

                        <div className="save-view-form-group">
                            <label htmlFor="save-view-date-to">To</label>
                            <input
                                id="save-view-date-to"
                                type="date"
                                value={dateTo}
                                onChange={(e) => setDateTo(e.target.value)}
                            />
                        </div>
                    </div>
                )}

                {/* Sorting and grouping settings. */}
                <div className="save-view-form-group">
                    <label htmlFor="save-view-sort-field">Sort By</label>
                    <select
                        id="save-view-sort-field"
                        value={sortField}
                        onChange={(e) => setSortField(e.target.value as TaskSortField)}
                    >
                        <option value="title">Task Title</option>
                        <option value="project">Project</option>
                        <option value="priority">Priority</option>
                        <option value="status">Status</option>
                        <option value="assignee">Assignee</option>
                        <option value="start_date">Start Date</option>
                        <option value="due_date">Due Date</option>
                    </select>
                </div>

                <div className="save-view-form-group">
                    <label htmlFor="save-view-sort-direction">Sort Direction</label>
                    <select
                        id="save-view-sort-direction"
                        value={sortDirection}
                        onChange={(e) => setSortDirection(e.target.value as SortDirection)}
                    >
                        <option value="asc">Ascending</option>
                        <option value="desc">Descending</option>
                    </select>
                </div>

                <div className="save-view-form-group">
                    <label htmlFor="save-view-grouping">Group By</label>
                    <select
                        id="save-view-grouping"
                        value={groupBy}
                        onChange={(e) => setGroupBy(e.target.value as TaskGroupBy)}
                    >
                        <option value="none">No Grouping</option>
                        <option value="section">Section</option>
                        <option value="status">Status</option>
                        <option value="priority">Priority</option>
                        <option value="project">Project</option>
                        <option value="assignee">Assignee</option>
                    </select>
                </div>

                {/* Layout setting. */}
                <div className="save-view-form-group">
                    <label htmlFor="save-view-layout">Layout</label>
                    <select
                        id="save-view-layout"
                        value={layout}
                        onChange={(e) => setLayout(e.target.value as SavedLayout)}
                    >
                        <option value="list">List</option>
                        <option value="board">Board</option>
                        <option value="calendar">Calendar</option>
                        <option value="timeline">Timeline</option>
                    </select>
                </div>

                <div className="save-view-form-actions">
                    <button
                        type="button"
                        className="save-view-cancel"
                        onClick={onClose}
                    >
                        Cancel
                    </button>
                    <button type="submit" className="save-view-submit">
                        Save
                    </button>
                </div>
            </form>
        </dialog>
    );
}