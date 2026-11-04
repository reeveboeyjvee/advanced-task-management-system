import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { Project } from "../../types/project";
import type { Section } from "../../types/section";
import type { CreateProjectInput } from "../../api/projectApi";

interface ProjectFormProps {
    project?: Project | null;
    sections: Section[];
    onSubmit: (project: CreateProjectInput, sectionNames: string[]) => Promise<string[] | null>;
    onCancel: () => void;
}

export default function ProjectForm({project, sections, onSubmit, onCancel}: ProjectFormProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);

    const [name, setName] = useState(project?.name ?? "");
    const [description, setDescription] = useState(project?.description ?? "");
    const [color, setColor] = useState(project?.color ?? "#6366f1");
    const [startDate, setStartDate] = useState(project?.start_date ?? "");
    const [endDate, setEndDate] = useState(project?.end_date ?? "");

    // The textarea represents the complete desired section list when editing.
    const [sectionText, setSectionText] = useState(
        project ? sections.map((section) => section.name).join("\n") : ""
    );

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

        // Convert each non-empty line into a section name.
        const sectionNames = sectionText
            .split("\n")
            .map((sectionName) => sectionName.trim())
            .filter((sectionName) => sectionName.length > 0);

        // Limit each section name to 100 characters.
        if (sectionNames.some((sectionName) => sectionName.length > 100)) {
            setError("Each section name must be 100 characters or fewer.");
            return;
        }

        // The textarea contains existing and new sections, so count its entries only once.
        if (sectionNames.length > 8) {
            setError("A project can have a maximum of 8 sections.");
            return;
        }

        setError(null);
        setIsSaving(true);

        try {
            const failedSectionNames = await onSubmit(
                {
                    name: trimmedName,
                    description: description.trim() || null,
                    color,
                    start_date: startDate || null,
                    end_date: endDate || null
                },
                sectionNames
            );
            if (failedSectionNames === null) {
                setError("Unable to save the project. Please try again.");
            } else if (failedSectionNames.length > 0) {
                setError("Some section changes could not be saved. Please review and try again.");
            }
        } catch (submitError) {
            console.error("Unable to submit project form:", submitError);
            setError("Unable to save the project. Please try again.");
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
                        onChange={(event) => {
                            setName(event.target.value);
                            setError(null);
                        }} 
                        required disabled={isSaving}/>
                        
                    <label htmlFor="project-description">Description</label>
                    <textarea id="project-description" value={description}
                        onChange={(event) => {
                            setDescription(event.target.value);
                            setError(null);
                        }} 
                        disabled={isSaving}/>

                    <label htmlFor="project-color">Project Color</label>
                    <input id="project-color" type="color" value={color}
                        onChange={(event) => {
                            setColor(event.target.value);
                            setError(null);
                        }} 
                        disabled={isSaving}/>

                    <label htmlFor="project-start-date">Start Date</label>
                    <input id="project-start-date" type="date" value={startDate}
                        onChange={(event) => {
                            setStartDate(event.target.value);
                            setError(null);
                        }} 
                        disabled={isSaving}/>

                    <label htmlFor="project-end-date">End Date</label>
                    <input id="project-end-date" type="date" value={endDate}
                        onChange={(event) => {
                            setEndDate(event.target.value);
                            setError(null);
                        }} 
                        disabled={isSaving}/>

                    <div className="project-section-manager">
                        <label htmlFor="section-text">Sections (one per line, up to 8)</label>
                        <textarea id="section-text" value={sectionText}
                            onChange={(event) => {
                                setSectionText(event.target.value);
                                setError(null);
                            }}
                            placeholder={"Planning\nIn Progress\nCompleted"} rows={5} disabled={isSaving}
                        />
                    </div>
                </div>

                {error && (<p className="project-form-error" role="alert">{error}</p>)}

                <div className="project-form-actions">
                    <button type="button" onClick={onCancel} disabled={isSaving} className="project-form-cancel">
                        Cancel
                    </button>
                    <button type="submit" disabled={isSaving} className="project-form-submit">
                        {(isSaving && project) ? "Saving..." :
                        (isSaving && !project) ? "Creating..." :
                        project ? "Save Changes" : "Create Project"}
                    </button>
                </div>
            </form>
        </dialog>
    )
}