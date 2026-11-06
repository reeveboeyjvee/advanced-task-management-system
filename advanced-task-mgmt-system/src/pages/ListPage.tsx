import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router';
import type { Task, TaskPriority, TaskStatus } from '../types/task';
import { useAppState } from '../state/StateContext';
import { useTasks } from '../hooks/useTasks';
import TaskDialog from '../components/tasks/TaskDialog';
import { getUsers } from '../api/userApi';
import type { UserProfile } from '../types/user';

// Display dates in a readable format without changing the date stored in the database
function formatDate(date: string | null): string {
    if (!date) return 'Not set';

    return new Date(`${date}T00:00:00`).toLocaleDateString();
}

export default function ListPage() {
    const [searchParams] = useSearchParams();
    const projectId = searchParams.get('projectId');

    // Retrieve shared tasks, projects and loading information from StateContext
    const { tasks, projects, sections, isLoading, error } = useAppState();

    // Get the task operation used to delete tasks from Supabase
    const { editTask, removeTask, duplicateTask, archiveTask, restoreArchivedTask } = useTasks();

    // Control whether the task dialog is displayed and which task is being edited
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);

    // Track whether the user is viewing active or archived tasks.
    const [showArchivedTasks, setShowArchivedTasks] = useState(false);

    // Track which task is currently being updated independently
    const [savingTaskIds, setSavingTaskIds] = useState<Set<string>>(() => new Set());

    // Track which task's delete confirmation menu is open.
    const [taskPendingDelete, setTaskPendingDelete] = useState<string | null>(null);
    const [deleteMenuPosition, setDeleteMenuPosition] = useState<{
        top: number;
        left: number;
    } | null>(null);
    const deleteTriggerRef = useRef<HTMLButtonElement | null>(null);
    const deleteMenuRef = useRef<HTMLDivElement | null>(null);

    // Store registered user profiles for displaying task assignees.
    const [users, setUsers] = useState<UserProfile[]>([]);
    const [isLoadingUsers, setIsLoadingUsers] = useState<boolean>(true);
    const [userLoadError, setUserLoadError] = useState<string | null>(null);

    // Create a lookup map so each task can display its project name using project_id
    const projectNames = useMemo(() => {
        return new Map(projects.map((project) => [project.id, project.name]));
    }, [projects]);

    // Match each user ID with their name for displaying task assignees.
    const userNames = useMemo(() => {
        return new Map(users.map((user) => [user.id, user.name]));
    }, [users]);

    // Show active tasks from the selected project, or all projects when no project is selected.
    const activeTasks = useMemo(() => {
        return tasks.filter(
            (task) => task.archived_at === null && (!projectId || task.project_id === projectId),
        );
    }, [tasks, projectId]);

    // Show archived tasks from the selected project, or all projects when no project is selected.
    const archivedTasks = useMemo(() => {
        return tasks.filter(
            (task) => task.archived_at !== null && (!projectId || task.project_id === projectId),
        );
    }, [tasks, projectId]);

    // Group active tasks by their assigned section.
    const groupedTasks = useMemo(() => {
        const sectionMap = new Map(sections.map((section) => [section.id, section]));
        const groups = new Map<
            string,
            { id: string; name: string; position: number; tasks: Task[] }
        >();

        for (const task of showArchivedTasks ? archivedTasks : activeTasks) {
            const section = task.section_id ? sectionMap.get(task.section_id) : undefined;
            const groupId = section ? section.name.trim().toLowerCase() : 'no-section';

            let group = groups.get(groupId);
            if (!group) {
                group = {
                    id: groupId,
                    name: section?.name ?? 'No Section',
                    position: section?.position ?? Number.MAX_SAFE_INTEGER,
                    tasks: [],
                };
                groups.set(groupId, group);
            }
            group.position = Math.min(group.position, section?.position ?? Number.MAX_SAFE_INTEGER);
            group.tasks.push(task);
        }

        // Keep sections in their configured order and show No Section last.
        return Array.from(groups.values()).sort(
            (a, b) => a.position - b.position || a.name.localeCompare(b.name),
        );
    }, [activeTasks, archivedTasks, sections, showArchivedTasks]);

    function updateDeleteMenuPosition() {
        const trigger = deleteTriggerRef.current;
        if (!trigger) return;

        const triggerRect = trigger.getBoundingClientRect();
        const menuWidth = 180;
        const menuHeight = deleteMenuRef.current?.offsetHeight ?? 88;
        const gap = 8;
        const edgePadding = 8;
        const left = Math.max(
            edgePadding,
            Math.min(triggerRect.right - menuWidth, window.innerWidth - menuWidth - edgePadding),
        );
        const belowTop = triggerRect.bottom + gap;
        const top =
            belowTop + menuHeight <= window.innerHeight - edgePadding
                ? belowTop
                : Math.max(edgePadding, triggerRect.top - menuHeight - gap);

        setDeleteMenuPosition({ top, left });
    }

    useEffect(() => {
        if (!taskPendingDelete) return;

        function handleOutsideClick(event: MouseEvent) {
            const target = event.target;
            if (
                target instanceof Node &&
                !deleteMenuRef.current?.contains(target) &&
                !deleteTriggerRef.current?.contains(target)
            ) {
                setTaskPendingDelete(null);
            }
        }

        function handleEscape(event: KeyboardEvent) {
            if (event.key === 'Escape') setTaskPendingDelete(null);
        }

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
    }, [taskPendingDelete]);

    useEffect(() => {
        if (taskPendingDelete) updateDeleteMenuPosition();
    }, [taskPendingDelete]);

    // Retrieve registered users when the ListPage loads.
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
        }
    }, []);

    // Open the dialog in create mode without selecting an existing task
    function handleCreate() {
        setSelectedTask(null);
        setIsDialogOpen(true);
    }

    // Open the dialog with the selected task's existing information for editing
    function handleEdit(task: Task) {
        setSelectedTask(task);
        setIsDialogOpen(true);
    }

    // Close the dialog and clear the selected task before the next operation
    function handleClose() {
        setIsDialogOpen(false);
        setSelectedTask(null);
    }

    // Delete the task after the user confirms in its row menu.
    async function handleDelete(task: Task) {
        const deleted = await removeTask(task.id);
        if (deleted) setTaskPendingDelete(null);
    }

    // Duplicate the selected task.
    async function handleDuplicate(task: Task) {
        await duplicateTask(task);
    }

    // Archive the selected task after confirmation.
    async function handleArchive(task: Task) {
        await archiveTask(task.id);
    }

    // Restore an archived task to the active task list.
    async function handleRestore(task: Task) {
        await restoreArchivedTask(task.id);
    }

    // Save a new priority immediately and prevent overlapping updates
    async function handlePriorityChange(task: Task, priority: TaskPriority) {
        if (priority === task.priority || savingTaskIds.has(task.id)) return;
        setSavingTaskIds((previous) => new Set(previous).add(task.id));
        try {
            await editTask(task.id, { priority }, { refresh: false });
        } finally {
            setSavingTaskIds((previous) => {
                const updated = new Set(previous);
                updated.delete(task.id);
                return updated;
            });
        }
    }

    // Save a new status immediately and prevent overlapping updates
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

    // Display a loading message while the application retrieves task data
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
                    {showArchivedTasks && (
                        <button
                            type="button"
                            onClick={() => {
                                setShowArchivedTasks(false);
                                setTaskPendingDelete(null);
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
                                setShowArchivedTasks(true);
                                setTaskPendingDelete(null);
                            }}
                            aria-pressed={showArchivedTasks}
                        >
                            Archived Tasks
                        </button>
                    )}
                    {!showArchivedTasks && (
                        <button type="button" onClick={handleCreate}>
                            Create Task
                        </button>
                    )}
                </div>
            </header>

            {/* Display an error if the application cannot retrieve its shared data */}
            {error && (
                <p className="list-page-error" role="alert">
                    Unable to load tasks: {error}
                </p>
            )}

            {/* Display an empty state when there are no active tasks */}
            {(showArchivedTasks ? archivedTasks : activeTasks).length === 0 ? (
                <div className="list-page-empty">
                    <p>{showArchivedTasks ? 'No archived tasks found.' : 'No tasks found.'}</p>
                    {!showArchivedTasks && (
                        <button type="button" onClick={handleCreate}>
                            Create your first task
                        </button>
                    )}
                </div>
            ) : (
                <div className="task-list-container">
                    {groupedTasks.map((group) => (
                        <section className="task-section-group" key={group.id}>
                            <div className="task-section-content">
                                <h2 className="task-section-header">
                                    {group.name} ({group.tasks.length})
                                </h2>
                                <table className="task-list-table">
                                    <thead>
                                        <tr>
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
                                                <td>
                                                    <strong>{task.title}</strong>
                                                    {task.description && <p>{task.description}</p>}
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
                                                    <select
                                                        id={`task-priority-${task.id}`}
                                                        name={`task-priority-${task.id}`}
                                                        aria-label={`Priority for ${task.title}`}
                                                        value={task.priority}
                                                        onChange={(e) =>
                                                            handlePriorityChange(
                                                                task,
                                                                e.target.value as TaskPriority,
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
                                                                e.target.value as TaskStatus,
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
                                                    {isLoadingUsers
                                                        ? 'Loading...'
                                                        : userLoadError
                                                        ? 'Unable to load users'
                                                        : task.assignee_id
                                                            ? userNames.get(task.assignee_id) ?? 'Unknown user'
                                                            : 'Unassigned'}
                                                </td>
                                                <td>{formatDate(task.start_date)}</td>
                                                <td>{formatDate(task.due_date)}</td>
                                                <td className="task-actions-cell">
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
                activeTasks.some((task) => task.id === taskPendingDelete) &&
                createPortal(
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
                            right: 'auto',
                        }}
                    >
                        <button
                            type="button"
                            className="dropdown-item delete-menu-confirm"
                            onClick={() => {
                                const task = activeTasks.find(
                                    (activeTask) => activeTask.id === taskPendingDelete,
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
                    document.body
                )}
        </div>
    )
}