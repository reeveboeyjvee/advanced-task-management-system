import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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

// List the layouts that a saved view can open and the route used for each one.
type SavedLayout = 'list' | 'board' | 'calendar' | 'timeline';

// Store the IDs that connect a task to one of its assigned tags.
type TaskTagAssignment = { task_id: string; tag_id: string };

// Reuse the change type accepted by bulkEditTasks so bulk updates stay
// consistent with the task update function without defining the type twice.
type BulkChanges = Parameters<ReturnType<typeof useTasks>['bulkEditTasks']>[1];

// Map each saved layout to the page that displays it.
const LAYOUT_ROUTES: Record<SavedLayout, string> = {
    list: '/tasks',
    board: '/board',
    calendar: '/calendar',
    timeline: '/timeline',
};

// Show 25 tasks per page unless the user chooses a different page size.
const DEFAULT_TASKS_PER_PAGE = 25;

// User data and its loading state are managed by StateProvider, so this page
// does not need to start a separate user-loading request.
const IS_LOADING_USERS = false;
const USER_LOAD_ERROR: string | null = null;

// Show singular or plural wording for the dependency warning in a single-task delete menu.
function getSingleDeleteWording(dependentCount: number) {
    return dependentCount === 1
        ? {
              title: 'This task is required by:',
              note: 'Deleting this task may affect the task listed above. Its dependency record will be preserved.',
          }
        : {
              title: 'These tasks are required by:',
              note: 'Deleting these tasks may affect the tasks listed above. Their dependency records will be preserved.',
          };
}

// Show singular or plural wording for the dependency warning when deleting several tasks.
function getBulkDeleteWording(dependentCount: number) {
    return dependentCount === 1
        ? {
              title: 'Another task depends on the selected tasks:',
              note: 'Deleting the selected tasks may affect the task listed above. Its dependency record will be preserved.',
          }
        : {
              title: 'Other tasks depend on the selected tasks:',
              note: 'Deleting the selected tasks may affect the tasks listed above. Their dependency records will be preserved.',
          };
}

// Return a copied Set with the value toggled, leaving the original Set unchanged.
function toggleSetValue<T>(set: Set<T>, value: T): Set<T> {
    // Copy the Set first because React state should be updated with a new object.
    const updated = new Set(set);

    if (updated.has(value)) {
        updated.delete(value);
    } else {
        updated.add(value);
    }

    return updated;
}

// Return a project ID only when the filter represents one specific project.
function getViewProjectId(selectedProjectId: string): string | null {
    // 'all' and 'no-project' are filter options, not actual project record IDs.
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

    // Read the current URL parameters so project and list filters can be
    // represented in a bookmark or shared link.
    const [searchParams, setSearchParams] = useSearchParams();
    const [showArchivedTasks, setShowArchivedTasks] = useState(false);

    // Use the URL as the source of truth for the project filter.
    // 'all' shows every project, 'no-project' shows tasks without a project,
    // and any other value is treated as a specific project ID.
    const selectedProjectId = searchParams.get('projectId') ?? 'all';

    // Keep a project ID only when one specific project is selected. The value
    // is also used by the task table and the create-task dialog.
    const projectId = getViewProjectId(selectedProjectId);

    // Remember a project change made by code (saved view / clear filters) so the
    // URL-sync effect below cannot overwrite it with an older URL value.
    const pendingProjectId = useRef<string | null>(null);

    // Clear the remembered project once the URL has caught up with it.
    useEffect(() => {
        if (pendingProjectId.current === selectedProjectId) {
            pendingProjectId.current = null;
        }
    }, [selectedProjectId]);

    // Change only the project parameter so the other filters in the URL are kept.
    function setSelectedProjectId(value: string) {
        if (value !== selectedProjectId) pendingProjectId.current = value;
        setSearchParams(
            (currentParams) => {
                // Start with the existing parameters instead of replacing the whole query string.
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

    // Read the shared data that StateProvider has already loaded for the application.
    const { tasks, taskTagsRefreshVersion } = useTaskState();
    const { projects, sections } = useProjectState();
    const { dependencies } = useDependencyState();
    const { users } = usePeopleState();
    const { isLoading, error } = useAppStatus();

    // Use the task operations that handle database updates and keep the shared task state current.
    const { editTask, bulkEditTasks, removeTask, duplicateTask, archiveTask, restoreArchivedTask } =
        useTasks();

    // -----------------------------------------------------------------------
    // State
    // -----------------------------------------------------------------------
    // ----- Task dialog -----
    // Use the same dialog for creating and editing. A null task opens it in create mode.
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);

    // ----- Selection and saving -----
    // Track selected tasks and tasks with an update in progress by their IDs.
    // Sets make it quick to check whether a particular task is included.
    const [savingTaskIds, setSavingTaskIds] = useState<Set<string>>(() => new Set());
    const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(() => new Set());
    const [collapsedGroupKeys, setCollapsedGroupKeys] = useState<Set<string>>(() => new Set());

    // ----- Delete menus -----
    // Keep track of the open delete menu and its screen position. The refs point
    // to the menu and its trigger buttons so the menu can be positioned and
    // clicks outside it can be detected.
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
    // Identify the latest tag-assignment request so an older response cannot
    // replace data returned by a more recent request.
    const taskTagAssignmentRequestId = useRef(0);

    // ----- Filters -----
    const [searchText, setSearchText] = useState(() => searchParams.get('search') ?? '');
    const [selectedTagId, setSelectedTagId] = useState(() => searchParams.get('tagId') ?? '');
    const [selectedStatus, setSelectedStatus] = useState(() => searchParams.get('status') ?? 'all');
    const [selectedPriority, setSelectedPriority] = useState(
        () => searchParams.get('priority') ?? 'all',
    );
    const [selectedAssigneeId, setSelectedAssigneeId] = useState(
        () => searchParams.get('assigneeId') ?? 'all',
    );
    const [selectedDateField, setSelectedDateField] = useState<TaskDateField>(
        () => (searchParams.get('dateField') as TaskDateField) ?? 'due_date',
    );
    const [selectedDatePreset, setSelectedDatePreset] = useState<TaskDatePreset>(
        () => (searchParams.get('datePreset') as TaskDatePreset) ?? 'all',
    );
    const [dateFrom, setDateFrom] = useState(() => searchParams.get('dateFrom') ?? '');
    const [dateTo, setDateTo] = useState(() => searchParams.get('dateTo') ?? '');

    // ----- Grouping, sorting and pagination -----
    const [groupBy, setGroupBy] = useState<TaskGroupBy>(
        () => (searchParams.get('groupBy') as TaskGroupBy) ?? 'section',
    );
    const [sortField, setSortField] = useState<TaskSortField>(
        () => (searchParams.get('sortField') as TaskSortField) ?? 'title',
    );
    const [sortDirection, setSortDirection] = useState<SortDirection>(
        () => (searchParams.get('sortDirection') as SortDirection) ?? 'asc',
    );
    const [currentPage, setCurrentPage] = useState(() => {
        const page = Number(searchParams.get('page'));
        return Number.isInteger(page) && page > 0 ? page : 1;
    });
    const [tasksPerPage, setTasksPerPage] = useState(() => {
        const pageSize = Number(searchParams.get('pageSize'));
        return Number.isInteger(pageSize) && pageSize > 0 ? pageSize : DEFAULT_TASKS_PER_PAGE;
    });
    // Keep the previous list settings so the effect below can detect when
    // a filter, sorting option or grouping option has changed.
    const previousListSettings = useRef({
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
    });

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
    // Build lookup Maps using record IDs as keys. This lets the list find
    // project, section and user details without searching each array for every task.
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

    // Make tags available by ID so each task-tag assignment can find its tag record.
    const tagsById = useMemo(() => new Map(tags.map((tag) => [tag.id, tag])), [tags]);

    // Organise the tag assignments by task ID so each task row can access
    // its assigned tags without filtering the full assignment list again.
    const taskTagsByTaskId = useMemo(() => {
        const tagsByTask = new Map<string, Tag[]>();

        taskTagAssignments.forEach((assignment) => {
            // Look up the full tag details using the tag ID from the assignment.
            const tag = tagsById.get(assignment.tag_id);
            if (!tag) return;

            // Add the tag to this task's list, creating the list if this is its first tag.
            const taskTags = tagsByTask.get(assignment.task_id) ?? [];
            taskTags.push(tag);
            tagsByTask.set(assignment.task_id, taskTags);
        });

        return tagsByTask;
    }, [taskTagAssignments, tagsById]);

    // Find tasks that are blocked because a required task is missing or not complete.
    const blockedTaskIds = useMemo(() => {
        // Use a Map to find each required task by ID when checking its status.
        const tasksById = new Map(tasks.map((task) => [task.id, task]));

        return new Set(
            dependencies
                .filter((dependency) => {
                    const requiredTask = tasksById.get(dependency.depends_on_task_id);

                    // Treat the dependency as unresolved when the required task
                    // cannot be found or its status is not 'Done'.
                    return !requiredTask || requiredTask.status !== 'Done';
                })
                .map((dependency) => dependency.task_id),
        );
    }, [dependencies, tasks]);

    // -----------------------------------------------------------------------
    // Derived task lists
    // -----------------------------------------------------------------------
    // Keep top-level tasks only; subtasks are handled through their parent task.
    // The selected project and other filters are applied below by filterTasks.
    const activeTasks = useMemo(
        () => tasks.filter((task) => task.parent_task_id === null && task.archived_at === null),
        [tasks],
    );

    // Keep archived tasks separate from active tasks so switching views only
    // changes which tasks are displayed, not the shared task records.
    const archivedTasks = useMemo(
        () => tasks.filter((task) => task.parent_task_id === null && task.archived_at !== null),
        [tasks],
    );

    // Apply the current search and filter settings to either the active or archived tasks.
    const filteredTasks = useMemo(() => {
        // Choose which task collection to filter based on the selected view.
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

    // Sort the filtered results so the selected order applies to the current view.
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

    // Calculate how many pages are needed. Keep the value at one when there are no results.
    const totalPages = Math.max(1, Math.ceil(sortedTasks.length / tasksPerPage));

    // Get only the tasks that should appear on the current page.
    const paginatedTasks = useMemo(() => {
        // Convert the current page and page size into the slice of tasks to display.
        const startIndex = (currentPage - 1) * tasksPerPage;
        return sortedTasks.slice(startIndex, startIndex + tasksPerPage);
    }, [sortedTasks, currentPage, tasksPerPage]);

    // Group the current page's results by the option selected in the list controls.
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

    // Keep only selected tasks that still match the current filters.
    // This prevents hidden or filtered-out tasks from being included in bulk actions.
    const selectedActiveTasks = useMemo(
        () => filteredTasks.filter((task) => selectedTaskIds.has(task.id)),
        [filteredTasks, selectedTaskIds],
    );

    // Check that at least one task is visible and that every filtered task is selected.
    // This value controls the Select All checkbox.
    const areAllFilteredTasksSelected =
        filteredTasks.length > 0 && selectedActiveTasks.length === filteredTasks.length;

    // Find tasks that rely on the task the user is about to delete.
    // These tasks are shown in the confirmation menu as a warning.
    const pendingDeleteDependents = useMemo(() => {
        if (!taskPendingDelete) return [];

        // Find dependency records where the task being deleted is the required task.
        const dependentTaskIds = new Set(
            dependencies
                .filter((dependency) => dependency.depends_on_task_id === taskPendingDelete)
                .map((dependency) => dependency.task_id),
        );

        return tasks.filter((task) => dependentTaskIds.has(task.id));
    }, [taskPendingDelete, dependencies, tasks]);

    // Find other tasks that rely on the selected tasks and are not part of
    // the selection, so the bulk-delete warning can show what may be affected.
    const bulkDeleteDependents = useMemo(() => {
        // Use selected task IDs to exclude dependent tasks that are already selected.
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
    // Create a consistent key from the task IDs. The tag-assignment effect uses
    // it to detect when the set of tasks has changed.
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
    // Reload tag assignments when the task IDs change or the shared refresh version updates.
    useEffect(() => {
        if (!taskIdsKey) return;

        // Track whether this effect is still active and give this request an ID.
        // Only the latest active request is allowed to update the page state.
        let isActive = true;
        const currentRequestId = ++taskTagAssignmentRequestId.current;
        const isCurrentRequest = () =>
            isActive && currentRequestId === taskTagAssignmentRequestId.current;

        async function loadAssignments() {
            try {
                // Request the tag assignments for the tasks currently in the shared state.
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
                // Update the loading state only if this is still the latest active request.
                if (isCurrentRequest()) {
                    setIsLoadingTaskTagAssignments(false);
                }
            }
        }

        loadAssignments();

        return () => {
            // Ignore this request if the task IDs change or the page is closed before it finishes.
            isActive = false;
        };
    }, [taskIdsKey, taskTagsRefreshVersion]);

    // Load the available tag records separately so the task list can render
    // without waiting for the tag request to finish.
    useEffect(() => {
        // Use this flag to ignore the response if the page unmounts before loading finishes.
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

    // Fetch the saved views once when the List page is opened.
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

    // Compare the current settings with the previous ones and return to page one
    // when the user changes a filter, sorting option, grouping option or task view.
    useEffect(() => {
        const currentSettings = {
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
        };

        const previousSettings = previousListSettings.current;

        const settingsChanged = Object.keys(currentSettings).some(
            (key) =>
                currentSettings[key as keyof typeof currentSettings] !==
                previousSettings[key as keyof typeof previousSettings],
        );

        previousListSettings.current = currentSettings;

        if (settingsChanged) {
            setCurrentPage(1);
        }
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
    ]);

    // Keep the current page within the available page range.
    useEffect(() => {
        if (currentPage > totalPages) {
            // If the current page no longer exists after filtering, move to the last valid page.
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setCurrentPage(totalPages);
        }
    }, [currentPage, totalPages]);

    // Clear the selection when the project filter or active/archived view changes.
    // This avoids carrying selected task IDs into a different list.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setSelectedTaskIds(new Set());
    }, [projectId, showArchivedTasks]);

    // Keep the current filters and display settings in the URL so the list can
    // be bookmarked or reopened with the same configuration.
    useEffect(() => {
        setSearchParams(
            (currentParams) => {
                const updatedParams = new URLSearchParams(currentParams);

                // Omit default values from the URL to keep the query string shorter.
                function updateParam(key: string, value: string, defaultValue: string) {
                    if (value === defaultValue) {
                        updatedParams.delete(key);
                    } else {
                        updatedParams.set(key, value);
                    }
                }

                updateParam('search', searchText, '');
                updateParam('tagId', selectedTagId, '');
                updateParam('status', selectedStatus, 'all');
                updateParam('priority', selectedPriority, 'all');
                updateParam('assigneeId', selectedAssigneeId, 'all');
                updateParam('dateField', selectedDateField, 'due_date');
                updateParam('datePreset', selectedDatePreset, 'all');
                updateParam('dateFrom', dateFrom, '');
                updateParam('dateTo', dateTo, '');
                updateParam('groupBy', groupBy, 'section');
                updateParam('sortField', sortField, 'title');
                updateParam('sortDirection', sortDirection, 'asc');
                updateParam('page', String(currentPage), '1');
                updateParam('pageSize', String(tasksPerPage), String(DEFAULT_TASKS_PER_PAGE));
                updateParam('taskView', showArchivedTasks ? 'archived' : 'active', 'active');

                // Apply a project change made by code so it is never overwritten.
                if (pendingProjectId.current !== null) {
                    if (pendingProjectId.current === 'all') {
                        updatedParams.delete('projectId');
                    } else {
                        updatedParams.set('projectId', pendingProjectId.current);
                    }
                    pendingProjectId.current = null;
                }

                return updatedParams;
            },
            { replace: true },
        );
    }, [
        searchText,
        selectedTagId,
        selectedStatus,
        selectedPriority,
        selectedAssigneeId,
        selectedDateField,
        selectedDatePreset,
        dateFrom,
        dateTo,
        groupBy,
        sortField,
        sortDirection,
        setSearchParams,
        currentPage,
        tasksPerPage,
        showArchivedTasks,
    ]);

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

        // Read the trigger's position in the browser window. The menu uses fixed
        // positioning, so these viewport coordinates can be used directly.
        const triggerRect = trigger.getBoundingClientRect();
        const menuWidth = deleteMenuRef.current?.offsetWidth ?? 180;
        const menuHeight = deleteMenuRef.current?.offsetHeight ?? 88;
        const gap = 8;
        const edgePadding = 8;

        // Keep the menu within the left and right edges of the visible window.
        const left = Math.max(
            edgePadding,
            Math.min(triggerRect.right - menuWidth, window.innerWidth - menuWidth - edgePadding),
        );

        // Open below the trigger when there is enough space; otherwise place it above.
        const belowTop = triggerRect.bottom + gap;
        const top =
            belowTop + menuHeight <= window.innerHeight - edgePadding
                ? belowTop
                : Math.max(edgePadding, triggerRect.top - menuHeight - gap);

        setDeleteMenuPosition({ top, left });
    }

    // While a delete menu is open, keep it aligned with its trigger and allow
    // the user to dismiss it by clicking outside or pressing Escape.
    useEffect(() => {
        if (!taskPendingDelete && !bulkDeleteMenuOpen) return;

        function handleOutsideClick(e: MouseEvent) {
            const target = e.target;

            // Do not close the menu when the click is inside it or on either delete trigger.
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

        // Set the initial position and recalculate it when scrolling or resizing
        // moves the trigger button.
        updateDeleteMenuPosition();
        window.addEventListener('resize', updateDeleteMenuPosition);
        window.addEventListener('scroll', updateDeleteMenuPosition, true);
        document.addEventListener('mousedown', handleOutsideClick);
        document.addEventListener('keydown', handleEscape);

        return () => {
            // Remove the event listeners when the menu closes or this effect is cleaned up.
            window.removeEventListener('resize', updateDeleteMenuPosition);
            window.removeEventListener('scroll', updateDeleteMenuPosition, true);
            document.removeEventListener('mousedown', handleOutsideClick);
            document.removeEventListener('keydown', handleEscape);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [taskPendingDelete, bulkDeleteMenuOpen]);

    // After the menu is rendered, measure it again using its actual dimensions.
    // useLayoutEffect runs before the browser paints the updated layout.
    const isDeleteMenuVisible = deleteMenuPosition !== null;
    useLayoutEffect(() => {
        if (isDeleteMenuVisible) updateDeleteMenuPosition();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isDeleteMenuVisible, pendingDeleteDependents.length, bulkDeleteDependents.length]);

    // Toggle the delete confirmation menu for the task whose row button was clicked.
    const handleDeleteClick = useCallback(
        (task: Task, trigger: HTMLButtonElement) => {
            if (taskPendingDelete === task.id) {
                setTaskPendingDelete(null);
                return;
            }

            // Save the clicked button so the confirmation menu can be positioned next to it.
            deleteTriggerRef.current = trigger;
            setBulkDeleteMenuOpen(false);
            setDeleteMenuPosition(null);
            setTaskPendingDelete(task.id);
        },
        [taskPendingDelete],
    );

    // Toggle the delete confirmation menu for the currently selected tasks.
    function handleBulkDeleteClick() {
        if (bulkDeleteMenuOpen) {
            setBulkDeleteMenuOpen(false);
            return;
        }

        // Close the single-task menu first so only one delete menu is open at a time.
        setTaskPendingDelete(null);
        deleteTriggerRef.current = null;
        setDeleteMenuPosition(null);
        setBulkDeleteMenuOpen(true);
    }

    // -----------------------------------------------------------------------
    // View, filter, sort and selection handlers
    // -----------------------------------------------------------------------
    // Update which task collection is displayed. A separate effect keeps this choice in the URL.
    function handleTaskViewChange(showArchived: boolean) {
        setShowArchivedTasks(showArchived);
    }

    function handleToggleArchivedView() {
        handleTaskViewChange(!showArchivedTasks);
        closeDeleteMenus();
    }

    // Toggle one group's collapsed state without changing the other groups.
    function handleGroupToggle(groupKey: string) {
        setCollapsedGroupKeys((previousKeys) => toggleSetValue(previousKeys, groupKey));
    }

    // Apply the selected sort field and start with ascending order for consistency.
    function handleSort(field: TaskSortField) {
        setSortField(field);
        setSortDirection('asc');
    }

    // Reverse the current sorting direction without changing the selected sort field.
    function handleSortDirection() {
        setSortDirection((previousDirection) => (previousDirection === 'asc' ? 'desc' : 'asc'));
    }

    // Clear the current search and filters so the list returns to its default results.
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

        // The project lives in the URL; the URL-sync effect already clears assigneeId.
        setSelectedProjectId('all');
    }

    // Toggle one task in the selection while keeping the other selected tasks unchanged.
    const handleTaskSelection = useCallback((taskId: string) => {
        setSelectedTaskIds((previousIds) => toggleSetValue(previousIds, taskId));
    }, []);

    // Select every task matching the current filters, or clear the selection
    // when all matching tasks are already selected.
    function handleSelectAllTasks() {
        if (areAllFilteredTasksSelected) {
            setSelectedTaskIds(new Set());
            return;
        }

        // Replace the selection with the IDs of all tasks currently matching the filters.
        setSelectedTaskIds(new Set(filteredTasks.map((task) => task.id)));
    }

    function handlePageSizeChange(size: number) {
        setTasksPerPage(size);
        setCurrentPage(1);
    }

    // -----------------------------------------------------------------------
    // Task dialog handlers
    // -----------------------------------------------------------------------
    // Open the shared task dialog with the selected task loaded for editing.
    const handleEdit = useCallback((task: Task) => {
        console.log('Edit clicked:', task);
        setSelectedTask(task);
        setIsDialogOpen(true);
    }, []);

    // Close the dialog and clear the selected task so the next opening starts in create mode.
    function handleClose() {
        setIsDialogOpen(false);
        setSelectedTask(null);
    }

    // -----------------------------------------------------------------------
    // Bulk actions
    // -----------------------------------------------------------------------
    // Apply the requested changes to all selected active tasks. Keep the selection
    // if any update fails so the user can review or retry the remaining tasks.
    async function applyBulkUpdate(changes: BulkChanges) {
        if (showArchivedTasks || selectedActiveTasks.length === 0) return;

        // Pass the selected task IDs and changes to the shared bulk-update operation.
        const result = await bulkEditTasks(
            selectedActiveTasks.map((task) => task.id),
            changes,
        );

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
        // Store null in the database when the user chooses the 'unassigned' option.
        return applyBulkUpdate({ assignee_id: assigneeId === 'unassigned' ? null : assigneeId });
    }

    // Delete the selected tasks only after the user confirms in the delete menu.
    async function handleBulkDelete() {
        if (showArchivedTasks || selectedActiveTasks.length === 0) return;
        setBulkDeleteMenuOpen(false);

        // Record successful deletions so tasks that fail to delete can stay selected.
        const deletedIds = new Set<string>();

        // Use the existing delete operation so each task keeps the same delete and Undo behaviour.
        for (const task of selectedActiveTasks) {
            const success = await removeTask(task.id);
            if (success) deletedIds.add(task.id);
        }

        // Remove only successfully deleted task IDs; leave any failed tasks selected.
        setSelectedTaskIds((previousIds) => {
            const remainingIds = new Set(previousIds);
            deletedIds.forEach((id) => remainingIds.delete(id));
            return remainingIds;
        });
    }

    // Archive each selected task from the active view, then clear the selection.
    async function handleBulkArchive() {
        if (showArchivedTasks || selectedActiveTasks.length === 0) return;

        for (const task of selectedActiveTasks) {
            await archiveTask(task.id);
        }

        setSelectedTaskIds(new Set());
    }

    // Restore each selected task from the archived view, then clear the selection.
    async function handleBulkRestore() {
        if (!showArchivedTasks || selectedActiveTasks.length === 0) return;

        for (const task of selectedActiveTasks) {
            await restoreArchivedTask(task.id);
        }

        setSelectedTaskIds(new Set());
    }

    // -----------------------------------------------------------------------
    // Single task actions
    // -----------------------------------------------------------------------
    // Run the delete operation only after the user confirms the action in the menu.
    async function handleDelete(task: Task) {
        const deleted = await removeTask(task.id);
        if (deleted) setTaskPendingDelete(null);
    }

    // Pass the selected task to the shared duplicate operation.
    const handleDuplicate = useCallback(
        async (task: Task) => {
            await duplicateTask(task);
        },
        [duplicateTask],
    );

    // Archive the task without permanently deleting its record, so it can be restored later.
    const handleArchive = useCallback(
        async (task: Task) => {
            await archiveTask(task.id);
        },
        [archiveTask],
    );

    // Remove the task's archived state so it can appear in the active task view again.
    const handleRestore = useCallback(
        async (task: Task) => {
            await restoreArchivedTask(task.id);
        },
        [restoreArchivedTask],
    );

    // Save a priority or status change made directly in the task row. Prevent another
    // update to the same task from starting before the current request finishes.
    const saveInlineChange = useCallback(
        async (task: Task, changes: { priority?: TaskPriority; status?: TaskStatus }) => {
            if (savingTaskIds.has(task.id)) return;

            // Mark the task as busy while its database update is running.
            setSavingTaskIds((previous) => new Set(previous).add(task.id));

            try {
                // Update the shared task state without requesting the full task list again.
                await editTask(task.id, changes, { refresh: false });
            } finally {
                // Clear the busy state whether the update succeeds or throws an error.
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
            // Skip the database update when the task already has this priority.
            if (priority === task.priority) return;
            return saveInlineChange(task, { priority });
        },
        [saveInlineChange],
    );

    const handleStatusChange = useCallback(
        (task: Task, status: TaskStatus) => {
            // Skip the database update when the task already has this status.
            if (status === task.status) return;
            return saveInlineChange(task, { status });
        },
        [saveInlineChange],
    );

    // -----------------------------------------------------------------------
    // Saved view handlers
    // -----------------------------------------------------------------------
    // Collect the current filters, sorting, grouping and layout into the
    // configuration object that is stored with a saved view.
    function getCurrentViewConfiguration(
        layout: SavedLayout = selectedLayout,
    ): SavedViewConfiguration {
        return {
            // Save the search text and filter selections so they can be restored later.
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
            // Save the selected sort field and direction.
            sorting: {
                sortField,
                sortDirection,
            },
            // Save the selected grouping option.
            grouping: {
                groupBy,
            },
            // Save which task layout should open when this view is selected.
            layout: {
                viewType: layout,
            },
        };
    }

    // Create a saved view using the name and configuration provided by the dialog.
    async function handleSaveView(name: string, configuration: SavedViewConfiguration) {
        try {
            // Store the saved view in the database with its project, name and configuration.
            const newView = await createSavedView({
                project_id: getViewProjectId(configuration.filters.selectedProjectId),
                name,
                view_type: configuration.layout.viewType,
                configuration,
            });

            // Add the returned record to local state so the menu updates immediately.
            setSavedViews((previousViews) => [newView, ...previousViews]);
            setIsSaveViewDialogOpen(false);
        } catch (saveError) {
            console.error('Failed to save view:', saveError);
        }
    }

    // Open the rename dialog for the selected saved view.
    function handleRenameView(view: SavedView) {
        setViewToRename(view);
    }

    // Save the new name and update the matching saved view in local state.
    async function handleSaveRename(name: string) {
        if (!viewToRename) return;

        try {
            // Save the new name and use the returned record to update the menu.
            const updatedView = await renameSavedView(viewToRename.id, name);

            setSavedViews((previousViews) =>
                previousViews.map((view) => (view.id === updatedView.id ? updatedView : view)),
            );

            setViewToRename(null);
        } catch (renameError) {
            console.error('Failed to rename saved view:', renameError);
        }
    }

    // Restore a saved view's settings and optionally navigate to its selected layout.
    function handleSelectSavedView(view: SavedView, shouldNavigate = true) {
        const { filters, sorting, grouping } = view.configuration;

        // Copy the saved search and filter values into the page state.
        setSearchText(filters.searchText);
        setSelectedStatus(filters.selectedStatus);
        setSelectedPriority(filters.selectedPriority);
        setSelectedAssigneeId(filters.selectedAssigneeId);
        setSelectedTagId(filters.selectedTagId);
        setSelectedDateField(filters.selectedDateField);
        setSelectedDatePreset(filters.selectedDatePreset);
        setDateFrom(filters.dateFrom);
        setDateTo(filters.dateTo);

        // Apply the saved project through the same handler as the dropdown.
        // The URL-sync effect already writes assigneeId from state.
        setSelectedProjectId(filters.selectedProjectId);

        // Apply the saved sorting and grouping choices to the list.
        setSortField(sorting.sortField);
        setSortDirection(sorting.sortDirection);
        setGroupBy(grouping.groupBy);

        // Use the saved layout, or open the List page if an older configuration
        // does not contain a layout value.
        const savedLayout: SavedLayout = view.configuration.layout?.viewType ?? 'list';
        setSelectedLayout(savedLayout);
        setCurrentPage(1);

        // Navigate only when this handler was called with navigation enabled.
        if (shouldNavigate) {
            // Carry the saved project to the next page so navigating does not erase it.
            navigate({
                pathname: LAYOUT_ROUTES[savedLayout],
                search:
                    filters.selectedProjectId === 'all'
                        ? ''
                        : `?projectId=${encodeURIComponent(filters.selectedProjectId)}`,
            });
        }
    }

    // Open the edit dialog for this saved view without applying its settings yet.
    function handleEditSavedView(view: SavedView) {
        setViewToEdit(view);
    }

    // Save the edited configuration and refresh the corresponding saved view in local state.
    async function handleUpdateSavedView(configuration: SavedViewConfiguration) {
        if (!viewToEdit) return;

        try {
            const updatedView = await updateSavedViewConfiguration(viewToEdit.id, configuration);

            // Replace the old local record with the updated record returned by the database.
            setSavedViews((previousViews) =>
                previousViews.map((view) => (view.id === updatedView.id ? updatedView : view)),
            );

            // Apply the updated configuration and open its selected layout.
            handleSelectSavedView(updatedView);
            setViewToEdit(null);
        } catch (updateError) {
            console.error('Failed to update saved view:', updateError);
        }
    }

    // Delete the saved view from the database and remove it from the menu.
    async function handleDeleteSavedView(view: SavedView) {
        try {
            await deleteSavedView(view.id);

            setSavedViews((previousViews) =>
                previousViews.filter((savedView) => savedView.id !== view.id),
            );

            // Close the edit dialog if it is still displaying the view that was deleted.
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
    // Wait for StateProvider to finish loading before rendering the task list.
    if (isLoading) {
        return <div className="list-page-loading">Loading tasks...</div>;
    }

    // Find the task being deleted in the active list. If it is no longer active,
    // do not render its single-task confirmation menu.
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

                {/* Let users find tasks by entering words from a task title or description. */}
                <TaskSearchBar value={searchText} onChange={setSearchText} />

                {/* Provide access to saved task filters, sorting, grouping and layouts. */}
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

                {/* Keep the saved-view dialogs on this page and open each one when requested. */}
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

                {/* Keep sorting and the Active/Archived switch in the header. Search is
                    displayed below the title, while the remaining filters are in FilterBar. */}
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
                    {/* Switch between active and archived tasks without changing or
                        reloading the task records stored in shared state. */}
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

            {/* Keep the filters visible even when there are no matching tasks, so users
                can change or clear the filters to get results again. */}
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

            {/* Decide whether to show the empty state using the filtered results. */}
            {filteredTasks.length === 0 ? (
                <div className="list-page-empty">
                    <p>{showArchivedTasks ? 'No archived tasks found.' : 'No tasks found.'}</p>
                </div>
            ) : (
                <div className="task-list-container">
                    {/* Display bulk actions only when there are selected tasks to act on. */}
                    {selectedActiveTasks.length > 0 && (
                        <BulkActionBar
                            selectedCount={selectedActiveTasks.length}
                            users={users}
                            isLoadingUsers={IS_LOADING_USERS}
                            userLoadError={USER_LOAD_ERROR}
                            isArchivedView={showArchivedTasks}
                            onPriorityChange={handleBulkPriorityChange}
                            onStatusChange={handleBulkStatusChange}
                            onAssigneeChange={handleBulkAssigneeChange}
                            onArchiveSelected={handleBulkArchive}
                            onRestoreSelected={handleBulkRestore}
                            deleteTriggerRef={bulkDeleteTriggerRef}
                            isDeleteMenuOpen={bulkDeleteMenuOpen}
                            onDeleteClick={handleBulkDeleteClick}
                        />
                    )}
                    <div className="task-selection-controls">
                        <div className="task-select-all">
                            <input
                                type="checkbox"
                                id={
                                    showArchivedTasks
                                        ? 'select-all-archived-tasks'
                                        : 'select-all-active-tasks'
                                }
                                name={
                                    showArchivedTasks
                                        ? 'select-all-archived-tasks'
                                        : 'select-all-active-tasks'
                                }
                                checked={areAllFilteredTasksSelected}
                                onChange={handleSelectAllTasks}
                                aria-label={
                                    showArchivedTasks
                                        ? 'Select all filtered archived tasks'
                                        : 'Select all filtered active tasks'
                                }
                            />
                            <label
                                htmlFor={
                                    showArchivedTasks
                                        ? 'select-all-archived-tasks'
                                        : 'select-all-active-tasks'
                                }
                            >
                                {showArchivedTasks
                                    ? 'Select all archived tasks'
                                    : 'Select all active tasks'}
                            </label>
                        </div>
                    </div>

                    {/* Display each group separately with its own heading and task table. */}
                    {groupedTasks.map((group) => (
                        <section key={group.key} className="task-section-group">
                            <div className="task-section-content">
                                <GroupHeader
                                    label={group.label}
                                    taskCount={group.tasks.length}
                                    isCollapsed={collapsedGroupKeys.has(group.key)}
                                    onToggle={() => handleGroupToggle(group.key)}
                                />
                                {/* Keep the group heading visible but hide its task table when collapsed. */}
                                {!collapsedGroupKeys.has(group.key) && (
                                    <TaskTable
                                        tasks={group.tasks}
                                        currentUserId={user?.id ?? null}
                                        isArchivedView={showArchivedTasks}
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

                    {/* Let users move through the filtered results one page at a time. */}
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

            {/* Mount the task dialog only while it is open, for either creating or editing. */}
            {isDialogOpen && (
                <TaskDialog
                    task={selectedTask}
                    initialProjectId={projectId}
                    onClose={handleClose}
                />
            )}

            {/* Show the confirmation menu for the selected task after its position is ready. */}
            {taskPendingDeleteRecord && deleteMenuPosition && (
                <DeleteConfirmMenu
                    id={`delete-menu-${taskPendingDeleteRecord.id}`}
                    label={`Delete options for ${taskPendingDeleteRecord.title}`}
                    position={deleteMenuPosition}
                    menuRef={deleteMenuRef}
                    dependents={pendingDeleteDependents}
                    dependentsTitle={getSingleDeleteWording(pendingDeleteDependents.length).title}
                    dependentsNote={getSingleDeleteWording(pendingDeleteDependents.length).note}
                    confirmLabel="Confirm Delete"
                    onConfirm={() => void handleDelete(taskPendingDeleteRecord)}
                    onCancel={() => setTaskPendingDelete(null)}
                />
            )}

            {/* Show the confirmation menu for the selected tasks before deleting them. */}
            {bulkDeleteMenuOpen && deleteMenuPosition && selectedActiveTasks.length > 0 && (
                <DeleteConfirmMenu
                    id="bulk-delete-menu"
                    label="Delete selected tasks"
                    position={deleteMenuPosition}
                    menuRef={deleteMenuRef}
                    dependents={bulkDeleteDependents}
                    dependentsTitle={getBulkDeleteWording(bulkDeleteDependents.length).title}
                    dependentsNote={getBulkDeleteWording(bulkDeleteDependents.length).note}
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
