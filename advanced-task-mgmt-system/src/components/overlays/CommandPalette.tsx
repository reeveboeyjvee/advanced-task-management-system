import { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router';
import TaskDialog from '../tasks/TaskDialog';
import { useTaskState, useDependencyState } from '../../state/StateContext';
import { useTasks } from '../../hooks/useTasks';
import { useToast } from '../../state/ToastContext';
import type { Task } from '../../types/task';
import '../../styles/CommandPalette.css';

// Store the information needed to display and identify each command.
interface Command {
    id: string;
    label: string;
    description: string;
    keywords: string[];
    category: 'Navigation' | 'Tasks';
    action: string;
    path?: string;
}

// Define the available navigation commands.
const navigationCommands: Command[] = [
    {
        id: 'dashboard',
        label: 'Go to Dashboard',
        description: 'Open the Dashboard page.',
        keywords: ['home', 'overview'],
        category: 'Navigation',
        action: 'navigate',
        path: '/',
    },
    {
        id: 'list',
        label: 'Go to List',
        description: 'Open the List View.',
        keywords: ['tasks', 'list view'],
        category: 'Navigation',
        action: 'navigate',
        path: '/tasks',
    },
    {
        id: 'board',
        label: 'Go to Board',
        description: 'Open the Board View.',
        keywords: ['kanban', 'board view'],
        category: 'Navigation',
        action: 'navigate',
        path: '/board',
    },
    {
        id: 'calendar',
        label: 'Go to Calendar',
        description: 'Open the Calendar View.',
        keywords: ['dates', 'schedule'],
        category: 'Navigation',
        action: 'navigate',
        path: '/calendar',
    },
    {
        id: 'timeline',
        label: 'Go to Timeline',
        description: 'Open the Timeline View.',
        keywords: ['gantt', 'schedule'],
        category: 'Navigation',
        action: 'navigate',
        path: '/timeline',
    },
    {
        id: 'projects',
        label: 'Go to Projects',
        description: 'Open the Projects page.',
        keywords: ['project management'],
        category: 'Navigation',
        action: 'navigate',
        path: '/projects',
    },
    {
        id: 'team',
        label: 'Go to Team',
        description: 'Open the Team page.',
        keywords: ['users', 'members'],
        category: 'Navigation',
        action: 'navigate',
        path: '/team',
    },
    {
        id: 'audit-history',
        label: 'Go to Audit History',
        description: 'View the history of recorded application changes.',
        keywords: ['audit', 'activity', 'logs', 'history', 'changes'],
        category: 'Navigation',
        action: 'navigate',
        path: '/history',
    },
];

// Define the available task operation commands.
const taskOperationCommands: Command[] = [
    {
        id: 'create-task',
        label: 'Create Task',
        description: 'Create a new task.',
        keywords: ['add', 'new'],
        category: 'Tasks',
        action: 'create-task',
    },
    {
        id: 'edit-task',
        label: 'Edit Task',
        description: 'Edit an existing task.',
        keywords: ['update', 'modify'],
        category: 'Tasks',
        action: 'edit-task',
    },
    {
        id: 'duplicate-task',
        label: 'Duplicate Task',
        description: 'Create a copy of an existing task.',
        keywords: ['copy', 'clone'],
        category: 'Tasks',
        action: 'duplicate-task',
    },
    {
        id: 'archive-task',
        label: 'Archive Task',
        description: 'Archive an existing task.',
        keywords: ['hide', 'store'],
        category: 'Tasks',
        action: 'archive-task',
    },
    {
        id: 'restore-task',
        label: 'Restore Archived Task',
        description: 'Restore an archived task.',
        keywords: ['unarchive', 'recover'],
        category: 'Tasks',
        action: 'restore-task',
    },
    {
        id: 'delete-task',
        label: 'Delete Task',
        description: 'Delete an existing task.',
        keywords: ['remove', 'trash'],
        category: 'Tasks',
        action: 'delete-task',
    },
];

// Combine navigation and task commands for searching and displaying.
const commands = [...navigationCommands, ...taskOperationCommands];

type TaskAction = 'edit-task' | 'duplicate-task' | 'archive-task' | 'restore-task' | 'delete-task';

// Check whether a command action belongs to the supported task operations.
function isTaskAction(action: string): action is TaskAction {
    return ['edit-task', 'duplicate-task', 'archive-task', 'restore-task', 'delete-task'].includes(
        action,
    );
}

export default function CommandPalette() {
    // Provides navigation to the different application pages.
    const navigate = useNavigate();

    // Retrieve shared task, dependencies, loading, error and refresh records.
    const { tasks } = useTaskState();
    const {
        dependencies: taskDependencies,
        isLoadingDependencies,
        dependencyError,
        refreshDependencies,
    } = useDependencyState();

    // Reuse the existing task operations and their feedback behaviour.
    const { duplicateTask, archiveTask, restoreArchivedTask, removeTask } = useTasks();

    // Provides feedback when dependency information cannot be loaded.
    const { showToast } = useToast();

    // Controls whether the command palette is visible.
    const [isOpen, setIsOpen] = useState(false);

    // Store the text entered when searching for commands.
    const [searchQuery, setSearchQuery] = useState('');

    // Store the currently highlighted command index.
    const [selectedIndex, setSelectedIndex] = useState(0);

    // Controls whether the task dialog is displayed.
    const [isTaskDialogOpen, setIsTaskDialogOpen] = useState(false);

    // Store the task being edited in the task dialog.
    const [taskToEdit, setTaskToEdit] = useState<Task | null>(null);

    // Store the task operation waiting for a task selection.
    const [taskSelectionAction, setTaskSelectionAction] = useState<TaskAction | null>(null);

    // Store the currently highlighted task index.
    const [selectedTaskIndex, setSelectedTaskIndex] = useState(0);

    // Reference the command or task list for automatic scrolling.
    const commandListRef = useRef<HTMLDivElement>(null);

    // Reference the command palette dialog for keyboard focus management.
    const commandPaletteRef = useRef<HTMLDivElement>(null);

    // Remember the element that had focus before the palette opened.
    const returnFocusRef = useRef<HTMLElement | null>(null);

    // Store the task waiting for deletion confirmation.
    const [taskPendingDelete, setTaskPendingDelete] = useState<Task | null>(null);

    // Prevent repeated execution while a task operation is still running.
    const [isExecuting, setIsExecuting] = useState(false);

    // Filter commands according to the user's search text.
    const filteredCommands = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();

        if (!query) return commands;

        return commands.filter(
            (command) =>
                command.label.toLowerCase().includes(query) ||
                command.description.toLowerCase().includes(query) ||
                command.keywords.some((keyword) => keyword.toLowerCase().includes(query)),
        );
    }, [searchQuery]);

    // Retrieve tasks suitable for the selected operation.
    const selectableTasks = useMemo(() => {
        if (!taskSelectionAction) return [];

        // Restore commands display archived tasks.
        // Other operations display active tasks.
        return tasks.filter(
            (task) =>
                task.parent_task_id === null &&
                task.deleted_at === null &&
                (taskSelectionAction === 'restore-task'
                    ? task.archived_at !== null
                    : task.archived_at === null),
        );
    }, [tasks, taskSelectionAction]);

    // Find tasks that depend on the task waiting for deletion.
    const deleteDependents = useMemo(() => {
        if (!taskPendingDelete) return [];

        // A dependency points to the required task through depends_on_task_id.
        const dependentTaskIds = taskDependencies
            .filter((dependency) => dependency.depends_on_task_id === taskPendingDelete.id)
            .map((dependency) => dependency.task_id);

        return tasks.filter((task) => dependentTaskIds.includes(task.id));
    }, [taskPendingDelete, taskDependencies, tasks]);

    // Reset the command palette and task selection states.
    const closePalette = useCallback(() => {
        setIsOpen(false);
        setSearchQuery('');
        setSelectedIndex(0);
        setSelectedTaskIndex(0);
        setTaskSelectionAction(null);
        setTaskPendingDelete(null);
    }, []);

    // Keep keyboard focus inside the command palette while it is open.
    useEffect(() => {
        if (!isOpen) {
            // Return focus to the original element after the dialogs are closed.
            if (!isTaskDialogOpen && returnFocusRef.current) {
                returnFocusRef.current.focus();
                returnFocusRef.current = null;
            }

            return;
        }

        const dialogElement = commandPaletteRef.current;

        if (!dialogElement) return;

        const dialog: HTMLDivElement = dialogElement;

        if (!dialog) return;

        // Find visible and enabled controls that can receive keyboard focus.
        const getFocusableElements = () =>
            Array.from(
                dialog.querySelectorAll<HTMLElement>(
                    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
                ),
            ).filter((element) => element.getClientRects().length > 0);

        // Focus the search input or the first available control.
        const focusFirstElement = () => {
            const autofocusElement = dialog.querySelector<HTMLElement>('[autofocus]');
            const firstElement = getFocusableElements()[0];

            if (autofocusElement && autofocusElement.getClientRects().length > 0) {
                autofocusElement.focus();
            } else {
                (firstElement ?? dialog).focus();
            }
        };

        focusFirstElement();

        // Keep Tab and Shift + Tab navigation within the dialog.
        function handleTabKeyDown(e: KeyboardEvent) {
            if (e.key !== 'Tab') return;

            const focusableElements = getFocusableElements();

            if (focusableElements.length === 0) {
                e.preventDefault();
                dialog.focus();
                return;
            }

            const firstElement = focusableElements[0];
            const lastElement = focusableElements[focusableElements.length - 1];
            const activeElement = document.activeElement;

            // Move backwards to the last control when Shift + Tab reaches the beginning.
            if (
                e.shiftKey &&
                (activeElement === firstElement || !dialog.contains(activeElement))
            ) {
                e.preventDefault();
                lastElement.focus();
            }
            // Move forwards to the first control when Tab reaches the end.
            else if (
                !e.shiftKey &&
                (activeElement === lastElement ||
                    activeElement === dialog ||
                    !dialog.contains(activeElement))
            ) {
                e.preventDefault();
                firstElement.focus();
            }
        }

        // Redirect programmatic focus back into the dialog if it escapes.
        function handleFocusIn(e: FocusEvent) {
            if (e.target instanceof Node && !dialog.contains(e.target)) {
                focusFirstElement();
            }
        }

        document.addEventListener('keydown', handleTabKeyDown, true);
        document.addEventListener('focusin', handleFocusIn);

        return () => {
            document.removeEventListener('keydown', handleTabKeyDown, true);
            document.removeEventListener('focusin', handleFocusIn);
        };
    }, [isOpen, isTaskDialogOpen, taskSelectionAction, taskPendingDelete]);

    // Keep the selected indexes within the current result lists.
    // The available commands or tasks can change when the user searches or
    // when task records are updated, so the previously selected index may
    // no longer point to an existing item. These values safely adjust the
    // displayed selection without requiring another state update or effect.
    const currentSelectedIndex = Math.min(selectedIndex, Math.max(0, filteredCommands.length - 1));
    const currentSelectedTaskIndex = Math.min(
        selectedTaskIndex,
        Math.max(0, selectableTasks.length - 1),
    );

    // Keep the highlighted command or task visible during keyboard navigation.
    useEffect(() => {
        if (!isOpen || taskPendingDelete) return;

        const selectedItem = commandListRef.current?.querySelector('.command-item.selected');

        if (selectedItem && typeof selectedItem.scrollIntoView === 'function') {
            selectedItem.scrollIntoView({
                block: 'nearest',
                behavior: 'auto',
            });
        }
    }, [
        isOpen,
        taskSelectionAction,
        taskPendingDelete,
        currentSelectedIndex,
        currentSelectedTaskIndex,
        filteredCommands,
        selectableTasks,
    ]);

    // Execute the selected operation using the existing task functions.
    const executeTaskAction = useCallback(
        async (task: Task) => {
            // Check that the task still exists in the available selection list.
            // This prevents an outdated selection from operating on an unavailable task.
            const currentTask = selectableTasks.find((item) => item.id === task.id);

            if (!currentTask || isExecuting) return;

            // Deletion requires a separate confirmation before removeTask is called.
            if (taskSelectionAction === 'delete-task') {
                setTaskPendingDelete(currentTask);
                return;
            }

            setIsExecuting(true);

            try {
                switch (taskSelectionAction) {
                    case 'edit-task':
                        // Open the existing task dialog with the selected task's details.
                        setTaskToEdit(currentTask);
                        setIsTaskDialogOpen(true);
                        closePalette();
                        break;
                    case 'duplicate-task': {
                        const success = await duplicateTask(currentTask);
                        if (success) closePalette();
                        break;
                    }
                    case 'archive-task': {
                        const success = await archiveTask(currentTask.id);
                        if (success) closePalette();
                        break;
                    }
                    case 'restore-task': {
                        const success = await restoreArchivedTask(currentTask.id);
                        if (success) closePalette();
                        break;
                    }
                }
            } finally {
                setIsExecuting(false);
            }
        },
        [
            selectableTasks,
            isExecuting,
            taskSelectionAction,
            duplicateTask,
            archiveTask,
            restoreArchivedTask,
            closePalette,
        ],
    );

    // Delete the selected task only after the user confirms the operation.
    const confirmDeleteTask = useCallback(async () => {
        if (!taskPendingDelete || isExecuting || isLoadingDependencies || dependencyError) {
            return;
        }

        // Verify that the task is still active and available before deleting it.
        const currentTask = tasks.find(
            (task) =>
                task.id === taskPendingDelete.id &&
                task.parent_task_id === null &&
                task.archived_at === null &&
                task.deleted_at === null,
        );

        if (!currentTask) {
            showToast('This task is no longer available for deletion.', 'error');
            setTaskPendingDelete(null);
            return;
        }

        setIsExecuting(true);

        try {
            // removeTask handles soft deletion, shared state updates and the Undo toast.
            const success = await removeTask(currentTask.id);

            // Keep the confirmation open if the operation fails.
            if (success) {
                closePalette();
            }
        } finally {
            setIsExecuting(false);
        }
    }, [
        taskPendingDelete,
        isExecuting,
        isLoadingDependencies,
        dependencyError,
        tasks,
        showToast,
        removeTask,
        closePalette,
    ]);

    // Handle keyboard navigation and command execution.
    useEffect(() => {
        function handleCommandKeyDown(e: KeyboardEvent) {
            if (!isOpen) return;

            // Handle keyboard selection when choosing a task.
            if (taskSelectionAction && !taskPendingDelete) {
                // Allow focused buttons to handle their own Enter key activation.
                // This ensures Back to Commands works when reached using Tab.
                if (
                    e.key === 'Enter' &&
                    e.target instanceof HTMLButtonElement
                ) {
                    return;
                }

                if (e.key === 'ArrowUp' && selectableTasks.length > 0) {
                    e.preventDefault();
                    setSelectedTaskIndex((currentIndex) => {
                        // Use a valid index in case the available task list has changed.
                        const safeIndex = Math.min(currentIndex, selectableTasks.length - 1);
                        return safeIndex > 0 ? safeIndex - 1 : selectableTasks.length - 1;
                    });
                }

                if (e.key === 'ArrowDown' && selectableTasks.length > 0) {
                    e.preventDefault();
                    setSelectedTaskIndex((currentIndex) => {
                        // Keep keyboard navigation within the currently available tasks.
                        const safeIndex = Math.min(currentIndex, selectableTasks.length - 1);
                        return safeIndex < selectableTasks.length - 1 ? safeIndex + 1 : 0;
                    });
                }

                if (e.key === 'Enter') {
                    e.preventDefault();
                    // Use the adjusted index so Enter cannot select an outdated task.
                    const selectedTask = selectableTasks[currentSelectedTaskIndex];
                    if (selectedTask) {
                        executeTaskAction(selectedTask);
                    }
                }

                return;
            }

            // Do not navigate the command list when there are no matching results.
            if (filteredCommands.length === 0 || taskPendingDelete) return;

            if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIndex((currentIndex) => {
                    const safeIndex = Math.min(currentIndex, filteredCommands.length - 1);
                    return safeIndex > 0 ? safeIndex - 1 : filteredCommands.length - 1;
                });
            }

            if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIndex((currentIndex) => {
                    const safeIndex = Math.min(currentIndex, filteredCommands.length - 1);
                    return safeIndex < filteredCommands.length - 1 ? safeIndex + 1 : 0;
                });
            }

            // Execute the highlighted command when Enter is pressed.
            if (e.key === 'Enter') {
                e.preventDefault();
                // Use the adjusted index to avoid selecting a command that no longer exists.
                const selectedCommand = filteredCommands[currentSelectedIndex];
                if (!selectedCommand) return;

                // Navigate only when the selected command has a valid destination.
                if (selectedCommand.action === 'navigate' && selectedCommand.path) {
                    navigate(selectedCommand.path);
                    closePalette();
                }
                // Open the task dialog to create a new task.
                else if (selectedCommand.action === 'create-task') {
                    setTaskToEdit(null);
                    setIsTaskDialogOpen(true);
                    closePalette();
                }
                // Display suitable tasks for the selected task operation.
                else if (isTaskAction(selectedCommand.action)) {
                    setTaskSelectionAction(selectedCommand.action);
                    setSelectedTaskIndex(0);
                    setSearchQuery('');
                    setSelectedIndex(0);
                    setTaskPendingDelete(null);
                }
            }
        }

        window.addEventListener('keydown', handleCommandKeyDown);

        return () => {
            window.removeEventListener('keydown', handleCommandKeyDown);
        };
    }, [
        isOpen,
        taskPendingDelete,
        taskSelectionAction,
        selectableTasks,
        filteredCommands,
        navigate,
        executeTaskAction,
        closePalette,
        currentSelectedTaskIndex,
        currentSelectedIndex,
    ]);

    // Listen for shortcuts to open and close the command palette.
    useEffect(() => {
        function handleKeyDown(e: KeyboardEvent) {
            // Open the command palette with Ctrl + K.
            if (e.ctrlKey && e.key.toLowerCase() === 'k' && !isTaskDialogOpen) {
                e.preventDefault();

                if (!isOpen) {
                    const activeElement = document.activeElement;
                    returnFocusRef.current =
                        activeElement instanceof HTMLElement ? activeElement : null;
                }

                setIsOpen(true);
                setSearchQuery('');
                setSelectedIndex(0);
                setSelectedTaskIndex(0);
                setTaskSelectionAction(null);
                setTaskPendingDelete(null);
            }

            // Close the command palette when Escape is pressed.
            if (e.key === 'Escape' && isOpen) {
                closePalette();
            }
        }

        window.addEventListener('keydown', handleKeyDown);

        return () => {
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen, isTaskDialogOpen, closePalette]);

    // Hide the component when neither the palette nor task dialog is open.
    if (!isOpen && !isTaskDialogOpen) return null;

    return (
        <div>
            {isOpen && (
                <div
                    className="command-palette-overlay"
                    onClick={(e) => {
                        // Close the palette only when the user clicks outside its content.
                        if (e.target === e.currentTarget) closePalette();
                    }}
                >
                    <div
                        ref={commandPaletteRef}
                        className="command-palette"
                        role="dialog"
                        aria-modal="true"
                        aria-label="Command palette"
                        tabIndex={-1}
                    >
                        {taskPendingDelete ? (
                            <div className="command-palette-content">
                                <div className="command-palette-header">
                                    <div>
                                        <h2>Confirm Task Deletion</h2>
                                        <p>
                                            Are you sure you want to delete
                                            {' "'}
                                            {taskPendingDelete.title}
                                            {'"'}?
                                        </p>
                                    </div>
                                </div>
                                {isLoadingDependencies ? (
                                    <p className="command-empty-state">
                                        Checking task dependencies...
                                    </p>
                                ) : dependencyError ? (
                                    <div className="command-empty-state" role="alert">
                                        <p>{dependencyError}</p>
                                        <button
                                            type="button"
                                            className="command-back-button"
                                            onClick={() => refreshDependencies()}
                                        >
                                            Try Again
                                        </button>
                                    </div>
                                ) : (
                                    <div className="command-list" ref={commandListRef}>
                                        {deleteDependents.length > 0 && (
                                            <div className="delete-dependency-warning" role="alert">
                                                <strong>This task is required by:</strong>
                                                <ul>
                                                    {deleteDependents.map((dependentTask) => (
                                                        <li key={dependentTask.id}>
                                                            {dependentTask.title}
                                                        </li>
                                                    ))}
                                                </ul>
                                                <p>
                                                    Deleting this task may affect the tasks listed
                                                    above. Their dependency records will be
                                                    preserved.
                                                </p>
                                            </div>
                                        )}
                                        {deleteDependents.length === 0 && (
                                            <p className="command-empty-state">
                                                No dependent tasks were found.
                                            </p>
                                        )}
                                    </div>
                                )}
                                <div className="command-palette-header command-delete-actions">
                                    <button
                                        type="button"
                                        className="command-back-button command-cancel-button"
                                        onClick={() => setTaskPendingDelete(null)}
                                        disabled={isExecuting}
                                        autoFocus
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="button"
                                        className="command-back-button command-delete-button"
                                        onClick={confirmDeleteTask}
                                        disabled={
                                            isExecuting ||
                                            isLoadingDependencies ||
                                            dependencyError !== null
                                        }
                                    >
                                        {isExecuting ? 'Deleting...' : 'Delete'}
                                    </button>
                                </div>
                            </div>
                        ) : taskSelectionAction ? (
                            <div className="command-palette-content">
                                <div className="command-palette-header">
                                    <div>
                                        <h2>
                                            {
                                                taskOperationCommands.find(
                                                    (command) =>
                                                        command.action === taskSelectionAction,
                                                )?.label
                                            }
                                        </h2>
                                        <p>Select a task to continue.</p>
                                    </div>
                                    <button
                                        type="button"
                                        className="command-back-button"
                                        onClick={() => {
                                            setTaskSelectionAction(null);
                                            setSelectedTaskIndex(0);
                                        }}
                                    >
                                        Back to Commands
                                    </button>
                                </div>
                                <div className="command-list" ref={commandListRef}>
                                    {selectableTasks.length > 0 ? (
                                        selectableTasks.map((task, index) => (
                                            <button
                                                type="button"
                                                key={task.id}
                                                className={`command-item ${
                                                    currentSelectedTaskIndex === index
                                                        ? 'selected'
                                                        : ''
                                                }`}
                                                aria-pressed={currentSelectedTaskIndex === index}
                                                disabled={isExecuting}
                                                onMouseEnter={() => setSelectedTaskIndex(index)}
                                                onClick={() => {
                                                    setSelectedTaskIndex(index);
                                                    executeTaskAction(task);
                                                }}
                                                style={{
                                                    width: '100%',
                                                    textAlign: 'left',
                                                    border: 0,
                                                    font: 'inherit',
                                                    color: 'inherit',
                                                    cursor: 'pointer',
                                                }}
                                            >
                                                <div className="command-item-details">
                                                    <strong>{task.title}</strong>
                                                    <p>
                                                        {task.status} · {task.priority}
                                                    </p>
                                                </div>
                                            </button>
                                        ))
                                    ) : (
                                        <p className="command-empty-state">
                                            No available tasks found.
                                        </p>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div className="command-palette-content">
                                <div className="command-search-wrapper">
                                    <input
                                        className="command-search-input"
                                        type="text"
                                        id="command-search"
                                        name="command-search"
                                        value={searchQuery}
                                        onChange={(e) => {
                                            setSearchQuery(e.target.value);
                                            setSelectedIndex(0);
                                        }}
                                        placeholder="Search commands..."
                                        aria-label="Search commands"
                                        autoFocus
                                    />
                                </div>
                                <div className="command-list" ref={commandListRef}>
                                    {filteredCommands.length > 0 ? (
                                        filteredCommands.map((command, index) => (
                                            <button
                                                type="button"
                                                key={command.id}
                                                className={`command-item ${
                                                    currentSelectedIndex === index ? 'selected' : ''
                                                }`}
                                                aria-pressed={currentSelectedIndex === index}
                                                onMouseEnter={() => setSelectedIndex(index)}
                                                onClick={() => setSelectedIndex(index)}
                                                style={{
                                                    width: '100%',
                                                    textAlign: 'left',
                                                    border: 0,
                                                    font: 'inherit',
                                                    color: 'inherit',
                                                    cursor: 'pointer',
                                                }}
                                            >
                                                <div className="command-item-details">
                                                    <strong>{command.label}</strong>
                                                    <p>{command.description}</p>
                                                </div>
                                                <span className="command-category">
                                                    {command.category}
                                                </span>
                                            </button>
                                        ))
                                    ) : (
                                        <p className="command-empty-state">No commands found.</p>
                                    )}
                                </div>
                            </div>
                        )}
                        <div className="command-palette-footer">
                            <span>↑↓ Navigate</span>
                            <span>↵ Select</span>
                            <span>Esc Close</span>
                        </div>
                    </div>
                </div>
            )}

            {isTaskDialogOpen && (
                <TaskDialog
                    task={taskToEdit}
                    onClose={() => {
                        setIsTaskDialogOpen(false);
                        setTaskToEdit(null);
                    }}
                />
            )}
        </div>
    );
}
