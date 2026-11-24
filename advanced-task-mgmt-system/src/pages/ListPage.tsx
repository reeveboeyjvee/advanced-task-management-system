import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import {
    getSavedViews,
    createSavedView,
    renameSavedView,
    updateSavedViewConfiguration,
    deleteSavedView,
} from '../api/savedViewApi';
import { getTags, getTaskTagAssignments } from '../api/tagApi';
import TaskDialog from '../components/tasks/TaskDialog';
import BulkActionBar from '../features/list/BulkActionBar';
import DeleteConfirmMenu from '../features/list/DeleteConfirmMenu';
import EditViewDialog from '../features/list/EditViewDialog';
import FilterBar from '../features/list/FilterBar';
import GroupHeader from '../features/list/GroupHeader';
import Pagination from '../features/list/Pagination';
import RenameViewDialog from '../features/list/RenameViewDialog';
import SavedViewsMenu from '../features/list/SavedViewsMenu';
import SaveViewDialog from '../features/list/SaveViewDialog';
import TaskSearchBar from '../features/list/TaskSearchBar';
import TaskTable from '../features/list/TaskTable';
import { useAuth } from '../hooks/useAuth';
import { useTasks } from '../hooks/useTasks';
import { filterTasks, type TaskDateField, type TaskDatePreset } from '../logic/taskFilters';
import { groupTasks, type TaskGroupBy } from '../logic/taskGrouping';
import { sortTasks, type TaskSortField, type SortDirection } from '../logic/taskSorting';
import {
    useAppStatus,
    useDependencyState,
    usePeopleState,
    useProjectState,
    useTaskState,
} from '../state/StateContext';
import type { SavedView, SavedViewConfiguration } from '../types/savedView';
import type { Tag } from '../types/tag';
import type { Task, TaskPriority, TaskStatus } from '../types/task';

// ---------------------------------------------------------------------------
// Constants, types and helpers
// ---------------------------------------------------------------------------

// The different layouts that a saved view can open.
type SavedLayout = 'list' | 'board' | 'calendar' | 'timeline';

// Represents the relationship between a task and one of its assigned tags.
type TaskTagAssignment = { task_id: string; tag_id: string };

// Get the parameter type expected by bulkEditTasks so bulk updates use the same
// change structure as the existing task update function.
type BulkChanges = Parameters<ReturnType<typeof useTasks>['bulkEditTasks']>[1];

// Routes for each saved layout.
const LAYOUT_ROUTES: Record<SavedLayout, string> = {
    list: '/tasks',
    board: '/board',
    calendar: '/calendar',
    timeline: '/timeline',
};

// Number of tasks displayed on each page by default.
const DEFAULT_TASKS_PER_PAGE = 25;

// Users are loaded by StateProvider, so there is no separate loading or error state here.
const IS_LOADING_USERS = false;
const USER_LOAD_ERROR: string | null = null;

// Explanatory notes shown in the delete confirmation menus when other tasks depend
// on the task or tasks being deleted.
const SINGLE_DELETE_NOTE =
    'Deleting this task may affect the tasks listed above. Their dependency records will be preserved.';
const BULK_DELETE_NOTE =
    'Deleting the selected tasks may affect the tasks listed above. Their dependency records will be preserved.';

// Return a new Set with the value added, or removed if it was already there.
function toggleSetValue<T>(set: Set<T>, value: T): Set<T> {
    // Create a copy so the original Set is not modified directly.
    const updated = new Set(set);

    if (updated.has(value)) {
        updated.delete(value);
    } else {
        updated.add(value);
    }

    return updated;
}

// A saved view belongs to a project only when one specific project is selected.
function getViewProjectId(selectedProjectId: string): string | null {
    // The 'all' and 'no-project' filters do not represent a specific project ID.
    return selectedProjectId === 'all' || selectedProjectId === 'no-project'
        ? null
        : selectedProjectId;
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
export default function ListPage() {
    const navigate = useNavigate();
    const { user } = useAuth();

    // Read the project filter and task view from the URL so users can
    // bookmark or share a link that opens the list for one project.
    const [searchParams, setSearchParams] = useSearchParams();
    const showArchivedTasks = searchParams.get('taskView') === 'archived';

    // The URL is the single source of truth for the project filter.
    // 'all' = every project, 'no-project' = tasks without a project, otherwise a project id.
    const selectedProjectId = searchParams.get('projectId') ?? 'all';

    // Only set when one specific project is selected (used for the header,
    // the project column and the new-task dialog).
    const projectId = getViewProjectId(selectedProjectId);

    // Update the project filter in the URL while preserving other parameters.
    function setSelectedProjectId(value: string) {
        setSearchParams(
            (currentParams) => {
                // Copy the current parameters so unrelated filters are not removed.
                const updatedParams = new URLSearchParams(currentParams);

                if (value === 'all') {
                    updatedParams.delete('projectId');
                } else {
                    updatedParams.set('projectId', value);
                }

                return updatedParams;
            },
            { replace: true },
        );
    }

    // StateProvider owns the loaded data.
    const { tasks, taskTagsRefreshVersion } = useTaskState();
    const { projects, sections } = useProjectState();
    const { dependencies } = useDependencyState();
    const { users } = usePeopleState();
    const { isLoading, error } = useAppStatus();

    // These operations perform database work and keep shared task state in sync.
    const { editTask, bulkEditTasks, removeTask, duplicateTask, archiveTask, restoreArchivedTask } =
        useTasks();

    // -----------------------------------------------------------------------
    // State
    // -----------------------------------------------------------------------
    // ----- Task dialog -----
    // The dialog is shared for create and edit: a null selected task means create mode.
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);

    // ----- Selection and saving -----
    // Sets make it easy to check whether a task is selected or currently being saved.
    const [savingTaskIds, setSavingTaskIds] = useState<Set<string>>(() => new Set());
    const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(() => new Set());
    const [collapsedGroupKeys, setCollapsedGroupKeys] = useState<Set<string>>(() => new Set());

    // ----- Delete menus -----
    // Only one delete confirmation menu can be open at a time. Its trigger and menu
    // refs are also used to position it and detect clicks outside either element.
    const [taskPendingDelete, setTaskPendingDelete] = useState<string | null>(null);
    const [bulkDeleteMenuOpen, setBulkDeleteMenuOpen] = useState(false);
    const [deleteMenuPosition, setDeleteMenuPosition] = useState<{
        top: number;
        left: number;
    } | null>(null);
    const deleteTriggerRef = useRef<HTMLButtonElement | null>(null);
    const bulkDeleteTriggerRef = useRef<HTMLButtonElement | null>(null);
    const deleteMenuRef = useRef<HTMLDivElement | null>(null);

    // ----- Tags -----
    const [tags, setTags] = useState<Tag[]>([]);
    const [isLoadingTags, setIsLoadingTags] = useState(true);
    const [tagLoadError, setTagLoadError] = useState<string | null>(null);
    const [taskTagAssignments, setTaskTagAssignments] = useState<TaskTagAssignment[]>([]);
    const [isLoadingTaskTagAssignments, setIsLoadingTaskTagAssignments] = useState(false);
    const [taskTagAssignmentsError, setTaskTagAssignmentsError] = useState<string | null>(null);
    // Used to ignore results from out-of-date tag requests.
    const taskTagAssignmentRequestId = useRef(0);

    // ----- Filters -----
    const [searchText, setSearchText] = useState('');
    // An empty string means that no tag filter is currently applied.
    const [selectedTagId, setSelectedTagId] = useState('');
    // 'all' means every status, priority or assignee stays visible.
    // (The project filter lives in the URL; see selectedProjectId above.)
    const [selectedStatus, setSelectedStatus] = useState('all');
    const [selectedPriority, setSelectedPriority] = useState('all');
    // Read the selected assignee from the URL when opening the List page.
    const [selectedAssigneeId, setSelectedAssigneeId] = useState(
        () => searchParams.get('assigneeId') ?? 'all',
    );
    const [selectedDateField, setSelectedDateField] = useState<TaskDateField>('due_date');
    const [selectedDatePreset, setSelectedDatePreset] = useState<TaskDatePreset>('all');
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');

    // ----- Grouping, sorting and pagination -----
    const [groupBy, setGroupBy] = useState<TaskGroupBy>('section');
    const [sortField, setSortField] = useState<TaskSortField>('title');
    const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
    const [currentPage, setCurrentPage] = useState(1);
    const [tasksPerPage, setTasksPerPage] = useState(DEFAULT_TASKS_PER_PAGE);

    // ----- Saved views -----
    const [savedViews, setSavedViews] = useState<SavedView[]>([]);
    const [isLoadingSavedViews, setIsLoadingSavedViews] = useState(true);
    const [isSaveViewDialogOpen, setIsSaveViewDialogOpen] = useState(false);
    const [viewToRename, setViewToRename] = useState<SavedView | null>(null);
    const [viewToEdit, setViewToEdit] = useState<SavedView | null>(null);
    const [selectedLayout, setSelectedLayout] = useState<SavedLayout>('list');

    // -----------------------------------------------------------------------
    // Lookup maps
    // -----------------------------------------------------------------------
    // Build Maps keyed by record ID so related names and details can be retrieved
    // without repeatedly searching through the original arrays.
    const sectionNames = useMemo(
        () => new Map(sections.map((section) => [section.id, section.name])),
        [sections],
    );

    const sectionPositions = useMemo(
        () => new Map(sections.map((section) => [section.id, section.position])),
        [sections],
    );

    const projectNames = useMemo(
        () => new Map(projects.map((project) => [project.id, project.name])),
        [projects],
    );

    const userNames = useMemo(
        () => new Map(users.map((person) => [person.id, person.name])),
        [users],
    );

    // Keep the tag records in a Map so a tag can be found using its ID.
    const tagsById = useMemo(() => new Map(tags.map((tag) => [tag.id, tag])), [tags]);

    // Group assigned tags by task so each row can find its tags quickly.
    const taskTagsByTaskId = useMemo(() => {
        const tagsByTask = new Map<string, Tag[]>();

        taskTagAssignments.forEach((assignment) => {
            // Find the full tag record for this assignment.
            const tag = tagsById.get(assignment.tag_id);
            if (!tag) return;

            // Add the tag to the task's existing list, or start a new list.
            const taskTags = tagsByTask.get(assignment.task_id) ?? [];
            taskTags.push(tag);
            tagsByTask.set(assignment.task_id, taskTags);
        });

        return tagsByTask;
    }, [taskTagAssignments, tagsById]);

    // Tasks that wait on a dependency which is not finished yet.
    const blockedTaskIds = useMemo(() => {
        // Build a lookup Map to check the status of each task required by a dependency.
        const tasksById = new Map(tasks.map((task) => [task.id, task]));

        return new Set(
            dependencies
                .filter((dependency) => {
                    const requiredTask = tasksById.get(dependency.depends_on_task_id);

                    // A task is blocked if its required task is missing or not completed.
                    return !requiredTask || requiredTask.status !== 'Done';
                })
                .map((dependency) => dependency.task_id),
        );
    }, [dependencies, tasks]);

    // -----------------------------------------------------------------------
    // Derived task lists
    // -----------------------------------------------------------------------
    // Top-level tasks (no parent). The project filter is applied later by
    // filterTasks, using the project selected in the filter bar / URL.
    const activeTasks = useMemo(
        () => tasks.filter((task) => task.parent_task_id === null && task.archived_at === null),
        [tasks],
    );

    // Keep archived tasks separate from active tasks so the view switch can
    // display one group without changing the tasks stored in shared state.
    const archivedTasks = useMemo(
        () => tasks.filter((task) => task.parent_task_id === null && task.archived_at !== null),
        [tasks],
    );

    // Apply every search and filter selection to the tasks in the current view.
    const filteredTasks = useMemo(() => {
        // Choose the active or archived list before applying the selected filters.
        const currentTasks = showArchivedTasks ? archivedTasks : activeTasks;

        return filterTasks(currentTasks, {
            search: searchText,
            projectId: selectedProjectId,
            status: selectedStatus as TaskStatus | 'all',
            priority: selectedPriority as TaskPriority | 'all',
            assigneeId: selectedAssigneeId,
            dateField: selectedDateField,
            datePreset: selectedDatePreset,
            dateFrom,
            dateTo,
            tagId: selectedTagId || 'all',
            tagAssignments: taskTagAssignments,
        });
    }, [
        activeTasks,
        archivedTasks,
        showArchivedTasks,
        searchText,
        selectedProjectId,
        selectedStatus,
        selectedPriority,
        selectedAssigneeId,
        selectedDateField,
        selectedDatePreset,
        dateFrom,
        dateTo,
        selectedTagId,
        taskTagAssignments,
    ]);

    // Sort only the tasks that passed the current filters.
    const sortedTasks = useMemo(
        () =>
            sortTasks(filteredTasks, {
                field: sortField,
                direction: sortDirection,
                projectNames,
                userNames,
            }),
        [filteredTasks, sortField, sortDirection, projectNames, userNames],
    );

    // Calculate the number of pages, keeping at least one page for an empty result.
    const totalPages = Math.max(1, Math.ceil(sortedTasks.length / tasksPerPage));

    // Only the tasks that belong to the current page.
    const paginatedTasks = useMemo(() => {
        // Calculate the first task's position and take only the current page's range.
        const startIndex = (currentPage - 1) * tasksPerPage;
        return sortedTasks.slice(startIndex, startIndex + tasksPerPage);
    }, [sortedTasks, currentPage, tasksPerPage]);

    // Group the current page's tasks using the selected grouping option.
    const groupedTasks = useMemo(
        () =>
            groupTasks(paginatedTasks, groupBy, {
                sectionNames,
                sectionPositions,
                projectNames,
                userNames,
            }),
        [paginatedTasks, groupBy, sectionNames, sectionPositions, projectNames, userNames],
    );

    // Selected tasks that are currently visible after filtering.
    const selectedActiveTasks = useMemo(
        () => filteredTasks.filter((task) => selectedTaskIds.has(task.id)),
        [filteredTasks, selectedTaskIds],
    );

    // This is true only when there is at least one visible task and every visible
    // task is selected. It is used by the select-all checkbox.
    const areAllActiveTasksSelected =
        filteredTasks.length > 0 && selectedActiveTasks.length === filteredTasks.length;

    // Tasks that depend on the task awaiting deletion.
    const pendingDeleteDependents = useMemo(() => {
        if (!taskPendingDelete) return [];

        // Find tasks that list the task being deleted as a dependency.
        const dependentTaskIds = new Set(
            dependencies
                .filter((dependency) => dependency.depends_on_task_id === taskPendingDelete)
                .map((dependency) => dependency.task_id),
        );

        return tasks.filter((task) => dependentTaskIds.has(task.id));
    }, [taskPendingDelete, dependencies, tasks]);

    // Tasks that depend on selected tasks but are not selected themselves.
    const bulkDeleteDependents = useMemo(() => {
        // Use a Set of selected IDs to check whether each dependent task is also selected.
        const selectedIds = new Set(selectedActiveTasks.map((task) => task.id));

        const dependentTaskIds = new Set(
            dependencies
                .filter(
                    (dependency) =>
                        selectedIds.has(dependency.depends_on_task_id) &&
                        !selectedIds.has(dependency.task_id),
                )
                .map((dependency) => dependency.task_id),
        );

        return tasks.filter((task) => dependentTaskIds.has(task.id));
    }, [selectedActiveTasks, dependencies, tasks]);

    // -----------------------------------------------------------------------
    // Tag loading
    // -----------------------------------------------------------------------
    // A stable string that changes only when the set of task ids changes.
    const taskIdsKey = useMemo(
        () =>
            tasks
                .map((task) => task.id)
                .sort()
                .join(','),
        [tasks],
    );

    // -----------------------------------------------------------------------
    // Effects
    // -----------------------------------------------------------------------
    // Load tag assignments whenever the set of tasks changes.
    useEffect(() => {
        if (!taskIdsKey) return;

        // Track whether this effect is still active and whether its request is the latest.
        // This prevents an older request from replacing newer tag assignment data.
        let isActive = true;
        const currentRequestId = ++taskTagAssignmentRequestId.current;
        const isCurrentRequest = () =>
            isActive && currentRequestId === taskTagAssignmentRequestId.current;

        async function loadAssignments() {
            try {
                // Fetch assignments for the current set of task IDs.
                const assignments = await getTaskTagAssignments(taskIdsKey.split(','));

                if (isCurrentRequest()) {
                    setTaskTagAssignments(assignments);
                    setTaskTagAssignmentsError(null);
                }
            } catch (loadError) {
                if (isCurrentRequest()) {
                    setTaskTagAssignmentsError('Unable to load task tags.');
                    console.error('Unable to load task-tag assignments:', loadError);
                }
            } finally {
                // Only the latest active request should update the loading state.
                if (isCurrentRequest()) {
                    setIsLoadingTaskTagAssignments(false);
                }
            }
        }

        loadAssignments();

        return () => {
            // Mark this effect as inactive when its dependencies change or the page unmounts.
            isActive = false;
        };
    }, [taskIdsKey, taskTagsRefreshVersion]);

    // Load tags separately so the task list does not need to wait for them.
    useEffect(() => {
        // Prevent the response from updating state if the page has already unmounted.
        let isActive = true;

        async function loadTags() {
            try {
                const allTags = await getTags();
                if (isActive) setTags(allTags);
            } catch (loadError) {
                if (isActive) {
                    setTagLoadError('Unable to load tags.');
                    console.error('Unable to load tags:', loadError);
                }
            } finally {
                if (isActive) setIsLoadingTags(false);
            }
        }

        loadTags();

        return () => {
            isActive = false;
        };
    }, []);

    // Load the user's saved views when the List page is first rendered.
    useEffect(() => {
        let isActive = true;

        async function loadSavedViews() {
            try {
                const views = await getSavedViews();
                if (isActive) setSavedViews(views);
            } catch (loadError) {
                console.error('Unable to load saved views:', loadError);
            } finally {
                if (isActive) setIsLoadingSavedViews(false);
            }
        }

        loadSavedViews();

        return () => {
            isActive = false;
        };
    }, []);

    // Reset to the first page when the filters, sorting or grouping change.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setCurrentPage(1);
    }, [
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
        sortField,
        sortDirection,
        groupBy,
        showArchivedTasks,
        projectId,
    ]);

    // Keep the current page within the available page range.
    useEffect(() => {
        if (currentPage > totalPages) {
            // Move back to the last available page if filtering removes enough tasks.
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setCurrentPage(totalPages);
        }
    }, [currentPage, totalPages]);

    // Clear selected tasks when the user changes projects or switches views.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setSelectedTaskIds(new Set());
    }, [projectId, showArchivedTasks]);

    // Keep the selected assignee in the URL so the filtered view can be refreshed.
    useEffect(() => {
        setSearchParams(
            (currentParams) => {
                const updatedParams = new URLSearchParams(currentParams);

                if (selectedAssigneeId === 'all') {
                    updatedParams.delete('assigneeId');
                } else {
                    updatedParams.set('assigneeId', selectedAssigneeId);
                }

                return updatedParams;
            },
            { replace: true },
        );
    }, [selectedAssigneeId, setSearchParams]);

    // -----------------------------------------------------------------------
    // Delete menus
    // -----------------------------------------------------------------------
    function closeDeleteMenus() {
        setTaskPendingDelete(null);
        setBulkDeleteMenuOpen(false);
    }

    function updateDeleteMenuPosition() {
        const trigger = bulkDeleteMenuOpen
            ? bulkDeleteTriggerRef.current
            : deleteTriggerRef.current;
        if (!trigger) return;

        // Measure in viewport coordinates because the menu is rendered in a portal
        // with fixed positioning.
        const triggerRect = trigger.getBoundingClientRect();
        const menuWidth = 180;
        const menuHeight = deleteMenuRef.current?.offsetHeight ?? 88;
        const gap = 8;
        const edgePadding = 8;

        // Keep the menu inside the left and right edges of the browser window.
        const left = Math.max(
            edgePadding,
            Math.min(triggerRect.right - menuWidth, window.innerWidth - menuWidth - edgePadding),
        );

        // Prefer opening below the button, but flip above it when there is not enough room.
        const belowTop = triggerRect.bottom + gap;
        const top =
            belowTop + menuHeight <= window.innerHeight - edgePadding
                ? belowTop
                : Math.max(edgePadding, triggerRect.top - menuHeight - gap);

        setDeleteMenuPosition({ top, left });
    }

    // While a delete menu is open: position it, keep it aligned, and close it on
    // outside click or Escape.
    useEffect(() => {
        if (!taskPendingDelete && !bulkDeleteMenuOpen) return;

        function handleOutsideClick(e: MouseEvent) {
            const target = e.target;

            // Close the menu only when the click is outside the menu and both triggers.
            if (
                target instanceof Node &&
                !deleteMenuRef.current?.contains(target) &&
                !deleteTriggerRef.current?.contains(target) &&
                !bulkDeleteTriggerRef.current?.contains(target)
            ) {
                closeDeleteMenus();
            }
        }

        function handleEscape(e: KeyboardEvent) {
            if (e.key === 'Escape') closeDeleteMenus();
        }

        // Calculate a position right away for the first render, then keep it
        // aligned while the trigger moves due to scrolling or resizing.
        updateDeleteMenuPosition();
        window.addEventListener('resize', updateDeleteMenuPosition);
        window.addEventListener('scroll', updateDeleteMenuPosition, true);
        document.addEventListener('mousedown', handleOutsideClick);
        document.addEventListener('keydown', handleEscape);

        return () => {
            // Remove listeners when the menu closes or the effect runs again.
            window.removeEventListener('resize', updateDeleteMenuPosition);
            window.removeEventListener('scroll', updateDeleteMenuPosition, true);
            document.removeEventListener('mousedown', handleOutsideClick);
            document.removeEventListener('keydown', handleEscape);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [taskPendingDelete, bulkDeleteMenuOpen]);

    // Open or close the delete menu for one task row.
    const handleDeleteClick = useCallback(
        (task: Task, trigger: HTMLButtonElement) => {
            if (taskPendingDelete === task.id) {
                setTaskPendingDelete(null);
                return;
            }

            // Store the clicked button so the confirmation menu can be positioned beside it.
            deleteTriggerRef.current = trigger;
            setBulkDeleteMenuOpen(false);
            setDeleteMenuPosition(null);
            setTaskPendingDelete(task.id);
        },
        [taskPendingDelete],
    );

    // Open or close the delete menu for the bulk selection.
    function handleBulkDeleteClick() {
        if (bulkDeleteMenuOpen) {
            setBulkDeleteMenuOpen(false);
            return;
        }

        // Close any single-task menu before opening the bulk delete menu.
        setTaskPendingDelete(null);
        deleteTriggerRef.current = null;
        setDeleteMenuPosition(null);
        setBulkDeleteMenuOpen(true);
    }

    // -----------------------------------------------------------------------
    // View, filter, sort and selection handlers
    // -----------------------------------------------------------------------
    // Update the task view in the URL while preserving other parameters.
    function handleTaskViewChange(showArchived: boolean) {
        setSearchParams((currentParams) => {
            const updatedParams = new URLSearchParams(currentParams);

            if (showArchived) {
                updatedParams.set('taskView', 'archived');
            } else {
                updatedParams.delete('taskView');
            }

            return updatedParams;
        });
    }

    function handleToggleArchivedView() {
        handleTaskViewChange(!showArchivedTasks);
        closeDeleteMenus();
    }

    // Add or remove a group key from the collapsed groups Set.
    function handleGroupToggle(groupKey: string) {
        setCollapsedGroupKeys((previousKeys) => toggleSetValue(previousKeys, groupKey));
    }

    // Change the sort field and return the direction to ascending.
    function handleSort(field: TaskSortField) {
        setSortField(field);
        setSortDirection('asc');
    }

    // Switch between ascending and descending order.
    function handleSortDirection() {
        setSortDirection((previousDirection) => (previousDirection === 'asc' ? 'desc' : 'asc'));
    }

    // Reset all search and filter selections to their default values.
    function handleClearFilters() {
        setSearchText('');
        setSelectedStatus('all');
        setSelectedPriority('all');
        setSelectedAssigneeId('all');
        setSelectedTagId('');
        setSelectedDateField('due_date');
        setSelectedDatePreset('all');
        setDateFrom('');
        setDateTo('');

        // Clear the project and assignee in a single URL update, because several
        // setSearchParams calls in the same tick would overwrite each other.
        setSearchParams(
            (currentParams) => {
                const updatedParams = new URLSearchParams(currentParams);
                updatedParams.delete('projectId');
                updatedParams.delete('assigneeId');
                return updatedParams;
            },
            { replace: true },
        );
    }

    // Add or remove one task from the current selection.
    const handleTaskSelection = useCallback((taskId: string) => {
        setSelectedTaskIds((previousIds) => toggleSetValue(previousIds, taskId));
    }, []);

    // Select all visible tasks, or clear the selection if all are selected.
    function handleSelectAllTasks() {
        if (areAllActiveTasksSelected) {
            setSelectedTaskIds(new Set());
            return;
        }

        // Replace the current selection with the IDs of all filtered tasks.
        setSelectedTaskIds(new Set(filteredTasks.map((task) => task.id)));
    }

    function handlePageSizeChange(size: number) {
        setTasksPerPage(size);
        setCurrentPage(1);
    }

    // -----------------------------------------------------------------------
    // Task dialog handlers
    // -----------------------------------------------------------------------
    const handleEdit = useCallback((task: Task) => {
        console.log('Edit clicked:', task);
        setSelectedTask(task);
        setIsDialogOpen(true);
    }, []);

    // Clear both pieces of dialog state so the next open starts in the right mode.
    function handleClose() {
        setIsDialogOpen(false);
        setSelectedTask(null);
    }

    // -----------------------------------------------------------------------
    // Bulk actions
    // -----------------------------------------------------------------------
    // Apply the same changes to every selected task. The selection is cleared
    // only when every update succeeds.
    async function applyBulkUpdate(changes: BulkChanges) {
        if (selectedTaskIds.size === 0) return;

        // Send all selected task IDs and the requested changes to the shared task hook.
        const result = await bulkEditTasks(Array.from(selectedTaskIds), changes);

        if (result.failedCount === 0) {
            setSelectedTaskIds(new Set());
        }
    }

    function handleBulkPriorityChange(priority: TaskPriority) {
        return applyBulkUpdate({ priority });
    }

    function handleBulkStatusChange(status: TaskStatus) {
        return applyBulkUpdate({ status });
    }

    function handleBulkAssigneeChange(assigneeId: string) {
        // Convert the special 'unassigned' option into null for the task record.
        return applyBulkUpdate({ assignee_id: assigneeId === 'unassigned' ? null : assigneeId });
    }

    // Delete all currently selected tasks after the custom menu confirms.
    async function handleBulkDelete() {
        if (selectedActiveTasks.length === 0) return;
        setBulkDeleteMenuOpen(false);

        // Track successful deletions so failed tasks remain selected.
        const deletedIds = new Set<string>();

        // Reuse the existing delete function so each task keeps its Undo option.
        for (const task of selectedActiveTasks) {
            const success = await removeTask(task.id);
            if (success) deletedIds.add(task.id);
        }

        // Remove successfully deleted tasks from the selection.
        setSelectedTaskIds((previousIds) => {
            const remainingIds = new Set(previousIds);
            deletedIds.forEach((id) => remainingIds.delete(id));
            return remainingIds;
        });
    }

    // -----------------------------------------------------------------------
    // Single task actions
    // -----------------------------------------------------------------------
    // Deletion is deliberately delayed until the confirmation menu is used.
    async function handleDelete(task: Task) {
        const deleted = await removeTask(task.id);
        if (deleted) setTaskPendingDelete(null);
    }

    // Create a copy of the selected task using the shared task operation.
    const handleDuplicate = useCallback(
        async (task: Task) => {
            await duplicateTask(task);
        },
        [duplicateTask],
    );

    // Archiving keeps the record but removes it from the active task view.
    const handleArchive = useCallback(
        async (task: Task) => {
            await archiveTask(task.id);
        },
        [archiveTask],
    );

    // Restore reverses the archive state so the task appears in the active view again.
    const handleRestore = useCallback(
        async (task: Task) => {
            await restoreArchivedTask(task.id);
        },
        [restoreArchivedTask],
    );

    // Save an inline change immediately and block a second update to the same task
    // while the first request is still in flight.
    const saveInlineChange = useCallback(
        async (task: Task, changes: { priority?: TaskPriority; status?: TaskStatus }) => {
            if (savingTaskIds.has(task.id)) return;

            // Mark this task as saving so its inline controls cannot start another update.
            setSavingTaskIds((previous) => new Set(previous).add(task.id));

            try {
                // Update shared state without refetching all task data.
                await editTask(task.id, changes, { refresh: false });
            } finally {
                // Always clear the saving state, including when the update fails.
                setSavingTaskIds((previous) => {
                    const updated = new Set(previous);
                    updated.delete(task.id);
                    return updated;
                });
            }
        },
        [savingTaskIds, editTask],
    );

    const handlePriorityChange = useCallback(
        (task: Task, priority: TaskPriority) => {
            // Avoid sending an update when the selected priority has not changed.
            if (priority === task.priority) return;
            return saveInlineChange(task, { priority });
        },
        [saveInlineChange],
    );

    const handleStatusChange = useCallback(
        (task: Task, status: TaskStatus) => {
            // Avoid sending an update when the selected status has not changed.
            if (status === task.status) return;
            return saveInlineChange(task, { status });
        },
        [saveInlineChange],
    );

    // -----------------------------------------------------------------------
    // Saved view handlers
    // -----------------------------------------------------------------------
    // Build the saved view configuration from the current List page settings.
    function getCurrentViewConfiguration(
        layout: SavedLayout = selectedLayout,
    ): SavedViewConfiguration {
        return {
            // Store the current search and filter selections.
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
            // Store how the tasks should be ordered.
            sorting: {
                sortField,
                sortDirection,
            },
            // Store how the tasks should be grouped.
            grouping: {
                groupBy,
            },
            // Store which page layout should be opened.
            layout: {
                viewType: layout,
            },
        };
    }

    // Save a new view with its complete configuration.
    async function handleSaveView(name: string, configuration: SavedViewConfiguration) {
        try {
            // Create the saved view in the database using its project, name and settings.
            const newView = await createSavedView({
                project_id: getViewProjectId(configuration.filters.selectedProjectId),
                name,
                view_type: configuration.layout.viewType,
                configuration,
            });

            // Add the new record to the beginning of the displayed saved views list.
            setSavedViews((previousViews) => [newView, ...previousViews]);
            setIsSaveViewDialogOpen(false);
        } catch (saveError) {
            console.error('Failed to save view:', saveError);
        }
    }

    function handleRenameView(view: SavedView) {
        setViewToRename(view);
    }

    async function handleSaveRename(name: string) {
        if (!viewToRename) return;

        try {
            // Update the saved view name and use the returned record to refresh local state.
            const updatedView = await renameSavedView(viewToRename.id, name);

            setSavedViews((previousViews) =>
                previousViews.map((view) => (view.id === updatedView.id ? updatedView : view)),
            );

            setViewToRename(null);
        } catch (renameError) {
            console.error('Failed to rename saved view:', renameError);
        }
    }

    // Apply the saved filters, sorting, grouping and layout.
    function handleSelectSavedView(view: SavedView, shouldNavigate = true) {
        const { filters, sorting, grouping } = view.configuration;

        // Restore the saved search and filter values to the page state.
        setSearchText(filters.searchText);
        setSelectedStatus(filters.selectedStatus);
        setSelectedPriority(filters.selectedPriority);
        setSelectedAssigneeId(filters.selectedAssigneeId);
        setSelectedTagId(filters.selectedTagId);
        setSelectedDateField(filters.selectedDateField);
        setSelectedDatePreset(filters.selectedDatePreset);
        setDateFrom(filters.dateFrom);
        setDateTo(filters.dateTo);

        // Apply the project and assignee to the URL in a single update, because
        // several setSearchParams calls in the same tick would overwrite each other.
        setSearchParams(
            (currentParams) => {
                const updatedParams = new URLSearchParams(currentParams);

                if (filters.selectedProjectId === 'all') {
                    updatedParams.delete('projectId');
                } else {
                    updatedParams.set('projectId', filters.selectedProjectId);
                }

                if (filters.selectedAssigneeId === 'all') {
                    updatedParams.delete('assigneeId');
                } else {
                    updatedParams.set('assigneeId', filters.selectedAssigneeId);
                }

                return updatedParams;
            },
            { replace: true },
        );

        // Restore the saved sorting and grouping options.
        setSortField(sorting.sortField);
        setSortDirection(sorting.sortDirection);
        setGroupBy(grouping.groupBy);

        // Use the saved layout, falling back to the List page for older saved configurations.
        const savedLayout: SavedLayout = view.configuration.layout?.viewType ?? 'list';
        setSelectedLayout(savedLayout);
        setCurrentPage(1);

        // Navigate to the saved layout when requested.
        if (shouldNavigate) {
            navigate(LAYOUT_ROUTES[savedLayout]);
        }
    }

    // Open the edit dialog without changing the current task filters.
    function handleEditSavedView(view: SavedView) {
        setViewToEdit(view);
    }

    // Update an existing saved view with the new configuration.
    async function handleUpdateSavedView(configuration: SavedViewConfiguration) {
        if (!viewToEdit) return;

        try {
            const updatedView = await updateSavedViewConfiguration(viewToEdit.id, configuration);

            // Update the saved views list with the latest database record.
            setSavedViews((previousViews) =>
                previousViews.map((view) => (view.id === updatedView.id ? updatedView : view)),
            );

            // Apply the updated settings and navigate to the selected layout.
            handleSelectSavedView(updatedView);
            setViewToEdit(null);
        } catch (updateError) {
            console.error('Failed to update saved view:', updateError);
        }
    }

    // Delete a saved view from the database and remove it from the displayed list.
    async function handleDeleteSavedView(view: SavedView) {
        try {
            await deleteSavedView(view.id);

            setSavedViews((previousViews) =>
                previousViews.filter((savedView) => savedView.id !== view.id),
            );

            // Close the edit dialog if it is currently showing the deleted view.
            if (viewToEdit?.id === view.id) {
                setViewToEdit(null);
            }
        } catch (deleteError) {
            console.error('Failed to delete saved view:', deleteError);
            alert('Failed to delete saved view. Please try again.');
        }
    }

    // -----------------------------------------------------------------------
    // Render
    // -----------------------------------------------------------------------
    // Avoid rendering an incomplete list until StateProvider finishes its initial load.
    if (isLoading) {
        return <div className="list-page-loading">Loading tasks...</div>;
    }

    // The single-task delete menu only shows for a task still in the active list.
    const taskPendingDeleteRecord = taskPendingDelete
        ? activeTasks.find((task) => task.id === taskPendingDelete)
        : undefined;

    return (
        <div className="list-page">
            <header className="list-page-header">
                <div className="list-page-heading">
                    <h1>Tasks</h1>
                    <p>View and manage your tasks.</p>
                </div>

                {/* Search by task title or description. */}
                <TaskSearchBar value={searchText} onChange={setSearchText} />

                {/* Saved views menu. */}
                <div className="saved-views-container">
                    {isLoadingSavedViews ? (
                        <p>Loading saved views...</p>
                    ) : (
                        <div>
                            <SavedViewsMenu
                                savedViews={savedViews}
                                onSelectView={handleSelectSavedView}
                                onOpenSaveDialog={() => setIsSaveViewDialogOpen(true)}
                                onRenameView={handleRenameView}
                                onEditView={handleEditSavedView}
                                onDeleteView={handleDeleteSavedView}
                            />
                        </div>
                    )}
                </div>

                {/* Dialogs for creating, renaming and editing saved views. */}
                <SaveViewDialog
                    isOpen={isSaveViewDialogOpen}
                    onClose={() => setIsSaveViewDialogOpen(false)}
                    onSave={handleSaveView}
                    initialConfiguration={getCurrentViewConfiguration(selectedLayout)}
                    projects={projects}
                    users={users}
                    tags={tags}
                />
                <RenameViewDialog
                    isOpen={viewToRename !== null}
                    initialName={viewToRename?.name ?? ''}
                    onClose={() => setViewToRename(null)}
                    onRename={handleSaveRename}
                />
                <EditViewDialog
                    isOpen={viewToEdit !== null}
                    view={viewToEdit}
                    onClose={() => setViewToEdit(null)}
                    onUpdate={handleUpdateSavedView}
                    projects={projects}
                    users={users}
                    tags={tags}
                />

                {/* Sorting and the Active/Archived switch. Search sits under the title
                    and the filter dropdowns live in FilterBar below the header. */}
                <div className="task-list-controls">
                    <select
                        className="filter-select"
                        id="task-sort-field"
                        name="task-sort-field"
                        aria-label="Sort tasks by"
                        value={sortField}
                        onChange={(e) => handleSort(e.target.value as TaskSortField)}
                    >
                        <option value="title">Task Title</option>
                        <option value="project">Project</option>
                        <option value="priority">Priority</option>
                        <option value="status">Status</option>
                        <option value="assignee">Assignee</option>
                        <option value="start_date">Start Date</option>
                        <option value="due_date">Due Date</option>
                    </select>
                    <button
                        type="button"
                        onClick={handleSortDirection}
                        aria-label={`Change sorting direction. Currently ${
                            sortDirection === 'asc' ? 'ascending' : 'descending'
                        }`}
                    >
                        {sortDirection === 'asc' ? '↑ Ascending' : '↓ Descending'}
                    </button>
                    {/* This only switches the displayed subset; the source tasks
                        remain in shared state and are not fetched again. */}
                    <button type="button" onClick={handleToggleArchivedView}>
                        {showArchivedTasks ? 'Active Tasks' : 'Archived Tasks'}
                    </button>
                </div>
            </header>

            {error && (
                <p className="list-page-error" role="alert">
                    Unable to load tasks: {error}
                </p>
            )}

            {/* The filter bar stays outside the empty check so users can still clear
                filters when no tasks match. */}
            <FilterBar
                status={selectedStatus}
                onStatusChange={setSelectedStatus}
                priority={selectedPriority}
                onPriorityChange={setSelectedPriority}
                projectId={selectedProjectId}
                onProjectChange={setSelectedProjectId}
                projects={projects}
                assigneeId={selectedAssigneeId}
                onAssigneeChange={setSelectedAssigneeId}
                users={users}
                isLoadingUsers={IS_LOADING_USERS}
                tagId={selectedTagId}
                onTagChange={setSelectedTagId}
                tags={tags}
                isLoadingTags={isLoadingTags}
                tagLoadError={tagLoadError}
                datePreset={selectedDatePreset}
                onDatePresetChange={setSelectedDatePreset}
                dateFrom={dateFrom}
                onDateFromChange={setDateFrom}
                dateTo={dateTo}
                onDateToChange={setDateTo}
                groupBy={groupBy}
                onGroupByChange={setGroupBy}
                onClear={handleClearFilters}
            />

            {/* Check the filtered results, not the original task list. */}
            {filteredTasks.length === 0 ? (
                <div className="list-page-empty">
                    <p>{showArchivedTasks ? 'No archived tasks found.' : 'No tasks found.'}</p>
                </div>
            ) : (
                <div className="task-list-container">
                    {/* Show bulk actions only when at least one task is selected. */}
                    {selectedTaskIds.size > 0 && (
                        <BulkActionBar
                            selectedCount={selectedActiveTasks.length}
                            users={users}
                            isLoadingUsers={IS_LOADING_USERS}
                            userLoadError={USER_LOAD_ERROR}
                            onPriorityChange={handleBulkPriorityChange}
                            onStatusChange={handleBulkStatusChange}
                            onAssigneeChange={handleBulkAssigneeChange}
                            deleteTriggerRef={bulkDeleteTriggerRef}
                            isDeleteMenuOpen={bulkDeleteMenuOpen}
                            onDeleteClick={handleBulkDeleteClick}
                        />
                    )}

                    {/* Allow users to select all active tasks currently visible in this list. */}
                    {!showArchivedTasks && (
                        <div>
                            <input
                                type="checkbox"
                                id="select-all-active-tasks"
                                name="select-all-active-tasks"
                                checked={areAllActiveTasksSelected}
                                onChange={handleSelectAllTasks}
                                aria-label="Select all active tasks"
                            />{' '}
                            <span>Select all active tasks</span>
                        </div>
                    )}

                    {/* Each group gets its own heading and table. */}
                    {groupedTasks.map((group) => (
                        <section key={group.key} className="task-section-group">
                            <div className="task-section-content">
                                <GroupHeader
                                    label={group.label}
                                    taskCount={group.tasks.length}
                                    isCollapsed={collapsedGroupKeys.has(group.key)}
                                    onToggle={() => handleGroupToggle(group.key)}
                                />
                                {/* Hide the group's task table while that group is collapsed. */}
                                {!collapsedGroupKeys.has(group.key) && (
                                    <TaskTable
                                        tasks={group.tasks}
                                        currentUserId={user?.id ?? null}
                                        isArchivedView={showArchivedTasks}
                                        showProjectColumn={!projectId}
                                        selectedTaskIds={selectedTaskIds}
                                        onToggleSelect={handleTaskSelection}
                                        projectNames={projectNames}
                                        userNames={userNames}
                                        taskTagsByTaskId={taskTagsByTaskId}
                                        blockedTaskIds={blockedTaskIds}
                                        isLoadingUsers={IS_LOADING_USERS}
                                        userLoadError={USER_LOAD_ERROR}
                                        areTagsLoading={
                                            isLoadingTags || isLoadingTaskTagAssignments
                                        }
                                        areTagsUnavailable={Boolean(
                                            tagLoadError || taskTagAssignmentsError,
                                        )}
                                        savingTaskIds={savingTaskIds}
                                        pendingDeleteTaskId={taskPendingDelete}
                                        onPriorityChange={handlePriorityChange}
                                        onStatusChange={handleStatusChange}
                                        onEdit={handleEdit}
                                        onDuplicate={handleDuplicate}
                                        onArchive={handleArchive}
                                        onRestore={handleRestore}
                                        onDeleteClick={handleDeleteClick}
                                    />
                                )}
                            </div>
                        </section>
                    ))}

                    {/* Navigate between pages of the filtered task results. */}
                    <Pagination
                        currentPage={currentPage}
                        totalPages={totalPages}
                        totalTasks={filteredTasks.length}
                        tasksPerPage={tasksPerPage}
                        onPageChange={setCurrentPage}
                        onPageSizeChange={handlePageSizeChange}
                    />
                </div>
            )}

            {/* Render the dialog only when the user wants to create or edit a task. */}
            {isDialogOpen && (
                <TaskDialog
                    task={selectedTask}
                    initialProjectId={projectId}
                    onClose={handleClose}
                />
            )}

            {/* Single task delete confirmation. */}
            {taskPendingDeleteRecord && deleteMenuPosition && (
                <DeleteConfirmMenu
                    id={`delete-menu-${taskPendingDeleteRecord.id}`}
                    label={`Delete options for ${taskPendingDeleteRecord.title}`}
                    position={deleteMenuPosition}
                    menuRef={deleteMenuRef}
                    dependents={pendingDeleteDependents}
                    dependentsTitle="This task is required by:"
                    dependentsNote={SINGLE_DELETE_NOTE}
                    confirmLabel="Confirm Delete"
                    onConfirm={() => void handleDelete(taskPendingDeleteRecord)}
                    onCancel={() => setTaskPendingDelete(null)}
                />
            )}

            {/* Bulk delete confirmation. */}
            {bulkDeleteMenuOpen && deleteMenuPosition && selectedActiveTasks.length > 0 && (
                <DeleteConfirmMenu
                    id="bulk-delete-menu"
                    label="Delete selected tasks"
                    position={deleteMenuPosition}
                    menuRef={deleteMenuRef}
                    dependents={bulkDeleteDependents}
                    dependentsTitle="Other tasks depend on the selected tasks:"
                    dependentsNote={BULK_DELETE_NOTE}
                    confirmLabel={`Delete ${selectedActiveTasks.length} ${
                        selectedActiveTasks.length === 1 ? 'task' : 'tasks'
                    }`}
                    onConfirm={() => void handleBulkDelete()}
                    onCancel={() => setBulkDeleteMenuOpen(false)}
                />
            )}
        </div>
    );
}
