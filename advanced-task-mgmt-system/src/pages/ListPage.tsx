import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router';
import type { Task, TaskDependency, TaskPriority, TaskStatus } from '../types/task';
import { useAppState } from '../state/StateContext';    
import { useTasks } from '../hooks/useTasks';
import TaskDialog from '../components/tasks/TaskDialog';
import { getUsers } from '../api/userApi';
import type { UserProfile } from '../types/user';
import { isTaskOverdue } from '../logic/taskFilters';
import { getContrastingTextColor } from '../utils/tagColor';
import { getTags, getTaskTagAssignments } from '../api/tagApi';
import { getTaskDependencies } from '../api/taskDependencyApi';
import type { Tag } from '../types/tag';
import { formatDateOnly } from '../utils/dateUtils';

function TaskSectionScroller({ children }: { children: ReactNode }) {
    const wrapperRef = useRef<HTMLDivElement>(null);
    const [scrollPosition, setScrollPosition] = useState({ left: 0, max: 0 });

    useEffect(() => {
        const section = wrapperRef.current?.querySelector<HTMLElement>('.task-section-group');
        if (!section) return;

        const updateScrollPosition = () => {
            setScrollPosition({
                left: section.scrollLeft,
                max: Math.max(0, section.scrollWidth - section.clientWidth)
            });
        };

        updateScrollPosition();
        const resizeObserver = new ResizeObserver(updateScrollPosition);
        resizeObserver.observe(section);
        if (section.firstElementChild) {
            resizeObserver.observe(section.firstElementChild);
        }
        section.addEventListener('scroll', updateScrollPosition, { passive: true });
        window.addEventListener('resize', updateScrollPosition);

        return () => {
            resizeObserver.disconnect();
            section.removeEventListener('scroll', updateScrollPosition);
            window.removeEventListener('resize', updateScrollPosition);
        };
    }, []);

    function scrollByPage(direction: -1 | 1) {
        const section = wrapperRef.current?.querySelector<HTMLElement>('.task-section-group');
        if (!section) return;

        section.scrollBy({
            left: direction * section.clientWidth * 0.8,
            behavior: 'smooth'
        });
    }

    function renderScrollControls(position: 'top' | 'bottom') {
        if (scrollPosition.max === 0) return null;

        return (
            <div className="task-section-scroll-controls">
                <button type="button" aria-label={`Scroll task section left from ${position}`}
                    onClick={() => scrollByPage(-1)} disabled={scrollPosition.left <= 0}>
                    &larr;
                </button>
                <input type="range" min="0" max={scrollPosition.max}
                    value={Math.min(scrollPosition.left, scrollPosition.max)}
                    aria-label={`Scroll task section horizontally from ${position}`}
                    onChange={(event) => {
                        const section = wrapperRef.current?.querySelector<HTMLElement>(
                            '.task-section-group'
                        );
                        if (section) {
                            section.scrollLeft = Number(event.target.value);
                        }
                    }}
                />
                <button type="button" aria-label={`Scroll task section right from ${position}`}
                    onClick={() => scrollByPage(1)}disabled={scrollPosition.left >= scrollPosition.max - 1}>
                    &rarr;
                </button>
            </div>
        )
    }

    return (
        <div ref={wrapperRef} className="task-section-scroll-wrapper">
            {renderScrollControls('top')}
            {children}
            {renderScrollControls('bottom')}
        </div>
    )
}

export default function ListPage() {
    // Read the optional project filter from the URL. This lets users bookmark or
    // share a link that opens the task list for one project.
    const [searchParams, setSearchParams] = useSearchParams();
    const projectId = searchParams.get('projectId');

    // StateProvider owns the loaded data. This page reads that shared React state
    // instead of making its own task and project database requests.
    const { tasks, projects, sections, isLoading, error } = useAppState();

    // These operations perform database work and keep shared task state in sync.
    const { editTask, bulkEditTasks, removeTask, duplicateTask, archiveTask, restoreArchivedTask } =
        useTasks();

    // The dialog is shared for create and edit: a null selected task means create mode.
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);
    const [taskDependencies, setTaskDependencies] = useState<TaskDependency[]>([]);
    const [dependencyRefreshKey, setDependencyRefreshKey] = useState(0);

    // Read the selected task view from the URL.
    // The default view is Active Tasks.
    const showArchivedTasks = searchParams.get('taskView') === 'archived';

    // A Set supports quick membership checks and lets separate task rows save independently.
    const [savingTaskIds, setSavingTaskIds] = useState<Set<string>>(() => new Set());

    // Store the IDs of tasks selected for bulk operations.
    // A Set keeps every task ID unique, preventing duplicate selections.
    const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(() => new Set());

    // Only one delete confirmation menu can be open at a time. Its trigger and menu
    // refs are also used to position it and detect clicks outside either element.
    const [taskPendingDelete, setTaskPendingDelete] = useState<string | null>(null);
    const [bulkDeleteMenuOpen, setBulkDeleteMenuOpen] = useState(false);
    const [deleteMenuPosition, setDeleteMenuPosition] = useState<{ top: number; left: number; } | null>(null);
    const deleteTriggerRef = useRef<HTMLButtonElement | null>(null);
    const bulkDeleteTriggerRef = useRef<HTMLButtonElement | null>(null);
    const deleteMenuRef = useRef<HTMLDivElement | null>(null);

    // Assignee IDs are stored on tasks, so fetch profiles to turn those IDs into names.
    const [users, setUsers] = useState<UserProfile[]>([]);
    const [isLoadingUsers, setIsLoadingUsers] = useState<boolean>(true);
    const [userLoadError, setUserLoadError] = useState<string | null>(null);

    // Store all available tags and their task assignments.
    const [tags, setTags] = useState<Tag[]>([]);
    const [isLoadingTags, setIsLoadingTags] = useState<boolean>(true);
    const [tagLoadError, setTagLoadError] = useState<string | null>(null);
    const [taskTagAssignments, setTaskTagAssignments] = useState<
        { task_id: string; tag_id: string }[]
    >([]);
    const [isLoadingTaskTagAssignments, setIsLoadingTaskTagAssignments] = useState(false);
    const [taskTagAssignmentsError, setTaskTagAssignmentsError] = useState<string | null>(null);

    // Store the tag selected in the filter.
    // An empty string means that no tag filter is currently applied.
    const [selectedTagId, setSelectedTagId] = useState<string>('');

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

    // Maps avoid repeatedly scanning the full projects array for every rendered task.
    const projectNames = useMemo(() => {
        return new Map(projects.map((project) => [project.id, project.name]));
    }, [projects]);

    // Build the same kind of lookup for task assignee labels.
    const userNames = useMemo(() => {
        return new Map(users.map((user) => [user.id, user.name]));
    }, [users]);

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

    // Find active tasks that depend on the task awaiting deletion.
    const pendingDeleteDependents = useMemo(() => {
        if (!taskPendingDelete) return [];

        const dependentTaskIds = taskDependencies
            .filter((dependency) => dependency.depends_on_task_id === taskPendingDelete)
            .map((dependency) => dependency.task_id);

        return tasks.filter((task) => dependentTaskIds.includes(task.id));
    }, [taskPendingDelete, taskDependencies, tasks]);

    // Derive visible active tasks from shared state. Filtering here does not mutate
    // the original tasks array and recalculates only when its inputs change.
    const activeTasks = useMemo(() => {
        return tasks.filter(
            (task) =>
                task.parent_task_id === null &&
                task.archived_at === null &&
                (!projectId || task.project_id === projectId)
        );
    }, [tasks, projectId]);

    // Keep archived tasks separate so the Active/Archived switch can reuse the same data.
    const archivedTasks = useMemo(() => {
        return tasks.filter(
            (task) =>
                task.parent_task_id === null &&
                task.archived_at !== null &&
                (!projectId || task.project_id === projectId)
        );
    }, [tasks, projectId]);

    // Filter tasks by the selected tag before grouping them into sections.
    // An empty selectedTagId means all tasks should remain visible.
    const tagFilteredTasks = useMemo(() => {
        const currentTasks = showArchivedTasks ? archivedTasks : activeTasks;

        if (!selectedTagId) {
            return currentTasks;
        }

        // Check whether each task has an assignment matching the selected tag ID.
        // Array.some() returns true when at least one assignment matches.
        return currentTasks.filter((task) =>
            taskTagAssignments.some(
                (assignment) =>
                    assignment.task_id === task.id &&
                    assignment.tag_id === selectedTagId
            )
        );
    }, [activeTasks, archivedTasks, showArchivedTasks, taskTagAssignments, selectedTagId]);

    // Group the currently selected active/archived list by section. A section ID lookup
    // makes each task's section easy to find, while the Map collects tasks per group.
    const groupedTasks = useMemo(() => {
        const sectionMap = new Map(sections.map((section) => [section.id, section]));
        const groups = new Map<string, { id: string; name: string; position: number; tasks: Task[] }>();

        for (const task of tagFilteredTasks) {
            const section = task.section_id ? sectionMap.get(task.section_id) : undefined;
            // Normalize section names for the grouping key; tasks without a valid section
            // are collected into one final "No Section" group.
            const groupId = section ? section.name.trim().toLowerCase() : 'no-section';

            let group = groups.get(groupId);
            if (!group) {
                group = {
                    id: groupId,
                    name: section?.name ?? 'No Section',
                    position: section?.position ?? Number.MAX_SAFE_INTEGER,
                    tasks: []
                };
                groups.set(groupId, group);
            }
            group.position = Math.min(group.position, section?.position ?? Number.MAX_SAFE_INTEGER);
            group.tasks.push(task);
        }

        // Sort groups by their configured section position; the large fallback position
        // naturally puts tasks without sections after configured sections.
        return Array.from(groups.values()).sort(
            (a, b) => a.position - b.position || a.name.localeCompare(b.name),
        );
    }, [tagFilteredTasks, sections]);

    // Add or remove one task from the current selection.
    function handleTaskSelection(taskId: string) {
        setSelectedTaskIds((previousIds) => {
            // Create a new Set so React can detect that the selection changed.
            const updatedIds = new Set(previousIds);

            if (updatedIds.has(taskId)) {
                updatedIds.delete(taskId);
            } else {
                updatedIds.add(taskId);
            }

            return updatedIds;
        });
    }

    // Check whether every active task currently visible after tag filtering is selected.
    const areAllActiveTasksSelected =
        tagFilteredTasks.length > 0 &&
        tagFilteredTasks.every((task) => selectedTaskIds.has(task.id));

    // Get only the selected tasks that are currently visible after tag filtering.
    const selectedActiveTasks = tagFilteredTasks.filter((task) => selectedTaskIds.has(task.id));

    // Find active tasks that depend on selected tasks but are not selected.
    const bulkDeleteDependents = useMemo(() => {
        const selectedIds = new Set(selectedActiveTasks.map((task) => task.id));

        const dependentTaskIds = taskDependencies
            .filter((dependency) =>
                selectedIds.has(dependency.depends_on_task_id) &&
                !selectedIds.has(dependency.task_id)
            )
            .map((dependency) => dependency.task_id);

        return tasks.filter((task) => dependentTaskIds.includes(task.id));
    }, [selectedActiveTasks, taskDependencies, tasks]);

    // Select all visible active tasks, or clear the selection if all are selected.
    function handleSelectAllTasks() {
        if (areAllActiveTasksSelected) {
            setSelectedTaskIds(new Set());
            return;
        }

        // Select only active tasks currently visible after tag filtering.
        setSelectedTaskIds(new Set(tagFilteredTasks.map((task) => task.id)));
    }

    function updateDeleteMenuPosition() {
        const trigger = bulkDeleteMenuOpen ? bulkDeleteTriggerRef.current : deleteTriggerRef.current;
        if (!trigger) return;

        // Measure the trigger and menu in viewport coordinates because the menu is
        // rendered in a portal with fixed positioning.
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

    // Clear selected tasks when the user changes projects or switches views.
    // This prevents selections from an old view affecting the current task list.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setSelectedTaskIds(new Set());
    }, [projectId, showArchivedTasks]);

    useEffect(() => {
        if (!taskPendingDelete && !bulkDeleteMenuOpen) return;

        // Close the menu if a click happens outside both the menu and its trigger.
        function handleOutsideClick(e: MouseEvent) {
            const target = e.target;
            if (target instanceof Node && !deleteMenuRef.current?.contains(target) &&
                !deleteTriggerRef.current?.contains(target) && !bulkDeleteTriggerRef.current?.contains(target)
            ) {
                setTaskPendingDelete(null);
                setBulkDeleteMenuOpen(false);
            }
        }

        function handleEscape(e: KeyboardEvent) {
            if (e.key === 'Escape') {
                setTaskPendingDelete(null);
                setBulkDeleteMenuOpen(false);
            }
        }

        // Keep the popup aligned while its trigger moves due to scrolling or resizing.
        updateDeleteMenuPosition();
        window.addEventListener('resize', updateDeleteMenuPosition);
        window.addEventListener('scroll', updateDeleteMenuPosition, true);
        document.addEventListener('mousedown', handleOutsideClick);
        document.addEventListener('keydown', handleEscape);

        // Remove global listeners when the menu closes or this effect is replaced.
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

    // Load user profiles once when this page mounts. The active flag prevents a late
    // network response from updating state after the page has unmounted.
    useEffect(() => {
        let isActive = true;
        async function loadUsers() {
            try {
                const userProfiles = await getUsers();
                if (isActive) {
                    setUsers(userProfiles);
                }
            } catch (error) {
                if (isActive) {
                    setUserLoadError('Unable to load registered users.');
                    console.error('Unable to load users:', error);
                }
            } finally {
                if (isActive) {
                    setIsLoadingUsers(false);
                }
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
                if (isActive) {
                    setTaskDependencies(dependencies);
                }
            } catch (error) {
                if (isActive) {
                    console.error('Unable to load task dependencies:', error);
                }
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

                if (isActive) {
                    setTags(allTags);
                }
            } catch (error) {
                if (isActive) {
                    setTagLoadError('Unable to load tags.');
                    console.error('Unable to load tags:', error);
                }
            } finally {
                if (isActive) {
                    setIsLoadingTags(false);
                }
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
                const assignments = await getTaskTagAssignments(
                    tasks.map((task) => task.id)
                );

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
                if (isActive) {
                    setIsLoadingTaskTagAssignments(false);
                }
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

    // Passing the chosen task lets the same dialog populate its fields for editing.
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

    // Apply the selected priority to every currently selected task.
    async function handleBulkPriorityChange(priority: TaskPriority) {
        // Stop if there are no selected tasks.
        if (selectedTaskIds.size === 0) return;

        // Convert the selected IDs into an array for the bulk update function.
        const taskIds = Array.from(selectedTaskIds);

        // Save the new priority and update shared React state.
        const result = await bulkEditTasks(taskIds, { priority });

        // Clear selection only when every update succeeds.
        if (result.failedCount === 0) {
            setSelectedTaskIds(new Set());
        }
    }

    // Apply the selected status to every currently selected task.
    async function handleBulkStatusChange(status: TaskStatus) {
        // Stop if there are no selected tasks.
        if (selectedTaskIds.size === 0) return;

        // Convert the selected IDs into an array for the bulk update function.
        const taskIds = Array.from(selectedTaskIds);

        // Save the new status and update shared React state.
        const result = await bulkEditTasks(taskIds, { status });

        // Clear selection only when every update succeeds.
        if (result.failedCount === 0) {
            setSelectedTaskIds(new Set());
        }
    }

    // Assign or unassign every currently selected task.
    async function handleBulkAssigneeChange(assigneeId: string) {
        if (selectedTaskIds.size === 0) return;

        const taskIds = Array.from(selectedTaskIds);
        const result = await bulkEditTasks(taskIds, {
            assignee_id: assigneeId === 'unassigned' ? null : assigneeId,
        });

        if (result.failedCount === 0) {
            setSelectedTaskIds(new Set());
        }
    }

    // Delete all currently selected active tasks after the custom menu confirms.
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

    // Deletion is deliberately delayed until the confirmation menu is used.
    // removeTask persists a soft delete, updates shared state, and reports the result.
    async function handleDelete(task: Task) {
        const deleted = await removeTask(task.id);
        if (deleted) setTaskPendingDelete(null);
    }

    // Delegate duplication to the task hook; it creates a separate database record.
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

    // Save inline priority changes immediately. Ignore unchanged values and block a
    // second update to the same task while the first request is still in flight.
    async function handlePriorityChange(task: Task, priority: TaskPriority) {
        if (priority === task.priority || savingTaskIds.has(task.id)) return;
        setSavingTaskIds((previous) => new Set(previous).add(task.id));
        try {
            // `refresh: false` updates one task in shared state instead of refetching all data.
            await editTask(task.id, { priority }, { refresh: false });
        } finally {
            // Always clear the in-flight marker, including when the save fails.
            setSavingTaskIds((previous) => {
                const updated = new Set(previous);
                updated.delete(task.id);
                return updated;
            });
        }
    }

    // Status changes follow the same inline-save pattern as priority changes.
    async function handleStatusChange(task: Task, status: TaskStatus) {
        if (status === task.status || savingTaskIds.has(task.id)) return;
        setSavingTaskIds((previous) => new Set(previous).add(task.id));
        try {
            await editTask(task.id, { status }, { refresh: false });
        } finally {
            setSavingTaskIds((previous) => {
                const updated = new Set(previous);
                updated.delete(task.id);
                return updated;
            });
        }
    }

    // Avoid rendering an incomplete list until StateProvider finishes its initial load.
    if (isLoading) {
        return <div className="list-page-loading">Loading tasks...</div>;
    }

    return (
        <div className="list-page">
            <header className="list-page-header">
                <div>
                    <h1>{projectId ? `Task: ${projectNames.get(projectId)}` : 'Tasks'}</h1>
                    <p>
                        {projectId
                            ? 'View and manage tasks in this project.'
                            : 'View and manage your tasks.'}
                    </p>
                </div>
                <div className="task-list-controls">
                    {/* Let users filter tasks by a shared tag across different projects. */}
                    <select aria-label="Filter tasks by tag" value={selectedTagId}
                        onChange={(e) => setSelectedTagId(e.target.value)}
                    >
                        {/* An empty value means no tag filter is applied. */}
                        <option value="">All Tags</option>
                        {isLoadingTags && <option disabled>Loading tags...</option>}
                        {!isLoadingTags && tagLoadError && (
                            <option disabled>Tags unavailable</option>
                        )}
                        {/* Use each tag's database ID as its option value.
                            This keeps filtering reliable even if a tag name changes. */}
                        {tags.map((tag) => (
                            <option key={tag.id} value={tag.id}>
                                {tag.name}
                            </option>
                        ))}
                    </select>
                    {/* These controls only switch the displayed subset; the source tasks
                        remain in shared state and are not fetched again. */}
                    {showArchivedTasks && (
                        <button
                            type="button"
                            onClick={() => {
                                handleTaskViewChange(false);
                                setTaskPendingDelete(null);
                                setBulkDeleteMenuOpen(false);
                            }}
                            aria-pressed={!showArchivedTasks}
                        >
                            Active Tasks
                        </button>
                    )}
                    {!showArchivedTasks && (
                        <button
                            type="button"
                            onClick={() => {
                                handleTaskViewChange(true);
                                setTaskPendingDelete(null);
                                setBulkDeleteMenuOpen(false);
                            }}
                            aria-pressed={showArchivedTasks}
                        >
                            Archived Tasks
                        </button>
                    )}
                </div>
            </header>
            {/* Keep the page visible and show a useful message if shared-data loading failed. */}
            {error && (
                <p className="list-page-error" role="alert">
                    Unable to load tasks: {error}
                </p>
            )}
            {/* Check the filtered results, not the original task list. */}
            {tagFilteredTasks.length === 0 ? (
                <div className="list-page-empty">
                    <p>{showArchivedTasks ? 'No archived tasks found.' : 'No tasks found.'}</p>
                </div>
            ) : (
                <div className="task-list-container">
                    {/* Show bulk actions only when at least one task is selected. */}
                    {selectedTaskIds.size > 0 && (
                        <div className="bulk-action-toolbar">
                            <span role="status" aria-live="polite">
                                {selectedActiveTasks.length} selected
                            </span>
                            {/* Allow users to change a priority for the selected tasks. */}
                            <select
                                aria-label="Bulk update priority"
                                defaultValue=""
                                onChange={(e) =>
                                    handleBulkPriorityChange(e.target.value as TaskPriority)
                                }
                            >
                                <option value="" disabled>
                                    Change priority
                                </option>
                                <option value="Low">Low</option>
                                <option value="Medium">Medium</option>
                                <option value="High">High</option>
                                <option value="Urgent">Urgent</option>
                            </select>
                            {/* Allow users to change a status for the selected tasks. */}
                            <select
                                aria-label="Bulk update status"
                                defaultValue=""
                                onChange={(e) =>
                                    handleBulkStatusChange(e.target.value as TaskStatus)
                                }
                            >
                                <option value="" disabled>
                                    Change status
                                </option>
                                <option value="Backlog">Backlog</option>
                                <option value="To Do">To Do</option>
                                <option value="In Progress">In Progress</option>
                                <option value="In Review">In Review</option>
                                <option value="Done">Done</option>
                            </select>
                            {/* Allow users to change an assignee for the selected tasks. */}
                            <select
                                aria-label="Bulk update assignee"
                                defaultValue=""
                                disabled={isLoadingUsers || Boolean(userLoadError)}
                                onChange={(e) => handleBulkAssigneeChange(e.target.value)}>
                                <option value="" disabled>
                                    {isLoadingUsers
                                        ? 'Loading assignees...'
                                        : userLoadError
                                          ? 'Assignees unavailable'
                                          : 'Change assignee'}
                                </option>
                                <option value="unassigned">Unassigned</option>
                                {users.map((user) => (
                                    <option key={user.id} value={user.id}>
                                        {user.name}
                                    </option>
                                ))}
                            </select>
                            {/* Delete selected tasks after confirmation. */}
                            <button
                                ref={bulkDeleteTriggerRef}
                                type="button"
                                aria-expanded={bulkDeleteMenuOpen}
                                aria-controls="bulk-delete-menu"
                                onClick={() => {
                                    if (bulkDeleteMenuOpen) {
                                        setBulkDeleteMenuOpen(false);
                                        return;
                                    }
                                    setTaskPendingDelete(null);
                                    deleteTriggerRef.current = null;
                                    setDeleteMenuPosition(null);
                                    setBulkDeleteMenuOpen(true);
                                }}
                            >
                                Delete selected
                            </button>
                        </div>
                    )}
                    {/* Allow users to select all active tasks currently visible in this list. */}
                    {!showArchivedTasks && (
                        <label>
                            <input
                                type="checkbox"
                                checked={areAllActiveTasksSelected}
                                onChange={handleSelectAllTasks}
                                aria-label="Select all active tasks"
                            />{' '}
                            Select all active tasks
                        </label>
                    )}
                    {/* Each section group gets its own heading and table. */}
                    {groupedTasks.map((group) => (
                        <TaskSectionScroller key={group.id}>
                            <section className="task-section-group">
                                <div className="task-section-content">
                                    <h2 className="task-section-header">
                                        {group.name} ({group.tasks.length})
                                    </h2>
                                    <table className="task-list-table">
                                    <thead>
                                        <tr>
                                            {!showArchivedTasks && <th>Select</th>}
                                            <th>Task</th>
                                            {!projectId && <th>Project</th>}
                                            <th>Priority</th>
                                            <th>Status</th>
                                            <th>Assignee</th>
                                            <th>Start Date</th>
                                            <th>Due Date</th>
                                            <th>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {group.tasks.map((task) => (
                                            <tr key={task.id}>
                                                {/* Each active task has its own checkbox for individual selection. */}
                                                {!showArchivedTasks && (
                                                    <td>
                                                        <input
                                                            type="checkbox"
                                                            checked={selectedTaskIds.has(task.id)}
                                                            onChange={() =>
                                                                handleTaskSelection(task.id)
                                                            }
                                                            aria-label={`Select ${task.title}`}
                                                        />
                                                    </td>
                                                )}
                                                <td>
                                                    {/* Display the task title and description. */}
                                                    <strong>{task.title}</strong>
                                                    {blockedTaskIds.has(task.id) && (
                                                        <span
                                                            className="task-blocked-indicator"
                                                            role="img"
                                                            aria-label="Blocked by another tasks"
                                                            title="Blocked by another tasks"
                                                        >
                                                            ⛔
                                                        </span>
                                                    )}
                                                    {task.description && <p>{task.description}</p>}

                                                    {/* Find and display the tags assigned to this task. */}
                                                    <div className="task-tags">
                                                        {isLoadingTags || isLoadingTaskTagAssignments
                                                            ? 'Loading tags...'
                                                            : tagLoadError || taskTagAssignmentsError
                                                              ? 'Tags unavailable'
                                                              : taskTagAssignments
                                                            .filter((assignment) => 
                                                                assignment.task_id === task.id)
                                                            .map((assignment) => {
                                                                const tag = tags.find((item) => 
                                                                    item.id === assignment.tag_id);

                                                                if (!tag) return null;

                                                                return (
                                                                    <span key={tag.id} className="task-tag"
                                                                        style={{
                                                                            backgroundColor: tag.color 
                                                                            ?? '#e5e7eb',
                                                                            color: getContrastingTextColor(
                                                                                tag.color ?? '#e5e7eb'
                                                                            )
                                                                        }}>
                                                                        {tag.name}
                                                                    </span>
                                                                )
                                                            })}
                                                    </div>
                                                </td>
                                                {!projectId && (
                                                    <td>
                                                        {task.project_id
                                                            ? (projectNames.get(task.project_id) ??
                                                              'Unknown project')
                                                            : 'No project'}
                                                    </td>
                                                )}
                                                <td>
                                                    {/* Controlled inputs reflect shared state. 
                                                        Successful saves dispatch updated records, 
                                                        which changes these values. */}
                                                    <select
                                                        id={`task-priority-${task.id}`}
                                                        name={`task-priority-${task.id}`}
                                                        aria-label={`Priority for ${task.title}`}
                                                        value={task.priority}
                                                        onChange={(e) =>
                                                            handlePriorityChange(
                                                                task,
                                                                e.target.value as TaskPriority
                                                            )
                                                        }
                                                        disabled={
                                                            showArchivedTasks ||
                                                            savingTaskIds.has(task.id)
                                                        }
                                                    >
                                                        <option value="Low">Low</option>
                                                        <option value="Medium">Medium</option>
                                                        <option value="High">High</option>
                                                        <option value="Urgent">Urgent</option>
                                                    </select>
                                                </td>
                                                <td>
                                                    <select
                                                        id={`task-status-${task.id}`}
                                                        name={`task-status-${task.id}`}
                                                        aria-label={`Status for ${task.title}`}
                                                        value={task.status}
                                                        onChange={(e) =>
                                                            handleStatusChange(
                                                                task,
                                                                e.target.value as TaskStatus
                                                            )
                                                        }
                                                        disabled={
                                                            showArchivedTasks ||
                                                            savingTaskIds.has(task.id)
                                                        }
                                                    >
                                                        <option value="Backlog">Backlog</option>
                                                        <option value="To Do">To Do</option>
                                                        <option value="In Progress">
                                                            In Progress
                                                        </option>
                                                        <option value="In Review">In Review</option>
                                                        <option value="Done">Done</option>
                                                    </select>
                                                </td>
                                                <td>
                                                    {/* Keep rows visually stable while assignee profiles 
                                                        load. */}
                                                    {isLoadingUsers
                                                        ? '—'
                                                        : userLoadError
                                                          ? 'Unable to load users'
                                                          : task.assignee_id
                                                            ? (userNames.get(task.assignee_id) ??
                                                              'Unknown user')
                                                            : 'Unassigned'}
                                                </td>
                                                <td>{formatDateOnly(task.start_date)}</td>
                                                <td>
                                                    {/* Display an overdue label beside overdue task 
                                                        dates. */}
                                                    {isTaskOverdue(task) ? (
                                                        <div className="task-overdue-indicator">
                                                            <span>{formatDateOnly(task.due_date)}</span>
                                                        </div>
                                                    ) : (
                                                        formatDateOnly(task.due_date)
                                                    )}
                                                </td>
                                                <td className="task-actions-cell">
                                                    {/* Archived tasks can only be restored. Active tasks 
                                                        expose edit, duplicate, archive, and confirmed-delete 
                                                        actions. */}
                                                    {showArchivedTasks ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleRestore(task)}
                                                        >
                                                            Restore
                                                        </button>
                                                    ) : (
                                                        <div>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleEdit(task)}
                                                            >
                                                                Edit
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    handleDuplicate(task)
                                                                }
                                                            >
                                                                Duplicate
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleArchive(task)}
                                                            >
                                                                Archive
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="task-delete-trigger"
                                                                aria-expanded={
                                                                    taskPendingDelete === task.id
                                                                }
                                                                aria-controls={`delete-menu-${task.id}`}
                                                                onClick={(e) => {
                                                                    if (
                                                                        taskPendingDelete ===
                                                                        task.id
                                                                    ) {
                                                                        setTaskPendingDelete(null);
                                                                        return;
                                                                    }
                                                                    deleteTriggerRef.current =
                                                                        e.currentTarget;
                                                                    setBulkDeleteMenuOpen(false);
                                                                    setDeleteMenuPosition(null);
                                                                    setTaskPendingDelete(task.id);
                                                                }}
                                                            >
                                                                Delete
                                                            </button>
                                                        </div>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                    </table>
                                </div>
                            </section>
                        </TaskSectionScroller>
                    ))}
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
            {taskPendingDelete &&
                deleteMenuPosition &&
                // Do not render confirmation for a task that is no longer in the active list.
                activeTasks.some((task) => task.id === taskPendingDelete) &&
                createPortal(
                    // A portal avoids clipping the popup inside the horizontally scrolling table.
                    <div
                        id={`delete-menu-${taskPendingDelete}`}
                        ref={deleteMenuRef}
                        className="dropdown-menu task-delete-menu"
                        role="group"
                        aria-label={`Delete options for ${
                            activeTasks.find((task) => task.id === taskPendingDelete)?.title ??
                            'task'
                        }`}
                        style={{
                            position: 'fixed',
                            top: deleteMenuPosition.top,
                            left: deleteMenuPosition.left,
                            right: 'auto'
                        }}
                    >
                        {pendingDeleteDependents.length > 0 && (
                            <div className="delete-dependency-warning" role="alert">
                                <strong>This task is required by:</strong>
                                <ul>
                                    {pendingDeleteDependents.map((dependentTask) => (
                                        <li key={dependentTask.id}>
                                            {dependentTask.title}
                                        </li>
                                    ))}
                                </ul>
                                <p>
                                    Deleting this task may affect the tasks listed above.
                                    Their dependency records will be preserved.
                                </p>
                            </div>
                        )}
                        <button
                            type="button"
                            className="dropdown-item delete-menu-confirm"
                            onClick={() => {
                                // Resolve the current task from state at click time; only invoke
                                // deletion if it still exists in the active list.
                                const task = activeTasks.find(
                                    (activeTask) => activeTask.id === taskPendingDelete
                                );
                                if (task) void handleDelete(task);
                            }}
                        >
                            Confirm Delete
                        </button>
                        <button
                            type="button"
                            className="dropdown-item"
                            onClick={() => setTaskPendingDelete(null)}
                        >
                            Cancel
                        </button>
                    </div>,
                    document.body,
                )}
            {bulkDeleteMenuOpen && deleteMenuPosition && selectedActiveTasks.length > 0 &&
                createPortal(
                    <div
                        id="bulk-delete-menu"
                        ref={deleteMenuRef}
                        className="dropdown-menu task-delete-menu"
                        role="group"
                        aria-label="Delete selected tasks"
                        style={{
                            position: 'fixed',
                            top: deleteMenuPosition.top,
                            left: deleteMenuPosition.left,
                            right: 'auto'
                        }}
                    >
                        {bulkDeleteDependents.length > 0 && (
                            <div className="delete-dependency-warning" role="alert">
                                <strong>Other tasks depend on the selected tasks:</strong>

                                <ul>
                                    {bulkDeleteDependents.map((dependentTask) => (
                                        <li key={dependentTask.id}>
                                            {dependentTask.title}
                                        </li>
                                    ))}
                                </ul>

                                <p>
                                    Deleting the selected tasks may affect the tasks listed above.
                                    Their dependency records will be preserved.
                                </p>
                            </div>
                        )}
                        <button
                            type="button"
                            className="dropdown-item delete-menu-confirm"
                            onClick={() => void handleBulkDelete()}
                        >
                            Delete {selectedActiveTasks.length}{' '}
                            {selectedActiveTasks.length === 1 ? 'task' : 'tasks'}
                        </button>
                        <button
                            type="button"
                            className="dropdown-item"
                            onClick={() => setBulkDeleteMenuOpen(false)}
                        >
                            Cancel
                        </button>
                    </div>,
                    document.body,
                )}
        </div>
    )
}