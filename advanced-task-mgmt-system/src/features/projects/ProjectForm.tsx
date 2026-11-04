import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { Project } from "../../types/project";
import type { Section } from "../../types/section";
import type { CreateProjectInput } from "../../api/projectApi";

// These props define what the form needs from its parent: current project data,
// the available sections, a save function, and a way to close the form.
interface ProjectFormProps {
    project?: Project | null;
    sections: Section[];
    onSubmit: (project: CreateProjectInput, sectionNames: string[]) => Promise<string[] | null>;
    onCancel: () => void;
}

export default function ProjectForm({project, sections, onSubmit, onCancel}: ProjectFormProps) {
    // A ref lets React connect this component to the browser's native dialog element.
    const dialogRef = useRef<HTMLDialogElement>(null);

    // Each input has its own state so React can display and update the user's edits.
    // When editing, the initial values come from the project; when creating, they use defaults.
    const [name, setName] = useState(project?.name ?? "");
    const [description, setDescription] = useState(project?.description ?? "");
    const [color, setColor] = useState(project?.color ?? "#6366f1");
    const [startDate, setStartDate] = useState(project?.start_date ?? "");
    const [endDate, setEndDate] = useState(project?.end_date ?? "");

    // The textarea represents the complete desired section list when editing.
    const [sectionText, setSectionText] = useState(
        project ? sections.map((section) => section.name).join("\n") : ""
    );

    // Keep form errors separate from saving status so each can be shown at the right time.
    const [error, setError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    // Remember whether this save started as a create, even if the parent updates project during saving.
    const [isCreating, setIsCreating] = useState(false);

    // Open the dialog when the form appears and close it when the form is removed.
    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        dialog.showModal();

        return () => {
            if (dialog.open) dialog.close();
        };
    }, []);

    // Validate the form first, then send project details and section names to the parent.
    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        const trimmedName = name.trim();

        // Check required values and date order before making any save request.
        if (!trimmedName) {
            setError("Project name is required.");
            return;
        }

        if (startDate && endDate && endDate < startDate) {
            setError("End date cannot be earlier than start date.");
            return;
        }

        // Treat each non-empty textarea line as one section, ignoring extra spaces.
        const sectionNames = sectionText
            .split("\n")
            .map((sectionName) => sectionName.trim())
            .filter((sectionName) => sectionName.length > 0);

        // Enforce the section limits here so invalid data is not sent to the parent.
        if (sectionNames.some((sectionName) => sectionName.length > 100)) {
            setError("Each section name must be 100 characters or fewer.");
            return;
        }

        if (sectionNames.length > 8) {
            setError("A project can have a maximum of 8 sections.");
            return;
        }

        setError(null);
        // Disable the form while saving and show a message matching create or edit mode.
        setIsCreating(!project);
        setIsSaving(true);

        try {
            // The parent handles persistence; null means the project save failed,
            // while a non-empty list means some section updates failed.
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
            // Always re-enable the form, whether the request succeeded or failed.
            setIsSaving(false);
            setIsCreating(false);
        }
    }

    // The form is a native modal dialog; controlled inputs below keep React in sync
    // with what the user types or selects.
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

                {/* Disable fields during a save to prevent edits from changing mid-request. */}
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

                {/* role="alert" helps assistive technology announce validation and save errors. */}
                {error && (<p className="project-form-error" role="alert">{error}</p>)}

                {/* Keep cancel and submit actions unavailable until the current save finishes. */}
                <div className="project-form-actions">
                    <button type="button" onClick={onCancel} disabled={isSaving} className="project-form-cancel">
                        Cancel
                    </button>
                    <button type="submit" disabled={isSaving} className="project-form-submit">
                        {/* While waiting for the request, show whether I'm creating or editing.
                            When it isn't saving, show the action I can take next. */}
                        {isSaving
                            ? (isCreating ? "Creating..." : "Saving...")
                            : project ? "Save Changes" : "Create Project"}
                    </button>
                </div>
            </form>
        </dialog>
    )
}