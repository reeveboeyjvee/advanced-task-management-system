import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { Task, TaskPriority, TaskStatus } from "../../types/task";
import type { Project } from "../../types/project";
import type { CreateTaskInput } from "../../api/taskApi";

interface TaskFormProps {
    task?: Task | null;
    projects: Project[];
    onSubmit: (task: CreateTaskInput) => Promise<void>;
    onCancel: () => void;
}

export default function TaskForm({ task, projects, onSubmit, onCancel }: TaskFormProps) {
    // Store the form values and use existing task details when editing.
    const [title, setTitle] = useState(task?.title ?? "");
    const [description, setDescription] = useState(task?.description ?? "");
    const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? "Medium");
    const [status, setStatus] = useState<TaskStatus>(task?.status ?? "To Do");
    const [projectId, setProjectId] = useState(task?.project_id ?? "");
    const [startDate, setStartDate] = useState(task?.start_date ?? "");
    const [dueDate, setDueDate] = useState(task?.due_date ?? "");
    const [error, setError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    // Update the form values if the selected task changes between create and edit mode.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setTitle(task?.title ?? "");
        setDescription(task?.description ?? "");
        setPriority(task?.priority ?? "Medium");
        setStatus(task?.status ?? "To Do");
        setProjectId(task?.project_id ?? "");
        setStartDate(task?.start_date ?? "");
        setDueDate(task?.due_date ?? "");
    }, [task]);

    // Validate the form and send the task details to TaskDialog.
    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        const trimmedTitle = title.trim();

        // Prevent users from saving a task without a title.
        if (!trimmedTitle) {
            setError("Task title is required.");
            return;
        }

        // Ensure the due date does not come before the start date.
        if (startDate && dueDate && dueDate < startDate) {
            setError("Due date cannot be earlier than start date.");
            return;
        }

        setError(null);
        setIsSaving(true);

        try {
            // Convert empty optional fields into null values for the database.
            await onSubmit({
                title: trimmedTitle,
                description: description.trim() || null,
                priority,
                status,
                project_id: projectId || null,
                start_date: startDate || null,
                due_date: dueDate || null
            });
        } finally {
            setIsSaving(false);
        }
    }

    return (
        <form className="task-form" onSubmit={handleSubmit}>
            <h2 id="task-dialog-title" className="task-form-title">
                {task ? "Edit Task" : "Create Task"}
            </h2>

            <div className="task-form-group">
                <label htmlFor="task-title">Task Title</label>
                <input id="task-title" type="text" value={title}
                    onChange={(event) => setTitle(event.target.value)} required />

                <label htmlFor="task-description">Description</label>
                <textarea id="task-description" value={description}
                    onChange={(event) => setDescription(event.target.value)} />

                <label htmlFor="task-project">Project</label>
                <select id="task-project" value={projectId}
                    onChange={(event) => setProjectId(event.target.value)}>
                    <option value="">No Project</option>
                    {projects.map((project) => (
                        <option key={project.id} value={project.id}>
                            {project.name}
                        </option>
                    ))}
                </select>

                <label htmlFor="task-priority">Priority</label>
                <select id="task-priority" value={priority}
                    onChange={(event) => setPriority(event.target.value as TaskPriority)}>
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Urgent">Urgent</option>
                </select>

                <label htmlFor="task-status">Status</label>
                <select id="task-status" value={status}
                    onChange={(event) => setStatus(event.target.value as TaskStatus)}>
                    <option value="Backlog">Backlog</option>
                    <option value="To Do">To Do</option>
                    <option value="In Progress">In Progress</option>
                    <option value="In Review">In Review</option>
                    <option value="Done">Done</option>
                </select>

                <label htmlFor="task-start-date">Start Date</label>
                <input id="task-start-date" type="date" value={startDate}
                    onChange={(event) => setStartDate(event.target.value)} />

                <label htmlFor="task-end-date">Due Date</label>
                <input id="task-end-date" type="date" value={dueDate}
                    onChange={(event) => setDueDate(event.target.value)} />
            </div>

            {error && <p className="task-form-error" role="alert">{error}</p>}

            <div className="task-form-actions">
                <button type="button" onClick={onCancel} disabled={isSaving}
                    className="task-form-cancel">
                    Cancel
                </button>
                <button type="submit" disabled={isSaving} className="task-form-submit">
                    {isSaving ? "Saving..." : task ? "Save Changes" : "Create Task"}
                </button>
            </div>
        </form>
    );
}