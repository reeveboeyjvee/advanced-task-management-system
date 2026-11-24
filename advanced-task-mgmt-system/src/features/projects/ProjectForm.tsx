import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { Project } from '../../types/project';
import type { Section } from '../../types/section';
import type { CreateProjectInput } from '../../api/projectApi';
import type { Team } from '../../types/team';
import { useAuth } from '../../hooks/useAuth';
import {
    clearFormDraft,
    getFormDraftKey,
    readFormDraft,
    saveFormDraft,
} from '../../utils/formDraft';

// These props define what the form needs from its parent, which are current project data,
// the available sections, a save function and a way to close the form.
interface ProjectFormProps {
    project?: Project | null;
    sections: Section[];
    teams: Team[];
    // `false` is represented for a user cancelling section deletion, separately from a successful save or a
    // failed save
    onSubmit: (
        project: CreateProjectInput,
        sectionNames: string[],
    ) => Promise<string[] | null | false>;
    onCancel: () => void;
}

interface ProjectFormValues {
    name: string;
    description: string;
    color: string;
    startDate: string;
    endDate: string;
    sectionText: string;
}

function isProjectFormValues(value: unknown): value is ProjectFormValues {
    if (typeof value !== 'object' || value === null) return false;

    const formValues = value as Partial<ProjectFormValues>;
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
    const { user } = useAuth();
    const draftKey = getFormDraftKey(user?.id ?? 'anonymous', 'project', project?.id);
    const initialDraftKey = useRef(draftKey);
    const currentDraftKey = useRef(draftKey);

    // A ref lets React connect this component to the browser's native dialog element.
    const dialogRef = useRef<HTMLDialogElement>(null);

    const [initialValues] = useState(() =>
        readFormDraft(
            draftKey,
            {
                name: project?.name ?? '',
                description: project?.description ?? '',
                color: project?.color ?? '#6366f1',
                startDate: project?.start_date ?? '',
                endDate: project?.end_date ?? '',
                sectionText: project ? sections.map((section) => section.name).join('\n') : '',
            },
            isProjectFormValues,
        ),
    );
    const [name, setName] = useState(initialValues.name);
    const [description, setDescription] = useState(initialValues.description);
    const [color, setColor] = useState(initialValues.color);
    const [startDate, setStartDate] = useState(initialValues.startDate);
    const [endDate, setEndDate] = useState(initialValues.endDate);
    const [sectionText, setSectionText] = useState(initialValues.sectionText);
    const [projectType, setProjectType] = useState<'personal' | 'team'>('personal');
    const [selectedTeamId, setSelectedTeamId] = useState('');

    // Keep form errors separate from saving status so each can be shown at the right time.
    const [error, setError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    // Remember whether this save started as a create, even if the parent updates project during saving.
    const [isCreating, setIsCreating] = useState(false);

    useEffect(() => {
        saveFormDraft(draftKey, { name, description, color, startDate, endDate, sectionText });
    }, [draftKey, name, description, color, startDate, endDate, sectionText]);

    useEffect(() => {
        currentDraftKey.current = draftKey;
    }, [draftKey]);

    function clearDrafts() {
        clearFormDraft(initialDraftKey.current);
        if (initialDraftKey.current !== currentDraftKey.current) {
            clearFormDraft(currentDraftKey.current);
        }
    }

    function handleCancel() {
        clearDrafts();
        onCancel();
    }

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
    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();

        const trimmedName = name.trim();

        // Check required values and date order before making any save request.
        if (!trimmedName) {
            setError('Project name is required.');
            return;
        }

        if (!project && projectType === 'team' && !selectedTeamId) {
            setError('Please select a team.');
            return;
        }

        if (startDate && endDate && endDate < startDate) {
            setError('End date cannot be earlier than start date.');
            return;
        }

        // Treat each non-empty textarea line as one section, ignoring extra spaces.
        const sectionNames = sectionText
            .split('\n')
            .map((sectionName) => sectionName.trim())
            .filter((sectionName) => sectionName.length > 0);

        // Enforce the section limits here so invalid data is not sent to the parent.
        if (sectionNames.some((sectionName) => sectionName.length > 100)) {
            setError('Each section name must be 100 characters or fewer.');
            return;
        }

        if (sectionNames.length > 8) {
            setError('A project can have a maximum of 8 sections.');
            return;
        }

        setError(null);
        // Disable the form while saving and show a message matching create or edit mode.
        setIsCreating(!project);
        setIsSaving(true);

        try {
            // The parent handles persistence, null means the project save failed,
            // while a non-empty list means some section updates failed.
            const failedSectionNames = await onSubmit(
                {
                    name: trimmedName,
                    description: description.trim() || null,
                    color,
                    start_date: startDate || null,
                    end_date: endDate || null,
                    team_id: project
                        ? project.team_id
                        : projectType === 'team'
                          ? selectedTeamId
                          : null,
                },
                sectionNames,
            );
            if (failedSectionNames === null) {
                setError('Unable to save the project. Please try again.');
            } else if (failedSectionNames === false) {
                return; // Keep the form open when the user cancels section deletion.
            } else if (failedSectionNames.length > 0) {
                setError('Some section changes could not be saved. Please review and try again.');
            } else {
                clearDrafts();
            }
        } catch (submitError) {
            console.error('Unable to submit project form:', submitError);
            setError('Unable to save the project. Please try again.');
        } finally {
            // Always re-enable the form, whether the request succeeded or failed.
            setIsSaving(false);
            setIsCreating(false);
        }
    }

    // The form is a native modal dialog, controlled inputs below keep React in sync
    // with what the user types or selects.
    return (
        <dialog
            ref={dialogRef}
            className="project-form-dialog"
            aria-labelledby="project-form-title"
            onCancel={(e) => {
                e.preventDefault();
                handleCancel();
            }}
        >
            <form className="project-form" onSubmit={handleSubmit}>
                <h2 id="project-form-title" className="project-form-title">
                    {project ? 'Edit Project' : 'Create Project'}
                </h2>
                {/* Disable fields during a save to prevent edits from changing mid-request. */}
                <div className="project-form-group">
                    {!project && (
                        <div>
                            <label htmlFor="project-type">Project Type</label>
                            <select
                                id="project-type"
                                value={projectType}
                                onChange={(e) => {
                                    setProjectType(e.target.value as 'personal' | 'team');
                                    setSelectedTeamId('');
                                    setError(null);
                                }}
                                disabled={isSaving}
                            >
                                <option value="personal">Personal Project</option>
                                <option value="team">Team Project</option>
                            </select>
                        </div>
                    )}
                    {!project && projectType === 'team' && (
                        <div>
                            <label htmlFor="project-team">Select Team</label>
                            <select
                                id="project-team"
                                value={selectedTeamId}
                                onChange={(e) => {
                                    setSelectedTeamId(e.target.value);
                                    setError(null);
                                }}
                                required
                                disabled={isSaving}
                            >
                                <option value="">Select a team</option>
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
                            setName(e.target.value);
                            setError(null);
                        }}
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
                        <label htmlFor="section-text">Sections (one per line, up to 8)</label>
                        <textarea
                            id="section-text"
                            value={sectionText}
                            onChange={(e) => {
                                setSectionText(e.target.value);
                                setError(null);
                            }}
                            placeholder={'Planning\nIn Progress\nCompleted'}
                            rows={5}
                            disabled={isSaving}
                        />
                    </div>
                </div>

                {/* role="alert" helps assistive technology announce validation and save errors. */}
                {error && (
                    <p className="project-form-error" role="alert">
                        {error}
                    </p>
                )}

                {/* Keep cancel and submit actions unavailable until the current save finishes. */}
                <div className="project-form-actions">
                    <button
                        type="button"
                        onClick={handleCancel}
                        disabled={isSaving}
                        className="project-form-cancel"
                    >
                        Cancel
                    </button>
                    <button type="submit" disabled={isSaving} className="project-form-submit">
                        {/* While waiting for the request, show whether I'm creating or editing.
                            When it isn't saving, show the action I can take next. */}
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
