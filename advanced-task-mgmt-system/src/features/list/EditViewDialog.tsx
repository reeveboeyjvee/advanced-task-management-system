import { useEffect, useRef, useState } from 'react';
import type { SavedView, SavedViewConfiguration } from '../../types/savedView';
import type { TaskDateField, TaskDatePreset } from '../../logic/taskFilters';
import type { TaskSortField, SortDirection } from '../../logic/taskSorting';
import type { TaskGroupBy } from '../../logic/taskGrouping';
import { TASK_PRIORITIES, TASK_STATUSES } from '../../types/task';

// Available layouts for a saved view.
type SavedLayout = 'list' | 'board' | 'calendar' | 'timeline';

// These are the values needed to display the edit form.
interface EditViewDialogProps {
    isOpen: boolean;
    view: SavedView | null;
    onClose: () => void;
    onUpdate: (configuration: SavedViewConfiguration) => void;
    projects: { id: string; name: string }[];
    users: { id: string; name: string }[];
    tags: { id: string; name: string; color: string | null }[];
}

// Displays a form for editing an existing saved view.
export default function EditViewDialog({
    isOpen,
    view,
    onClose,
    onUpdate,
    projects,
    users,
    tags,
}: EditViewDialogProps) {
    // useRef gives access to the actual HTML dialog element so its
    // native showModal() and close() methods can be called.
    const dialogRef = useRef<HTMLDialogElement>(null);

    // ----- Filter form state -----
    // Each useState stores the current value selected or entered in the form.
    // These values are used to build the updated saved-view configuration.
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
    const [sortField, setSortField] = useState<TaskSortField>('title');
    const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
    const [groupBy, setGroupBy] = useState<TaskGroupBy>('section');
    const [layout, setLayout] = useState<SavedLayout>('list');

    // Check whether the current form settings differ from the saved configuration.
    const hasChanges = !!view && (
        searchText !== view.configuration.filters.searchText ||
        selectedProjectId !== view.configuration.filters.selectedProjectId ||
        selectedStatus !== view.configuration.filters.selectedStatus ||
        selectedPriority !== view.configuration.filters.selectedPriority ||
        selectedAssigneeId !== view.configuration.filters.selectedAssigneeId ||
        selectedTagId !== view.configuration.filters.selectedTagId ||
        selectedDateField !== view.configuration.filters.selectedDateField ||
        selectedDatePreset !== view.configuration.filters.selectedDatePreset ||
        dateFrom !== view.configuration.filters.dateFrom ||
        dateTo !== view.configuration.filters.dateTo ||
        sortField !== view.configuration.sorting.sortField ||
        sortDirection !== view.configuration.sorting.sortDirection ||
        groupBy !== view.configuration.grouping.groupBy ||
        layout !== view.configuration.layout.viewType
    );

    // Open or close the dialog when its visibility changes.
    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        // showModal() opens the dialog as a modal, while close() hides it.
        // Checking dialog.open prevents calling these methods unnecessarily.
        if (isOpen && !dialog.open) {
            dialog.showModal();

            // Reset the dialog's scroll position when it opens.
            dialog.scrollTop = 0;

            // Keep focus on the dialog instead of automatically focusing a form field.
            dialog.focus();
        } else if (!isOpen && dialog.open) {
            dialog.close();
        }
    }, [isOpen]);

    // Load the selected saved view's settings into the form when it opens.
    useEffect(() => {
        // Do not restore settings when the dialog is closed or no view is selected.
        if (!isOpen || !view) return;

        // Separate the saved configuration into its filter, sorting,
        // grouping and layout settings to make them easier to restore.
        const { filters, sorting, grouping, layout: savedLayout } = view.configuration;

        // Restore the saved filter values.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setSearchText(filters.searchText);
        setSelectedProjectId(filters.selectedProjectId);
        setSelectedStatus(filters.selectedStatus);
        setSelectedPriority(filters.selectedPriority);
        setSelectedAssigneeId(filters.selectedAssigneeId);
        setSelectedTagId(filters.selectedTagId);
        setSelectedDateField(filters.selectedDateField);
        setSelectedDatePreset(filters.selectedDatePreset);
        setDateFrom(filters.dateFrom);
        setDateTo(filters.dateTo);

        // Restore the saved sorting and grouping values.
        setSortField(sorting.sortField);
        setSortDirection(sorting.sortDirection);
        setGroupBy(grouping.groupBy);

        // Restore the saved layout.
        setLayout(savedLayout.viewType);
    }, [isOpen, view]);

    // Keep keyboard focus within the open edit dialog.
    function handleDialogKeyDown(e: React.KeyboardEvent<HTMLDialogElement>) {
        // Only handle the Tab key because other keyboard interactions
        // should continue to work normally.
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

        // If there are no focusable elements, keep focus on the dialog itself.
        if (focusableElements.length === 0) {
            e.preventDefault();
            dialog.focus();
            return;
        }

        // Get the first and last elements so keyboard focus can wrap around.
        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];
        const activeElement = document.activeElement;
        
        // Shift + Tab moves backwards. If focus is already on the first
        // element, move it to the last element instead of leaving the dialog.
        if (
            e.shiftKey &&
            (activeElement === firstElement || !dialog.contains(activeElement))
        ) {
            e.preventDefault();
            lastElement.focus();
        } else if (
            // Tab moves forwards. If focus is already on the last element,
            // move it back to the first element instead of leaving the dialog.
            !e.shiftKey &&
            (activeElement === lastElement || !dialog.contains(activeElement))
        ) {
            e.preventDefault();
            firstElement.focus();
        }
    }

    // Submit the edited settings without changing the saved view's name.
    function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        // Prevent the browser from refreshing the page when the form is submitted.
        e.preventDefault();

        // Collect the current form state into the configuration structure
        // expected by the saved-view update function.
        const updatedConfiguration: SavedViewConfiguration = {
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

        // Pass the updated configuration to the parent component.
        // The saved view's name is not included, so it remains unchanged.
        onUpdate(updatedConfiguration);
    }

    return (
        <dialog
            ref={dialogRef}
            className="save-view-dialog"
            aria-labelledby="edit-view-dialog-title"
            onKeyDown={handleDialogKeyDown}
            tabIndex={-1}
            onCancel={(e) => {
                // Prevent the native dialog from closing before the parent
                // component handles the close action.
                e.preventDefault();
                onClose();
            }}
            onClick={(e) => {
                // Close the dialog when the user clicks outside its content.
                // Comparing target and currentTarget ensures clicks inside
                // the dialog content do not trigger this behaviour.
                if (e.target === e.currentTarget) {
                    onClose();
                }
            }}
        >
            <div className="saved-view-dialog-header">
                <h2 id="edit-view-dialog-title">Edit Saved View</h2>
                <p className="saved-view-dialog-description">
                    Update the filters, sorting, grouping and layout for this saved view.
                </p>
            </div>

            <form onSubmit={handleSubmit}>
                {/* Search and filter settings. */}
                <div className="save-view-form-group">
                    <label htmlFor="edit-view-search">Search Tasks</label>
                    <input
                        id="edit-view-search"
                        type="text"
                        value={searchText}
                        // Controlled input: React state stores the current input value.
                        onChange={(e) => setSearchText(e.target.value)}
                        placeholder="Search by task title or description"
                    />
                </div>

                <div className="save-view-form-group">
                    <label htmlFor="edit-view-project">Project</label>
                    <select
                        id="edit-view-project"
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
                    <label htmlFor="edit-view-status">Status</label>
                    <select
                        id="edit-view-status"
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
                    <label htmlFor="edit-view-priority">Priority</label>
                    <select
                        id="edit-view-priority"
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
                    <label htmlFor="edit-view-assignee">Assignee</label>
                    <select
                        id="edit-view-assignee"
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
                    <label htmlFor="edit-view-tag">Tag</label>
                    <select
                        id="edit-view-tag"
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
                    <label htmlFor="edit-view-date-field">Date Field</label>
                    <select
                        id="edit-view-date-field"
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
                    <label htmlFor="edit-view-date-preset">Date Filter</label>
                    <select
                        id="edit-view-date-preset"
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

                {/* Only show the custom date inputs when the custom date
                    preset is selected. */}
                {selectedDatePreset === 'custom' && (
                    <div>
                        <div className="save-view-form-group">
                            <label htmlFor="edit-view-date-from">From</label>
                            <input
                                id="edit-view-date-from"
                                type="date"
                                value={dateFrom}
                                onChange={(e) => setDateFrom(e.target.value)}
                            />
                        </div>
                        <div className="save-view-form-group">
                            <label htmlFor="edit-view-date-to">To</label>
                            <input
                                id="edit-view-date-to"
                                type="date"
                                value={dateTo}
                                onChange={(e) => setDateTo(e.target.value)}
                            />
                        </div>
                    </div>
                )}

                {/* Sorting and grouping settings. */}
                <div className="save-view-form-group">
                    <label htmlFor="edit-view-sort-field">Sort By</label>
                    <select
                        id="edit-view-sort-field"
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
                    <label htmlFor="edit-view-sort-direction">Sort Direction</label>
                    <select
                        id="edit-view-sort-direction"
                        value={sortDirection}
                        onChange={(e) => setSortDirection(e.target.value as SortDirection)}
                    >
                        <option value="asc">Ascending</option>
                        <option value="desc">Descending</option>
                    </select>
                </div>

                <div className="save-view-form-group">
                    <label htmlFor="edit-view-grouping">Group By</label>
                    <select
                        id="edit-view-grouping"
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
                    <label htmlFor="edit-view-layout">Layout</label>
                    <select
                        id="edit-view-layout"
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
                    <button type="button" className="save-view-cancel" onClick={onClose}>
                        Cancel
                    </button>
                    <button
                        type="submit"
                        className="save-view-submit"
                        disabled={!hasChanges}
                    >
                        Update
                    </button>
                </div>
            </form>
        </dialog>
    );
}