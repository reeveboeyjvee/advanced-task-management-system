import { useEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { Project } from '../../types/project';
import type { Section } from '../../types/section';
import type { CreateProjectInput } from '../../api/projectApi';
import type { Team } from '../../types/team';
import { useAuth } from '../../hooks/useAuth';
import { toDateInputValue } from '../../utils/dateUtils';
import {
    clearFormDraft,
    getFormDraftKey,
    readFormDraft,
    saveFormDraft,
} from '../../utils/formDraft';

// These props define the data and functions this form receives from its parent.
// The parent provides the existing project, available sections and teams,
// a function to save the form, and a function to cancel it.
interface ProjectFormProps {
    project?: Project | null;
    sections: Section[];
    teams: Team[];

    // The parent returns:
    // - An array of section names that failed to save.
    // - null when the project itself could not be saved.
    // - false when the user cancelled a section deletion.
    // This allows the form to handle different outcomes separately.
    onSubmit: (
        project: CreateProjectInput,
        sectionNames: string[],
    ) => Promise<string[] | null | false>;

    onCancel: () => void;
}

// Defines the exact fields that are stored in the project form draft.
// Keeping a separate interface makes it easier to validate saved draft data.
interface ProjectFormValues {
    name: string;
    description: string;
    color: string;
    startDate: string;
    endDate: string;
    sectionText: string;
}

// Checks whether saved draft data has the expected structure before using it.
// Draft data may come from browser storage, so it should not be assumed to be valid.
function isProjectFormValues(value: unknown): value is ProjectFormValues {
    // null is technically an object in JavaScript, so it must be checked separately.
    if (typeof value !== 'object' || value === null) return false;

    // Partial allows us to inspect the properties before confirming their types.
    const formValues = value as Partial<ProjectFormValues>;

    // Confirm that every field needed by the form is a string.
    // This prevents unexpected stored values from being used as form state.
    return (
        typeof formValues.name === 'string' &&
        typeof formValues.description === 'string' &&
        typeof formValues.color === 'string' &&
        typeof formValues.startDate === 'string' &&
        typeof formValues.endDate === 'string' &&
        typeof formValues.sectionText === 'string'
    );
}

export default function ProjectForm({
    project,
    sections,
    teams,
    onSubmit,
    onCancel,
}: ProjectFormProps) {
    // Get the signed-in user so each user's form draft can be stored separately.
    const { user } = useAuth();

    // Create a storage key for this user's project form.
    // When editing, the project ID keeps the draft associated with that project.
    // "anonymous" provides a fallback when no user ID is available.
    const draftKey = getFormDraftKey(user?.id ?? 'anonymous', 'project', project?.id);

    // Remember the key used when this component first opened.
    // This is useful if the draft key changes while the form is still mounted.
    const initialDraftKey = useRef(draftKey);

    // Keep track of the latest draft key so we can clear it when cancelling or saving.
    const currentDraftKey = useRef(draftKey);

    // A ref connects this React component to the browser's native dialog element.
    // We use it to open the form as a modal and close it when the component is removed.
    const dialogRef = useRef<HTMLDialogElement>(null);

    // Load the saved draft when the component initializes.
    // If no valid draft exists, use the current project values or empty defaults.
    // The function passed to useState runs only for the initial state,
    // so this does not reload the draft on every render.
    const [initialValues] = useState(() =>
        readFormDraft(
            draftKey,
            {
                name: project?.name ?? '',
                description: project?.description ?? '',
                color: project?.color ?? '#6366f1',
                startDate: toDateInputValue(project?.start_date ?? null),
                endDate: toDateInputValue(project?.end_date ?? null),

                // Convert the project's section names into separate lines
                // so they can be displayed and edited in the textarea.
                sectionText: project ? sections.map((section) => section.name).join('\n') : '',
            },
            isProjectFormValues,
        ),
    );

    // Each input has its own state so React can track the current form values.
    const [name, setName] = useState(initialValues.name);
    const [description, setDescription] = useState(initialValues.description);
    const [color, setColor] = useState(initialValues.color);
    const [startDate, setStartDate] = useState(initialValues.startDate);
    const [endDate, setEndDate] = useState(initialValues.endDate);
    const [sectionText, setSectionText] = useState(initialValues.sectionText);

    // These states are used only when creating a new project.
    // Existing projects already have their project type and team information.
    const [projectType, setProjectType] = useState<'personal' | 'team'>('personal');
    const [selectedTeamId, setSelectedTeamId] = useState('');

    // Keep the error message separate from the saving state.
    // This allows the form to display an error without confusing it with loading.
    const [error, setError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    // Remember whether the current save operation started in create mode.
    // This keeps the loading button text consistent while the request is running.
    const [isCreating, setIsCreating] = useState(false);

    // Check whether the current form values differ from the original project.
    const currentSectionNames = sectionText
        .split('\n')
        .map((sectionName) => sectionName.trim())
        .filter((sectionName) => sectionName.length > 0);

    const originalSectionNames = sections.map((section) => section.name);

    const hasChanges = project
        ? name.trim() !== project.name ||
        description.trim() !== (project.description ?? '') ||
        color !== project.color ||
        startDate !== toDateInputValue(project.start_date ?? null) ||
        endDate !== toDateInputValue(project.end_date ?? null) ||
        currentSectionNames.length !== originalSectionNames.length ||
        currentSectionNames.some(
            (sectionName, index) => sectionName !== originalSectionNames[index],
        )
        : true;

    // Save the current form values whenever one of them changes.
    // This allows the user to recover their work if the form is reopened.
    useEffect(() => {
        saveFormDraft(draftKey, { name, description, color, startDate, endDate, sectionText });
    }, [draftKey, name, description, color, startDate, endDate, sectionText]);

    // Update the latest draft key whenever the user or project changes.
    // A ref is used because changing it does not need to trigger another render.
    useEffect(() => {
        currentDraftKey.current = draftKey;
    }, [draftKey]);

    function clearDrafts() {
        // Clear the draft created when this form first opened.
        clearFormDraft(initialDraftKey.current);

        // If the key changed during this component's lifetime,
        // clear the latest draft as well so neither draft is left behind.
        if (initialDraftKey.current !== currentDraftKey.current) {
            clearFormDraft(currentDraftKey.current);
        }
    }

    function handleCancel() {
        // Remove saved draft data because the user has chosen to leave the form.
        clearDrafts();

        // Let the parent close or remove the form.
        onCancel();
    }

    // Open the native dialog when the form mounts.
    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        // Remember the element that opened the form.
        const previousActiveElement = document.activeElement as HTMLElement;

        // Open the form as a modal dialog.
        dialog.showModal();

        // Focus the dialog container instead of automatically selecting a form field.
        dialog.focus();

        // Close the dialog and restore focus when the form is removed.
        return () => {
            if (dialog.open) {
                dialog.close();
            }

            if (previousActiveElement.isConnected) {
                previousActiveElement.focus();
            }
        };
    }, []);

    // Keep keyboard navigation within the project form dialog.
    function handleDialogKeyDown(e: ReactKeyboardEvent<HTMLDialogElement>) {
        if (e.key !== 'Tab') return;

        const dialog = dialogRef.current;
        if (!dialog) return;

        // Get all enabled controls that can receive keyboard focus.
        const focusableElements = Array.from(
            dialog.querySelectorAll<HTMLElement>(
                'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
            ),
        );

        // Keep focus on the dialog if it has no focusable controls.
        if (focusableElements.length === 0) {
            e.preventDefault();
            dialog.focus();
            return;
        }

        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];

        // Move focus to the last control when Shift + Tab is pressed on the dialog or first control.
        if (
            e.shiftKey &&
            (document.activeElement === dialog || document.activeElement === firstElement)
        ) {
            e.preventDefault();
            lastElement.focus();
        }
        // Move focus to the first control when Tab is pressed on the dialog or last control.
        else if (
            !e.shiftKey &&
            (document.activeElement === dialog || document.activeElement === lastElement)
        ) {
            e.preventDefault();
            firstElement.focus();
        }
    }

    // Validate the form before asking the parent to save anything.
    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        // Prevent the browser's default form submission, which would reload the page.
        e.preventDefault();

        // Remove extra spaces before saving the project name.
        const trimmedName = name.trim();

        // A project name must contain actual text, not just spaces.
        if (!trimmedName) {
            setError('Project name is required.');
            return;
        }

        // A team project must have a team selected before it can be created.
        if (!project && projectType === 'team' && !selectedTeamId) {
            setError('Please select a team.');
            return;
        }

        // Compare the date input values to make sure the end date
        // is not earlier than the start date.
        if (startDate && endDate && endDate < startDate) {
            setError('End date cannot be earlier than start date.');
            return;
        }

        // Split the textarea into individual section names.
        // Trim each name and ignore blank lines so they are not saved as sections.
        const sectionNames = sectionText
            .split('\n')
            .map((sectionName) => sectionName.trim())
            .filter((sectionName) => sectionName.length > 0);

        // Check the maximum allowed length for each section name.
        if (sectionNames.some((sectionName) => sectionName.length > 100)) {
            setError('Each section name must be 100 characters or fewer.');
            return;
        }

        // Prevent users from creating more than the allowed number of sections.
        if (sectionNames.length > 8) {
            setError('A project can have a maximum of 8 sections.');
            return;
        }

        // Clear any previous validation error before starting the save.
        setError(null);

        // Store the current operation type so the button can display the correct message.
        setIsCreating(!project);

        // Disable the form while the parent handles the save request.
        setIsSaving(true);

        try {
            // Send the cleaned project values and section names to the parent.
            // The parent is responsible for handling the actual save operation.
            const failedSectionNames = await onSubmit(
                {
                    name: trimmedName,

                    // Save an empty description as null instead of an empty string.
                    description: description.trim() || null,

                    color,

                    // Save empty date fields as null because no date was selected.
                    start_date: startDate || null,
                    end_date: endDate || null,

                    // Existing projects keep their current team assignment.
                    // New projects use the selected team only when team mode is chosen.
                    team_id: project
                        ? project.team_id
                        : projectType === 'team'
                          ? selectedTeamId
                          : null,
                },
                sectionNames,
            );

            // A null result means the main project save failed.
            if (failedSectionNames === null) {
                setError('Unable to save the project. Please try again.');

            // False means the user cancelled a section deletion.
            // Keep the form open so they do not lose their current input.
            } else if (failedSectionNames === false) {
                return;

            // Some section updates failed, so show an error and keep the form open.
            } else if (failedSectionNames.length > 0) {
                setError('Some section changes could not be saved. Please review and try again.');

            // An empty array means the project and section changes succeeded.
            // Remove the saved draft because the form data has been submitted.
            } else {
                clearDrafts();
            }
        } catch (submitError) {
            // Log the technical error for debugging while showing a simpler message to the user.
            console.error('Unable to submit project form:', submitError);
            setError('Unable to save the project. Please try again.');
        } finally {
            // Always restore the form buttons after the request finishes.
            // This runs whether the save succeeds, fails, or throws an error.
            setIsSaving(false);
            setIsCreating(false);
        }
    }

    // Use a native dialog so the form opens as a modal.
    // The controlled inputs below keep their displayed values synchronized with React state.
    return (
        <dialog
            ref={dialogRef}
            className="project-form-dialog"
            // Connect the dialog to its heading so screen readers can identify it.
            aria-labelledby="project-form-title"
            tabIndex={-1}
            onKeyDown={handleDialogKeyDown}
            onCancel={(e) => {
                // Prevent the browser from closing the dialog without running our cleanup.
                e.preventDefault();
                handleCancel();
            }}
        >
            <form className="project-form" onSubmit={handleSubmit}>
                <h2 id="project-form-title" className="project-form-title">
                    {project ? 'Edit Project' : 'Create Project'}
                </h2>

                {/* Disable the form fields during saving so the submitted values
                    cannot be changed while the request is being processed. */}
                <div className="project-form-group">
                    {!project && (
                        <div>
                            <label htmlFor="project-type">Project Type</label>
                            <select
                                id="project-type"
                                value={projectType}
                                onChange={(e) => {
                                    // Update the selected project type.
                                    setProjectType(e.target.value as 'personal' | 'team');

                                    // Clear the previous team selection because it may not
                                    // apply to the newly selected project type.
                                    setSelectedTeamId('');

                                    // Remove an old error after the user changes their selection.
                                    setError(null);
                                }}
                                disabled={isSaving}
                            >
                                <option value="personal">Personal Project</option>
                                <option value="team">Team Project</option>
                            </select>
                        </div>
                    )}

                    {/* Only show team selection when creating a team project. */}
                    {!project && projectType === 'team' && (
                        <div>
                            <label htmlFor="project-team">Select Team</label>
                            <select
                                id="project-team"
                                value={selectedTeamId}
                                onChange={(e) => {
                                    // Store the ID of the selected team for the save request.
                                    setSelectedTeamId(e.target.value);
                                    setError(null);
                                }}
                                // Require a team selection when this field is displayed.
                                required
                                disabled={isSaving}
                            >
                                <option value="">Select a team</option>

                                {/* Display the available teams as selectable options. */}
                                {teams.map((team) => (
                                    <option key={team.id} value={team.id}>
                                        {team.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    <label htmlFor="project-name">Project Name</label>
                    <input
                        id="project-name"
                        type="text"
                        value={name}
                        onChange={(e) => {
                            // Keep the input value in React state as the user types.
                            setName(e.target.value);

                            // Clear the previous error when the user edits the field.
                            setError(null);
                        }}
                        // The browser prevents submission when the name is empty.
                        required
                        disabled={isSaving}
                    />

                    <label htmlFor="project-description">Description</label>
                    <textarea
                        id="project-description"
                        value={description}
                        onChange={(e) => {
                            setDescription(e.target.value);
                            setError(null);
                        }}
                        disabled={isSaving}
                    />

                    <label htmlFor="project-color">Project Color</label>
                    <input
                        id="project-color"
                        type="color"
                        value={color}
                        onChange={(e) => {
                            // Store the selected color so it can be included when saving.
                            setColor(e.target.value);
                            setError(null);
                        }}
                        disabled={isSaving}
                    />

                    <label htmlFor="project-start-date">Start Date</label>
                    <input
                        id="project-start-date"
                        type="date"
                        value={startDate}
                        onChange={(e) => {
                            setStartDate(e.target.value);
                            setError(null);
                        }}
                        disabled={isSaving}
                    />

                    <label htmlFor="project-end-date">End Date</label>
                    <input
                        id="project-end-date"
                        type="date"
                        value={endDate}
                        onChange={(e) => {
                            setEndDate(e.target.value);
                            setError(null);
                        }}
                        disabled={isSaving}
                    />

                    <div className="project-section-manager">
                        <label htmlFor="section-text">
                            Sections (one per line, up to 8)
                        </label>
                        <textarea
                            id="section-text"
                            value={sectionText}
                            onChange={(e) => {
                                // Keep the section names as text until the form is submitted.
                                // handleSubmit later splits this text into individual names.
                                setSectionText(e.target.value);
                                setError(null);
                            }}
                            placeholder={'Planning\nIn Progress\nCompleted'}
                            rows={5}
                            disabled={isSaving}
                        />
                    </div>
                </div>

                {/* role="alert" makes validation and save errors available to assistive technology. */}
                {error && (
                    <p className="project-form-error" role="alert">
                        {error}
                    </p>
                )}

                {/* Keep the action buttons disabled while the save request is running. */}
                <div className="project-form-actions">
                    <button
                        type="button"
                        onClick={handleCancel}
                        disabled={isSaving}
                        className="project-form-cancel"
                    >
                        Cancel
                    </button>

                    <button
                        type="submit"
                        disabled={isSaving || (Boolean(project) && !hasChanges)}
                        className="project-form-submit"
                    >
                        {/* Display progress text while saving.
                            Otherwise, show the action based on whether this is create or edit mode. */}
                        {isSaving
                            ? isCreating
                                ? 'Creating...'
                                : 'Saving...'
                            : project
                              ? 'Save Changes'
                              : 'Create Project'}
                    </button>
                </div>
            </form>
        </dialog>
    );
}
