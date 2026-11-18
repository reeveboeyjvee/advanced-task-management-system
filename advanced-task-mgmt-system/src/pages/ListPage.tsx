import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router';
import type { Task, TaskDependency, TaskPriority, TaskStatus } from '../types/task';
import { useAppState } from '../state/StateContext';
import { useTasks } from '../hooks/useTasks';
import TaskDialog from '../components/tasks/TaskDialog';
import { getUsers } from '../api/userApi';
import type { UserListItem } from '../types/user';
import { filterTasks, type TaskDateField, type TaskDatePreset } from '../logic/taskFilters';
import { getTags, getTaskTagAssignments } from '../api/tagApi';
import { getTaskDependencies } from '../api/taskDependencyApi';
import type { Tag } from '../types/tag';
import { sortTasks, type TaskSortField, type SortDirection } from '../logic/taskSorting';
import { groupTasks, type TaskGroupBy } from '../logic/taskGrouping';
import { getSavedViews, createSavedView, renameSavedView, updateSavedViewConfiguration,
    deleteSavedView
} from '../api/savedViewApi';
import type { SavedView, SavedViewConfiguration } from '../types/savedView';
import SavedViewsMenu from '../features/list/SavedViewsMenu';
import SaveViewDialog from '../features/list/SaveViewDialog';
import EditViewDialog from '../features/list/EditViewDialog';
import RenameViewDialog from '../features/list/RenameViewDialog';
import FilterBar from '../features/list/FilterBar';
import TaskSearchBar from '../features/list/TaskSearchBar';
import BulkActionBar from '../features/list/BulkActionBar';
import GroupHeader from '../features/list/GroupHeader';
import TaskTable from '../features/list/TaskTable';
import TaskSectionScroller from '../features/list/TaskSectionScroller';
import Pagination from '../features/list/Pagination';
import DeleteConfirmMenu from '../features/list/DeleteConfirmMenu';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

type SavedLayout = 'list' | 'board' | 'calendar' | 'timeline';

// Routes for each saved layout.
const LAYOUT_ROUTES: Record<SavedLayout, string> = {
    list: '/tasks',
    board: '/board',
    calendar: '/calendar',
    timeline: '/timeline'
};

// Type of the changes accepted by the bulk update function.
type BulkChanges = Parameters<ReturnType<typeof useTasks>['bulkEditTasks']>[1];

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function ListPage() {
    const navigate = useNavigate();

    // Read the optional project filter and task view from the URL so users can
    // bookmark or share a link that opens the list for one project.
    const [searchParams, setSearchParams] = useSearchParams();
    const projectId = searchParams.get('projectId');
    const showArchivedTasks = searchParams.get('taskView') === 'archived';

    // StateProvider owns the loaded data. This page reads that shared React state
    // instead of making its own task and project database requests.
    const { tasks, projects, sections, isLoading, error } = useAppState();

    // These operations perform database work and keep shared task state in sync.
    const { editTask, bulkEditTasks, removeTask, duplicateTask, archiveTask, restoreArchivedTask } =
        useTasks();

    // ----- Dialog state -----
    // The dialog is shared for create and edit: a null selected task means create mode.
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);
    const [taskDependencies, setTaskDependencies] = useState<TaskDependency[]>([]);
    const [dependencyRefreshKey, setDependencyRefreshKey] = useState(0);

    // ----- Selection and saving state -----
    const [savingTaskIds, setSavingTaskIds] = useState<Set<string>>(() => new Set());
    const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(() => new Set());
    const [collapsedGroupKeys, setCollapsedGroupKeys] = useState<Set<string>>(() => new Set());

    // ----- Delete menu state -----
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

    // ----- Users and tags -----
    const [users, setUsers] = useState<UserListItem[]>([]);
    const [isLoadingUsers, setIsLoadingUsers] = useState<boolean>(true);
    const [userLoadError, setUserLoadError] = useState<string | null>(null);

    const [tags, setTags] = useState<Tag[]>([]);
    const [isLoadingTags, setIsLoadingTags] = useState<boolean>(true);
    const [tagLoadError, setTagLoadError] = useState<string | null>(null);
    const [taskTagAssignments, setTaskTagAssignments] = useState<
        { task_id: string; tag_id: string }[]
    >([]);
    const [isLoadingTaskTagAssignments, setIsLoadingTaskTagAssignments] = useState(false);
    const [taskTagAssignmentsError, setTaskTagAssignmentsError] = useState<string | null>(null);

    // ----- Filter state -----
    const [searchText, setSearchText] = useState<string>('');
    // An empty string means that no tag filter is currently applied.
    const [selectedTagId, setSelectedTagId] = useState<string>('');
    // 'all' means tasks from every project should remain visible.
    const [selectedProjectId, setSelectedProjectId] = useState<string>('all');
    const [selectedStatus, setSelectedStatus] = useState<string>('all');
    const [selectedPriority, setSelectedPriority] = useState<string>('all');
    // Read the selected assignee from the URL when opening the List page.
    const [selectedAssigneeId, setSelectedAssigneeId] = useState<string>(
        () => searchParams.get('assigneeId') ?? 'all'
    );
    const [selectedDateField, setSelectedDateField] = useState<TaskDateField>('due_date');
    const [selectedDatePreset, setSelectedDatePreset] = useState<TaskDatePreset>('all');
    const [dateFrom, setDateFrom] = useState<string>('');
    const [dateTo, setDateTo] = useState<string>('');

    // ----- Grouping, sorting and pagination state -----
    const [groupBy, setGroupBy] = useState<TaskGroupBy>('section');
    const [sortField, setSortField] = useState<TaskSortField>('title');
    const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
    const [currentPage, setCurrentPage] = useState(1);
    const [tasksPerPage, setTasksPerPage] = useState(25);

    // ----- Saved view state -----
    const [savedViews, setSavedViews] = useState<SavedView[]>([]);
    const [isLoadingSavedViews, setIsLoadingSavedViews] = useState<boolean>(true);
    const [isSaveViewDialogOpen, setIsSaveViewDialogOpen] = useState<boolean>(false);
    const [viewToRename, setViewToRename] = useState<SavedView | null>(null);
    const [viewToEdit, setViewToEdit] = useState<SavedView | null>(null);
    const [selectedLayout, setSelectedLayout] = useState<SavedLayout>('list');

    // -----------------------------------------------------------------------
    // Lookup maps
    // -----------------------------------------------------------------------

    const sectionNames = useMemo(
        () => new Map(sections.map((section) => [section.id, section.name])),
        [sections]
    );

    const sectionPositions = useMemo(
        () => new Map(sections.map((section) => [section.id, section.position])),
        [sections]
    );

    const projectNames = useMemo(
        () => new Map(projects.map((project) => [project.id, project.name])),
        [projects]
    );

    const userNames = useMemo(() => new Map(users.map((user) => [user.id, user.name])), [users]);

    const tagsById = useMemo(() => new Map(tags.map((tag) => [tag.id, tag])), [tags]);

    // Group assigned tags by task so each row can find its tags quickly.
    const taskTagsByTaskId = useMemo(() => {
        const assignmentsByTask = new Map<string, Tag[]>();

        taskTagAssignments.forEach((assignment) => {
            const tag = tagsById.get(assignment.tag_id);
            if (!tag) return;

            const taskTags = assignmentsByTask.get(assignment.task_id) ?? [];
            taskTags.push(tag);
            assignmentsByTask.set(assignment.task_id, taskTags);
        });

        return assignmentsByTask;
    }, [taskTagAssignments, tagsById]);

    // Tasks that wait on a dependency which is not finished yet.
    const blockedTaskIds = useMemo(() => {
        const tasksById = new Map(tasks.map((task) => [task.id, task]));
        return new Set(
            taskDependencies
                .filter((dependency) => {
                    const requiredTask = tasksById.get(dependency.depends_on_task_id);
                    return !requiredTask || requiredTask.status !== 'Done';
                })
                .map((dependency) => dependency.task_id)
        );
    }, [taskDependencies, tasks]);

    // -----------------------------------------------------------------------
    // Derived task lists
    // -----------------------------------------------------------------------

    const activeTasks = useMemo(() => {
        return tasks.filter(
            (task) =>
                task.parent_task_id === null &&
                task.archived_at === null &&
                (!projectId || task.project_id === projectId)
        );
    }, [tasks, projectId]);

    const archivedTasks = useMemo(() => {
        return tasks.filter(
            (task) =>
                task.parent_task_id === null &&
                task.archived_at !== null &&
                (!projectId || task.project_id === projectId)
        );
    }, [tasks, projectId]);

    // Apply every search and filter selection to the tasks in the current view.
    const filteredTasks = useMemo(() => {
        const currentTasks = showArchivedTasks ? archivedTasks : activeTasks;

        return filterTasks(currentTasks, {
            search: searchText,
            projectId: selectedProjectId,
            status: selectedStatus === 'all' ? 'all' : (selectedStatus as TaskStatus),
            priority: selectedPriority === 'all' ? 'all' : (selectedPriority as TaskPriority),
            assigneeId: selectedAssigneeId,
            dateField: selectedDateField,
            datePreset: selectedDatePreset,
            dateFrom,
            dateTo,
            tagId: selectedTagId || 'all',
            tagAssignments: taskTagAssignments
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
        taskTagAssignments
    ]);

    const sortedTasks = useMemo(() => {
        return sortTasks(filteredTasks, {
            field: sortField,
            direction: sortDirection,
            projectNames,
            userNames
        });
    }, [filteredTasks, sortField, sortDirection, projectNames, userNames]);

    const totalPages = Math.max(1, Math.ceil(sortedTasks.length / tasksPerPage));

    // Only the tasks that belong to the current page.
    const paginatedTasks = useMemo(() => {
        const startIndex = (currentPage - 1) * tasksPerPage;
        return sortedTasks.slice(startIndex, startIndex + tasksPerPage);
    }, [sortedTasks, currentPage, tasksPerPage]);

    const groupedTasks = useMemo(() => {
        return groupTasks(paginatedTasks, groupBy, {
            sectionNames,
            sectionPositions,
            projectNames,
            userNames
        });
    }, [paginatedTasks, groupBy, sectionNames, sectionPositions, projectNames, userNames]);

    // Selected tasks that are currently visible after filtering.
    const selectedActiveTasks = useMemo(
        () => filteredTasks.filter((task) => selectedTaskIds.has(task.id)),
        [filteredTasks, selectedTaskIds]
    );

    const areAllActiveTasksSelected =
        filteredTasks.length > 0 && selectedActiveTasks.length === filteredTasks.length;

    // Tasks that depend on the task awaiting deletion.
    const pendingDeleteDependents = useMemo(() => {
        if (!taskPendingDelete) return [];

        const dependentTaskIds = taskDependencies
            .filter((dependency) => dependency.depends_on_task_id === taskPendingDelete)
            .map((dependency) => dependency.task_id);

        return tasks.filter((task) => dependentTaskIds.includes(task.id));
    }, [taskPendingDelete, taskDependencies, tasks]);

    // Tasks that depend on selected tasks but are not selected themselves.
    const bulkDeleteDependents = useMemo(() => {
        const selectedIds = new Set(selectedActiveTasks.map((task) => task.id));

        const dependentTaskIds = taskDependencies
            .filter(
                (dependency) =>
                    selectedIds.has(dependency.depends_on_task_id) &&
                    !selectedIds.has(dependency.task_id)
            )
            .map((dependency) => dependency.task_id);

        return tasks.filter((task) => dependentTaskIds.includes(task.id));
    }, [selectedActiveTasks, taskDependencies, tasks]);

    // -----------------------------------------------------------------------
    // Effects
    // -----------------------------------------------------------------------

    // Reset to the first page when the task list changes.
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
        projectId
    ]);

    // Keep the current page within the available page range.
    useEffect(() => {
        if (currentPage > totalPages) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setCurrentPage(totalPages);
        }
    }, [currentPage, totalPages]);

    // Clear selected tasks when the user changes projects or switches views.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setSelectedTaskIds(new Set());
    }, [projectId, showArchivedTasks]);

    // Load the user's saved views when the List page is first rendered.
    useEffect(() => {
        let isActive = true;

        async function loadSavedViews() {
            try {
                const views = await getSavedViews();
                if (isActive) setSavedViews(views);
            } catch (error) {
                console.error('Unable to load saved views:', error);
            } finally {
                if (isActive) setIsLoadingSavedViews(false);
            }
        }

        loadSavedViews();

        return () => {
            isActive = false;
        };
    }, []);

    // Load user profiles once when this page mounts.
    useEffect(() => {
        let isActive = true;

        async function loadUsers() {
            try {
                const userProfiles = await getUsers();
                if (isActive) setUsers(userProfiles);
            } catch (error) {
                if (isActive) {
                    setUserLoadError('Unable to load registered users.');
                    console.error('Unable to load users:', error);
                }
            } finally {
                if (isActive) setIsLoadingUsers(false);
            }
        }

        loadUsers();

        return () => {
            isActive = false;
        };
    }, []);

    // Load dependency relationships so blocked tasks can be identified in the list.
    useEffect(() => {
        let isActive = true;

        async function loadTaskDependencies() {
            try {
                const dependencies = await getTaskDependencies();
                if (isActive) setTaskDependencies(dependencies);
            } catch (error) {
                if (isActive) console.error('Unable to load task dependencies:', error);
            }
        }

        loadTaskDependencies();

        return () => {
            isActive = false;
        };
    }, [dependencyRefreshKey]);

    // Load tags separately so the task list does not need to wait for them.
    useEffect(() => {
        let isActive = true;

        async function loadTags() {
            try {
                const allTags = await getTags();
                if (isActive) setTags(allTags);
            } catch (error) {
                if (isActive) {
                    setTagLoadError('Unable to load tags.');
                    console.error('Unable to load tags:', error);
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

    // Load task-tag assignments separately in the background.
    useEffect(() => {
        let isActive = true;

        async function loadAssignments() {
            try {
                const assignments = await getTaskTagAssignments(tasks.map((task) => task.id));

                if (isActive) {
                    setTaskTagAssignments(assignments);
                    setTaskTagAssignmentsError(null);
                }
            } catch (error) {
                if (isActive) {
                    setTaskTagAssignmentsError('Unable to load task tags.');
                    console.error('Unable to load task-tag assignments:', error);
                }
            } finally {
                if (isActive) setIsLoadingTaskTagAssignments(false);
            }
        }

        if (tasks.length > 0) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setIsLoadingTaskTagAssignments(true);
            setTaskTagAssignmentsError(null);
            loadAssignments();
        } else {
            setTaskTagAssignments([]);
            setTaskTagAssignmentsError(null);
            setIsLoadingTaskTagAssignments(false);
        }

        return () => {
            isActive = false;
        };
    }, [tasks]);

    // Keep the selected assignee in the URL so the filtered view can be refreshed.
    useEffect(() => {
        setSearchParams((currentParams) => {
            const updatedParams = new URLSearchParams(currentParams);

            if (selectedAssigneeId === 'all') {
                updatedParams.delete('assigneeId');
            } else {
                updatedParams.set('assigneeId', selectedAssigneeId);
            }

            return updatedParams;
        }, { replace: true });
    }, [selectedAssigneeId, setSearchParams]);

    // -----------------------------------------------------------------------
    // Delete menu positioning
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
        const left = Math.max(
            edgePadding,
            Math.min(triggerRect.right - menuWidth, window.innerWidth - menuWidth - edgePadding)
        );
        const belowTop = triggerRect.bottom + gap;
        // Prefer opening below the button, but flip above it when there is not enough room.
        const top =
            belowTop + menuHeight <= window.innerHeight - edgePadding
                ? belowTop
                : Math.max(edgePadding, triggerRect.top - menuHeight - gap);

        setDeleteMenuPosition({ top, left });
    }

    useEffect(() => {
        if (!taskPendingDelete && !bulkDeleteMenuOpen) return;

        // Close the menu if a click happens outside both the menu and its triggers.
        function handleOutsideClick(e: MouseEvent) {
            const target = e.target;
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

        // Keep the popup aligned while its trigger moves due to scrolling or resizing.
        updateDeleteMenuPosition();
        window.addEventListener('resize', updateDeleteMenuPosition);
        window.addEventListener('scroll', updateDeleteMenuPosition, true);
        document.addEventListener('mousedown', handleOutsideClick);
        document.addEventListener('keydown', handleEscape);

        return () => {
            window.removeEventListener('resize', updateDeleteMenuPosition);
            window.removeEventListener('scroll', updateDeleteMenuPosition, true);
            document.removeEventListener('mousedown', handleOutsideClick);
            document.removeEventListener('keydown', handleEscape);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [taskPendingDelete, bulkDeleteMenuOpen]);

    useEffect(() => {
        // When the menu is opened, calculate a position immediately for its first render.
        if (taskPendingDelete || bulkDeleteMenuOpen) updateDeleteMenuPosition();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [taskPendingDelete, bulkDeleteMenuOpen]);

    // Open or close the delete menu for one task row.
    function handleDeleteClick(task: Task, trigger: HTMLButtonElement) {
        if (taskPendingDelete === task.id) {
            setTaskPendingDelete(null);
            return;
        }

        deleteTriggerRef.current = trigger;
        setBulkDeleteMenuOpen(false);
        setDeleteMenuPosition(null);
        setTaskPendingDelete(task.id);
    }

    // Open or close the delete menu for the bulk selection.
    function handleBulkDeleteClick() {
        if (bulkDeleteMenuOpen) {
            setBulkDeleteMenuOpen(false);
            return;
        }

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

    function handleGroupToggle(groupKey: string) {
        setCollapsedGroupKeys((previousKeys) => {
            const updatedKeys = new Set(previousKeys);

            if (updatedKeys.has(groupKey)) {
                updatedKeys.delete(groupKey);
            } else {
                updatedKeys.add(groupKey);
            }

            return updatedKeys;
        });
    }

    function handleSort(field: TaskSortField) {
        setSortField(field);
        setSortDirection('asc');
    }

    function handleSortDirection() {
        setSortDirection((previousDirection) => (previousDirection === 'asc' ? 'desc' : 'asc'));
    }

    // Reset all search and filter selections to their default values.
    function handleClearFilters() {
        setSearchText('');
        setSelectedProjectId('all');
        setSelectedStatus('all');
        setSelectedPriority('all');
        setSelectedAssigneeId('all');
        setSelectedTagId('');
        setSelectedDateField('due_date');
        setSelectedDatePreset('all');
        setDateFrom('');
        setDateTo('');
    }

    // Add or remove one task from the current selection.
    function handleTaskSelection(taskId: string) {
        setSelectedTaskIds((previousIds) => {
            const updatedIds = new Set(previousIds);

            if (updatedIds.has(taskId)) {
                updatedIds.delete(taskId);
            } else {
                updatedIds.add(taskId);
            }

            return updatedIds;
        });
    }

    // Select all visible tasks, or clear the selection if all are selected.
    function handleSelectAllTasks() {
        if (areAllActiveTasksSelected) {
            setSelectedTaskIds(new Set());
            return;
        }

        setSelectedTaskIds(new Set(filteredTasks.map((task) => task.id)));
    }

    function handlePageSizeChange(size: number) {
        setTasksPerPage(size);
        setCurrentPage(1);
    }

    // -----------------------------------------------------------------------
    // Task dialog handlers
    // -----------------------------------------------------------------------

    function handleEdit(task: Task) {
        setSelectedTask(task);
        setIsDialogOpen(true);
    }

    // Clear both pieces of dialog state so the next open starts in the right mode.
    function handleClose() {
        setIsDialogOpen(false);
        setSelectedTask(null);
        setDependencyRefreshKey((previous) => previous + 1);
    }

    // -----------------------------------------------------------------------
    // Bulk actions
    // -----------------------------------------------------------------------

    // Apply the same changes to every selected task. The selection is cleared
    // only when every update succeeds.
    async function applyBulkUpdate(changes: BulkChanges) {
        if (selectedTaskIds.size === 0) return;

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
        return applyBulkUpdate({ assignee_id: assigneeId === 'unassigned' ? null : assigneeId });
    }

    // Delete all currently selected tasks after the custom menu confirms.
    async function handleBulkDelete() {
        if (selectedActiveTasks.length === 0) return;
        setBulkDeleteMenuOpen(false);

        const deletedIds = new Set<string>();

        // Reuse the existing delete function so each task keeps its Undo option.
        for (const task of selectedActiveTasks) {
            const success = await removeTask(task.id);
            if (success) {
                deletedIds.add(task.id);
            }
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

    async function handleDuplicate(task: Task) {
        await duplicateTask(task);
    }

    // Archiving keeps the record but removes it from the active task view.
    async function handleArchive(task: Task) {
        await archiveTask(task.id);
    }

    // Restore reverses the archive state so the task appears in the active view again.
    async function handleRestore(task: Task) {
        await restoreArchivedTask(task.id);
    }

    // Save an inline change immediately and block a second update to the same task
    // while the first request is still in flight.
    async function saveInlineChange(
        task: Task,
        changes: { priority?: TaskPriority; status?: TaskStatus },
    ) {
        if (savingTaskIds.has(task.id)) return;
        setSavingTaskIds((previous) => new Set(previous).add(task.id));
        try {
            // `refresh: false` updates one task in shared state instead of refetching all data.
            await editTask(task.id, changes, { refresh: false });
        } finally {
            // Always clear the in-flight marker, including when the save fails.
            setSavingTaskIds((previous) => {
                const updated = new Set(previous);
                updated.delete(task.id);
                return updated;
            });
        }
    }

    function handlePriorityChange(task: Task, priority: TaskPriority) {
        if (priority === task.priority) return;
        return saveInlineChange(task, { priority });
    }

    function handleStatusChange(task: Task, status: TaskStatus) {
        if (status === task.status) return;
        return saveInlineChange(task, { status });
    }

    // -----------------------------------------------------------------------
    // Saved view handlers
    // -----------------------------------------------------------------------

    // Build the saved view configuration from the current ListPage settings.
    function getCurrentViewConfiguration(layout: SavedLayout = selectedLayout): SavedViewConfiguration {
        return {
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
                dateTo
            },
            sorting: {
                sortField,
                sortDirection
            },
            grouping: {
                groupBy
            },
            layout: {
                viewType: layout
            }
        };
    }

    // Save a new view with its complete configuration.
    async function handleSaveView(name: string, configuration: SavedViewConfiguration) {
        try {
            const newView = await createSavedView({
                project_id:
                    configuration.filters.selectedProjectId === 'all' ||
                    configuration.filters.selectedProjectId === 'no-project'
                        ? null
                        : configuration.filters.selectedProjectId,
                name,
                view_type: configuration.layout.viewType,
                configuration
            });

            setSavedViews((previousViews) => [newView, ...previousViews]);
            setIsSaveViewDialogOpen(false);
        } catch (error) {
            console.error('Failed to save view:', error);
        }
    }

    function handleRenameView(view: SavedView) {
        setViewToRename(view);
    }

    async function handleSaveRename(name: string) {
        if (!viewToRename) return;

        try {
            const updatedView = await renameSavedView(viewToRename.id, name);

            setSavedViews((previousViews) =>
                previousViews.map((view) => (view.id === updatedView.id ? updatedView : view))
            );

            setViewToRename(null);
        } catch (error) {
            console.error('Failed to rename saved view:', error);
        }
    }

    // Apply the saved filters, sorting and grouping preferences.
    function handleSelectSavedView(view: SavedView, shouldNavigate = true) {
        const { filters, sorting, grouping } = view.configuration;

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

        setSortField(sorting.sortField);
        setSortDirection(sorting.sortDirection);
        setGroupBy(grouping.groupBy);

        const savedLayout: SavedLayout = view.configuration.layout?.viewType ?? 'list';
        setSelectedLayout(savedLayout);

        setCurrentPage(1);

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
                previousViews.map((view) => (view.id === updatedView.id ? updatedView : view))
            );

            // Apply the updated settings and navigate to the selected layout.
            handleSelectSavedView(updatedView);

            // Close the edit dialog.
            setViewToEdit(null);
        } catch (error) {
            console.error('Failed to update saved view:', error);
        }
    }

    async function handleDeleteSavedView(view: SavedView) {
        try {
            await deleteSavedView(view.id);

            setSavedViews((previousViews) =>
                previousViews.filter((savedView) => savedView.id !== view.id)
            );

            if (viewToEdit?.id === view.id) {
                setViewToEdit(null);
            }
        } catch (error) {
            console.error('Failed to delete saved view:', error);
            alert('Failed to delete saved view. Please try again.');
        }
    }

    // -----------------------------------------------------------------------
    // Render
    // -----------------------------------------------------------------------

    // Avoid rendering an incomplete list until StateProvider finishes its initial load.
    if (isLoading) {
        return <div className="list-page-loading">Loading tasks...</div>
    }

    // The single-task delete menu only shows for a task still in the active list.
    const taskPendingDeleteRecord = taskPendingDelete
        ? activeTasks.find((task) => task.id === taskPendingDelete)
        : undefined;

    return (
        <div className="list-page">
            <header className="list-page-header">
                <div className="list-page-heading">
                    <h1>{projectId ? `Task: ${projectNames.get(projectId)}` : 'Tasks'}</h1>
                    <p>
                        {projectId
                            ? 'View and manage tasks in this project.'
                            : 'View and manage your tasks.'}
                    </p>
                </div>

                {/* Search by task title or description. */}
                <TaskSearchBar value={searchText} onChange={setSearchText} />

                {/* Display the saved views menu. */}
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
                    {/* These controls only switch the displayed subset; the source tasks
                        remain in shared state and are not fetched again. */}
                    <button
                        type="button"
                        onClick={() => {
                            handleTaskViewChange(!showArchivedTasks);
                            closeDeleteMenus();
                        }}
                    >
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
                isLoadingUsers={isLoadingUsers}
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
                    {selectedTaskIds.size > 0 && (
                        <BulkActionBar
                            selectedCount={selectedActiveTasks.length}
                            users={users}
                            isLoadingUsers={isLoadingUsers}
                            userLoadError={userLoadError}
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
                                checked={areAllActiveTasksSelected}
                                onChange={handleSelectAllTasks}
                                aria-label="Select all active tasks"
                            />{' '}
                            <span>Select all active tasks</span>
                        </div>
                    )}

                    {/* Each group gets its own heading and table. */}
                    {groupedTasks.map((group) => {
                        const isCollapsed = collapsedGroupKeys.has(group.key);

                        return (
                            <TaskSectionScroller key={group.key}>
                                <section className="task-section-group">
                                    <div className="task-section-content">
                                        <GroupHeader
                                            label={group.label}
                                            taskCount={group.tasks.length}
                                            isCollapsed={isCollapsed}
                                            onToggle={() => handleGroupToggle(group.key)}
                                        />
                                        {!isCollapsed && (
                                            <TaskTable
                                                tasks={group.tasks}
                                                isArchivedView={showArchivedTasks}
                                                showProjectColumn={!projectId}
                                                selectedTaskIds={selectedTaskIds}
                                                onToggleSelect={handleTaskSelection}
                                                projectNames={projectNames}
                                                userNames={userNames}
                                                taskTagsByTaskId={taskTagsByTaskId}
                                                blockedTaskIds={blockedTaskIds}
                                                isLoadingUsers={isLoadingUsers}
                                                userLoadError={userLoadError}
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
                            </TaskSectionScroller>
                        );
                    })}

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

            {/* Render the dialog only when the user wants to create or edit a task */}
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
                    dependentsNote="Deleting this task may affect the tasks listed above. 
                    Their dependency records will be preserved."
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
                    dependentsNote="Deleting the selected tasks may affect the tasks listed above. 
                    Their dependency records will be preserved."
                    confirmLabel={`Delete ${selectedActiveTasks.length} ${
                        selectedActiveTasks.length === 1 ? 'task' : 'tasks'
                    }`}
                    onConfirm={() => void handleBulkDelete()}
                    onCancel={() => setBulkDeleteMenuOpen(false)}
                />
            )}
        </div>
    )
}