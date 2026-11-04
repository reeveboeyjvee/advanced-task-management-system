import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { Project } from "../../types/project";
import type { CreateProjectInput } from "../../api/projectApi";

interface ProjectFormProps {
    project?: Project | null;
    onSubmit: (project: CreateProjectInput) => Promise<void>;
    onCancel: () => void;
}

export default function ProjectForm({project, onSubmit, onCancel}: ProjectFormProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const [name, setName] = useState(project?.name ?? "");
    const [description, setDescription] = useState(project?.description ?? "");
    const [color, setColor] = useState(project?.color ?? "#6366f1");
    const [startDate, setStartDate] = useState(project?.start_date ?? "");
    const [endDate, setEndDate] = useState(project?.end_date ?? "");
    const [error, setError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        dialog.showModal();
        return () => {
            if (dialog.open) dialog.close();
        };
    }, []);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        const trimmedName = name.trim();

        if (!trimmedName) {
            setError("Project name is required.");
            return;
        }

        if (startDate && endDate && endDate < startDate) {
            setError("End date cannot be earlier than start date.");
            return;
        }

        setError(null);
        setIsSaving(true);

        try {
            await onSubmit({
                name: trimmedName,
                description: description.trim() || null,
                color,
                start_date: startDate || null,
                end_date: endDate || null
            });
        } finally {
            setIsSaving(false);
        }
    }

    return (
        <dialog ref={dialogRef} className="project-form-dialog" aria-labelledby="project-form-title"
            onCancel={(event) => {
                event.preventDefault();
                onCancel();
            }}>
            <form className="project-form" onSubmit={handleSubmit}>
                <h2 id="project-form-title" className="project-form-title">
                    {project ? "Edit Project" : "Create Project"}
                </h2>

                <div className="project-form-group">
                    <label htmlFor="project-name">Project Name</label>
                    <input id="project-name" type="text" value={name}
                        onChange={(event) => setName(event.target.value)} required />

                    <label htmlFor="project-description">Description</label>
                    <textarea id="project-description" value={description}
                        onChange={(event) => setDescription(event.target.value)} />

                    <label htmlFor="project-color">Project Color</label>
                    <input id="project-color" type="color" value={color}
                        onChange={(event) => setColor(event.target.value)} />

                    <label htmlFor="project-start-date">Start Date</label>
                    <input id="project-start-date" type="date" value={startDate}
                        onChange={(event) => setStartDate(event.target.value)} />

                    <label htmlFor="project-end-date">End Date</label>
                    <input id="project-end-date" type="date" value={endDate}
                        onChange={(event) => setEndDate(event.target.value)} />
                </div>

                {error && <p className="project-form-error" role="alert">{error}</p>}

                <div className="project-form-actions">
                    <button type="button" onClick={onCancel} disabled={isSaving} className="project-form-cancel">
                        Cancel
                    </button>
                    <button type="submit" disabled={isSaving} className="project-form-submit">
                        {isSaving ? "Saving..." : project ? "Save Changes" : "Create Project"}
                    </button>
                </div>
            </form>
        </dialog>
    );
}