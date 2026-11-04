import { useMemo, useState } from "react";
import type { Task } from "../types/task";
import { useAppState } from "../state/StateContext";
import { useTasks } from "../hooks/useTasks";
import TaskDialog from "../components/tasks/TaskDialog";

// Display dates in a readable format without changing the date stored in the database
function formatDate(date: string | null): string {
    if (!date) return "Not set";

    return new Date(`${date}T00:00:00`).toLocaleDateString();
}

export default function ListPage() {
    // Retrieve shared tasks, projects and loading information from StateContext
    const { tasks, projects, isLoading, error } = useAppState();

    // Get the task operation used to delete tasks from Supabase
    const { removeTask } = useTasks();

    // Control whether the task dialog is displayed and which task is being edited
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);

    // Create a lookup map so each task can display its project name using project_id
    const projectNames = useMemo(() => {
        return new Map(projects.map((project) => [project.id, project.name]));
    }, [projects]);

    // Hide archived tasks from the main task list while keeping them in the database
    const activeTasks = tasks.filter((task) => task.archived_at === null);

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

    // Ask for confirmation before deleting a task to prevent accidental deletion
    async function handleDelete(task: Task) {
        const confirmed = window.confirm(
            `Are you sure you want to delete "${task.title}"?`
        );

        if (!confirmed) return;

        await removeTask(task.id);
    }

    // Display a loading message while the application retrieves task data
    if (isLoading) {
        return <div className="list-page-loading">Loading tasks...</div>;
    }

    return (
        <div className="list-page">
            <header className="list-page-header">
                <div>
                    <h1>Tasks</h1>
                    <p>View and manage your tasks.</p>
                </div>

                <button type="button" onClick={handleCreate}>
                    Create Task
                </button>
            </header>

            {/* Display an error if the application cannot retrieve its shared data */}
            {error && (
                <p className="list-page-error" role="alert">
                    Unable to load tasks: {error}
                </p>
            )}

            {/* Display an empty state when there are no active tasks */}
            {activeTasks.length === 0 ? (
                <div className="list-page-empty">
                    <p>No tasks found.</p>
                    <button type="button" onClick={handleCreate}>
                        Create your first task
                    </button>
                </div>
            ) : (
                <div className="task-list-container">
                    <table className="task-list-table">
                        <thead>
                            <tr>
                                <th>Task</th>
                                <th>Project</th>
                                <th>Priority</th>
                                <th>Status</th>
                                <th>Start Date</th>
                                <th>Due Date</th>
                                <th>Actions</th>
                            </tr>
                        </thead>

                        <tbody>
                            {activeTasks.map((task) => (
                                <tr key={task.id}>
                                    <td>
                                        <strong>{task.title}</strong>
                                        {task.description && <p>{task.description}</p>}
                                    </td>

                                    <td>
                                        {task.project_id
                                            ? projectNames.get(task.project_id) ?? "Unknown project"
                                            : "No project"}
                                    </td>

                                    <td>{task.priority}</td>
                                    <td>{task.status}</td>
                                    <td>{formatDate(task.start_date)}</td>
                                    <td>{formatDate(task.due_date)}</td>

                                    <td>
                                        <button type="button" onClick={() => handleEdit(task)}>
                                            Edit
                                        </button>
                                        <button type="button" onClick={() => handleDelete(task)}>
                                            Delete
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Render the dialog only when the user wants to create or edit a task */}
            {isDialogOpen && (<TaskDialog task={selectedTask} onClose={handleClose}/>)}
        </div>
    );
}