import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { Task, TaskPriority, TaskStatus } from "../../types/task";
import type { Project } from "../../types/project";
import type { CreateTaskInput } from "../../api/taskApi";
import type { Section } from "../../types/section";
import { useAuth } from "../../hooks/useAuth";
import { clearFormDraft, getFormDraftKey, readFormDraft, saveFormDraft } from "../../utils/formDraft";

interface TaskFormProps {
    task?: Task | null;
    initialProjectId?: string | null;
    projects: Project[];
    sections: Section[];
    onSubmit: (task: CreateTaskInput) => Promise<boolean>;
    onCancel: () => void;
}

interface TaskFormValues {
    title: string;
    description: string;
    priority: TaskPriority;
    status: TaskStatus;
    projectId: string;
    sectionId: string;
    startDate: string;
    dueDate: string;
}

function isTaskFormValues(value: unknown): value is TaskFormValues {
    if (typeof value !== "object" || value === null) return false;

    const formValues = value as Partial<TaskFormValues>;
    return typeof formValues.title === "string"
        && typeof formValues.description === "string"
        && ["Low", "Medium", "High", "Urgent"].includes(formValues.priority ?? "")
        && ["Backlog", "To Do", "In Progress", "In Review", "Done"].includes(formValues.status ?? "")
        && typeof formValues.projectId === "string"
        && typeof formValues.sectionId === "string"
        && typeof formValues.startDate === "string"
        && typeof formValues.dueDate === "string";
}

function getTaskFormValues(task?: Task | null, initialProjectId?: string | null): TaskFormValues {
    return {
        title: task?.title ?? "",
        description: task?.description ?? "",
        priority: task?.priority ?? "Medium",
        status: task?.status ?? "To Do",
        projectId: task?.project_id ?? initialProjectId ?? "",
        sectionId: task?.section_id ?? "",
        startDate: task?.start_date ?? "",
        dueDate: task?.due_date ?? ""
    }
}

export default function TaskForm({ task, initialProjectId, projects, sections, onSubmit, 
    onCancel }: TaskFormProps) {
    const { user } = useAuth();
    const draftKey = getFormDraftKey(user?.id ?? "anonymous", "task", task?.id);
    const [formValues, setFormValues] = useState(() =>
        readFormDraft(draftKey, getTaskFormValues(task, initialProjectId), isTaskFormValues)
    );

    const [error, setError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [isCreating, setIsCreating] = useState(false);

    useEffect(() => {
        saveFormDraft(draftKey, formValues);
    }, [draftKey, formValues]);

    function updateFormValues(updates: Partial<TaskFormValues>) {
        setFormValues((currentValues) => ({ ...currentValues, ...updates }));
    }

    function handleCancel() {
        clearFormDraft(draftKey);
        onCancel();
    }

    // Validate the form and send the task details to TaskDialog.
    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();

        const trimmedTitle = formValues.title.trim();

        // Prevent users from saving a task without a title.
        if (!trimmedTitle) {
            setError("Task title is required.");
            return;
        }

        // Ensure the due date does not come before the start date.
        if (formValues.startDate && formValues.dueDate && formValues.dueDate < formValues.startDate) {
            setError("Due date cannot be earlier than start date.");
            return;
        }

        setError(null);
        setIsCreating(!task);
        setIsSaving(true);

        try {
            // Convert empty optional fields into null values for the database.
            const saved = await onSubmit({
                title: trimmedTitle,
                description: formValues.description.trim() || null,
                priority: formValues.priority,
                status: formValues.status,
                project_id: formValues.projectId || null,
                section_id: formValues.sectionId || null,
                start_date: formValues.startDate || null,
                due_date: formValues.dueDate || null
            });
            if (saved) clearFormDraft(draftKey);
        } finally {
            setIsSaving(false);
            setIsCreating(false);
        }
    }

    return (
        <form className="task-form" onSubmit={handleSubmit}>
            <h2 id="task-dialog-title" className="task-form-title">
                {task ? "Edit Task" : "Create Task"}
            </h2>

            <div className="task-form-group">
                <label htmlFor="task-title">Task Title</label>
                <input id="task-title" type="text" value={formValues.title}
                    onChange={(e) => updateFormValues({ title: e.target.value })} required 
                />
                <label htmlFor="task-description">Description</label>
                <textarea id="task-description" value={formValues.description}
                    onChange={(e) => updateFormValues({ description: e.target.value })} 
                />
                <label htmlFor="task-project">Project</label>
                <select id="task-project" value={formValues.projectId}
                    onChange={(e) => {
                        updateFormValues({ projectId: e.target.value, sectionId: "" });
                    }}>
                    <option value="">No Project</option>
                    {projects.map((project) => (
                        <option key={project.id} value={project.id}>
                            {project.name}
                        </option>
                    ))}
                </select>
                <label htmlFor="task-section">Section</label>
                <select id="task-section" value={formValues.sectionId}
                    onChange={(e) => updateFormValues({ sectionId: e.target.value })}>
                    <option value="">No Section</option>
                    {sections
                        .filter((section) => section.project_id === formValues.projectId)
                        .map((section) => (
                            <option key={section.id} value={section.id}>
                                {section.name}
                            </option>
                        ))}
                </select>
                <label htmlFor="task-priority">Priority</label>
                <select id="task-priority" value={formValues.priority}
                    onChange={(e) => updateFormValues({ priority: e.target.value as TaskPriority })}>
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Urgent">Urgent</option>
                </select>
                <label htmlFor="task-status">Status</label>
                <select id="task-status" value={formValues.status}
                    onChange={(e) => updateFormValues({ status: e.target.value as TaskStatus })}>
                    <option value="Backlog">Backlog</option>
                    <option value="To Do">To Do</option>
                    <option value="In Progress">In Progress</option>
                    <option value="In Review">In Review</option>
                    <option value="Done">Done</option>
                </select>
                <label htmlFor="task-start-date">Start Date</label>
                <input id="task-start-date" type="date" value={formValues.startDate}
                    onChange={(e) => updateFormValues({ startDate: e.target.value })} 
                />
                <label htmlFor="task-end-date">Due Date</label>
                <input id="task-end-date" type="date" value={formValues.dueDate}
                    onChange={(e) => updateFormValues({ dueDate: e.target.value })} 
                />
            </div>

            {error && <p className="task-form-error" role="alert">{error}</p>}

            <div className="task-form-actions">
                <button type="button" onClick={handleCancel} disabled={isSaving}
                    className="task-form-cancel">
                    Cancel
                </button>
                <button type="submit" disabled={isSaving} className="task-form-submit">
                    {/* While waiting for the request, show whether I'm creating or editing.
                        When it isn't saving, show the action I can take next. */}
                    {isSaving 
                        ? (isCreating ? "Creating..." : "Saving...") 
                        : task ? "Save Changes" : "Create Task"
                    }
                </button>
            </div>
        </form>
    )
}