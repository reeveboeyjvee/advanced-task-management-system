import { formatDateOnly } from '../utils/dateUtils';
import { useTaskState, useProjectState, useAppStatus } from '../state/StateContext';
import { useProjects } from '../hooks/useProjects';
import ProjectForm from '../features/projects/ProjectForm';
import type { Project } from '../types/project';
import type { CreateProjectInput } from '../api/projectApi';
import { useState, useEffect } from 'react';
import { useSections } from '../hooks/useSections';
import { useToast } from '../state/ToastContext';
import { useSearchParams, useNavigate } from 'react-router';
import { getProjectProgress } from '../logic/progressCalculation';
import { useTeams } from '../hooks/useTeams';
import TagManager from '../features/projects/TagManager';

export default function ProjectPage() {
    // Store the selected project view in the URL.
    // This allows the active or archived view to remain selected after a page reload.
    const [searchParams, setSearchParams] = useSearchParams();
    const [pendingToast, setPendingToast] = useState<string | null>(null);
    const navigate = useNavigate();

    // Retrieve tasks and project-related data from the shared application state.
    const { tasks } = useTaskState();
    const { projects, archivedProjects, sections } = useProjectState();

    // Access the application's loading, error and data-refresh states.
    const { isLoading, error, refreshData } = useAppStatus();

    // Retrieve the functions used to create, update, archive and restore projects.
    const { addProject, editProject, removeProject, restoreExistingProject } = useProjects();

    // Retrieve the functions used to manage project sections.
    const { addSection, editSection, removeSection } = useSections();

    // Access the shared toast function for displaying operation feedback.
    const { showToast } = useToast();

    // Retrieve available teams for displaying and assigning team projects.
    const { teams } = useTeams();

    // Control whether the project form is visible and which project is being edited.
    const [showForm, setShowForm] = useState(false);
    const [editingProject, setEditingProject] = useState<Project | null>(null);

    // Read the selected view from the URL.
    const showArchived = searchParams.get('view') === 'archived';

    // Display archived projects or active projects according to the selected view.
    const displayedProjects = showArchived ? archivedProjects : projects;

    useEffect(() => {
        // Wait until the form is closed before displaying the pending success message.
        if (!pendingToast || showForm) return;

        showToast(pendingToast, 'success');

        // Clear the message after displaying it so it is not shown again.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setPendingToast(null);
    }, [pendingToast, showForm, showToast]);

    // Find a team's name using its ID.
    // Return null for personal projects and a fallback label if the team cannot be found.
    function getTeamName(teamId: string | null): string | null {
        if (!teamId) return null;
        return teams.find((team) => team.id === teamId)?.name ?? 'Unknown team';
    }

    // Switch between the active and archived project views.
    function toggleProjectView() {
        setSearchParams((currentParams) => {
            // Create a copy of the current URL parameters before changing them.
            const nextParams = new URLSearchParams(currentParams);

            if (showArchived) {
                // Remove the view parameter to return to the active projects.
                nextParams.delete('view');
            } else {
                // Set the view parameter to display archived projects.
                nextParams.set('view', 'archived');
            }

            return nextParams;
        });
    }

    // Handle creating or updating a project and its sections.
    async function handleFormSubmit(
        projectData: CreateProjectInput,
        sectionNames: string[],
    ): Promise<string[] | null | false> {
        // Check which existing sections belong to the project before saving.
        const existingSectionsBeforeSave = editingProject
            ? sections.filter((section) => section.project_id === editingProject.id)
            : [];

        const unmatchedSectionsBeforeSave = [...existingSectionsBeforeSave];
        const newSectionNames: string[] = [];

        // Compare the submitted section names with the existing names.
        // Case-insensitive comparison prevents changes in letter casing from being treated as new sections.
        for (const sectionName of sectionNames) {
            const matchingIndex = unmatchedSectionsBeforeSave.findIndex(
                (section) => section.name.toLowerCase() === sectionName.toLowerCase(),
            );

            if (matchingIndex !== -1) {
                unmatchedSectionsBeforeSave.splice(matchingIndex, 1);
            } else {
                newSectionNames.push(sectionName);
            }
        }

        // Determine whether this operation is creating a new project or updating an existing one.
        const isCreatingProject = editingProject === null;
        let savedProject: Project | null;

        // Save the project first so its ID is available when creating or updating sections.
        if (editingProject) {
            savedProject = await editProject(editingProject.id, projectData, {
                notify: false,
                refresh: false,
            });
        } else {
            savedProject = await addProject(projectData, { notify: false, refresh: false });
        }

        // Stop processing if the project could not be saved.
        if (!savedProject) {
            showToast(`Unable to save "${projectData.name}". Please try again.`, 'error');
            return null;
        }

        // Keep the newly created project selected if section creation needs to be retried.
        if (!editingProject) setEditingProject(savedProject);

        // Retrieve the existing sections belonging to the saved project.
        const existingSections = sections.filter(
            (section) => section.project_id === savedProject.id,
        );

        // Make a copy so matched sections can be removed without modifying the original array.
        const unmatchedSections = [...existingSections];
        const sectionAssignments: { name: string; sectionId: string | null }[] = [];

        // Match submitted section names with existing sections.
        // Matching sections retain their original IDs instead of being created again.
        for (const sectionName of sectionNames) {
            const matchingIndex = unmatchedSections.findIndex(
                (section) => section.name.toLowerCase() === sectionName.toLowerCase(),
            );

            if (matchingIndex !== -1) {
                // Remove the matched section from the unmatched list to prevent matching it twice.
                const matchingSection = unmatchedSections.splice(matchingIndex, 1)[0];

                // Keep the existing section ID so it can be updated later.
                sectionAssignments.push({ name: sectionName, sectionId: matchingSection.id });
            } else {
                // A null ID indicates that this section does not currently exist.
                sectionAssignments.push({ name: sectionName, sectionId: null });
            }
        }

        const failedSectionNames: string[] = [];

        // Identify submitted sections that do not have an existing ID.
        // These may represent newly created sections or renamed existing sections.
        const newAssignments = sectionAssignments.filter(
            (assignment) => assignment.sectionId === null,
        );

        // Match possible renamed sections with their previous IDs.
        // This helps preserve the original section records when a user changes their names.
        const renameCount = Math.min(unmatchedSections.length, newAssignments.length);

        for (let index = 0; index < renameCount; index++) {
            newAssignments[index].sectionId = unmatchedSections[index].id;
        }

        // Update existing sections or create new ones using their positions in the form.
        // The position value preserves the order in which the sections were submitted.
        for (let position = 0; position < sectionAssignments.length; position++) {
            const assignment = sectionAssignments[position];

            let success: boolean;

            if (assignment.sectionId) {
                // Update the existing section while retaining its ID.
                success = await editSection(
                    assignment.sectionId,
                    {
                        name: assignment.name,
                        position,
                    },
                    {
                        notify: false,
                    },
                );
            } else {
                // Create a new section when no existing section ID is available.
                success = await addSection(
                    {
                        project_id: savedProject.id,
                        name: assignment.name,
                        position,
                    },
                    {
                        notify: false,
                        recordAudit: !isCreatingProject,
                        refresh: false,
                    },
                );
            }

            // Keep track of unsuccessful operations so the user can review them.
            if (!success) {
                failedSectionNames.push(assignment.name);
            }
        }

        // Sections that remain unmatched after rename matching are treated as removed sections.
        const sectionsToDelete = unmatchedSections.slice(renameCount);

        // Delete existing sections that were removed from the submitted form.
        for (const section of sectionsToDelete) {
            const success = await removeSection(section.id, { notify: false });

            // Record failed deletions instead of silently ignoring them.
            if (!success) {
                failedSectionNames.push(section.name);
            }
        }

        // Refresh shared project and section data after all requested changes have been processed.
        // Refreshing once here avoids repeatedly reloading the same data after every operation.
        await refreshData();

        if (failedSectionNames.length === 0) {
            // Close the form and clear the selected project when all operations succeed.
            setShowForm(false);
            setEditingProject(null);

            // Store the success message so it can be displayed after the form closes.
            setPendingToast(
                isCreatingProject
                    ? `Project "${savedProject.name}" created successfully.`
                    : `Project "${savedProject.name}" updated successfully.`,
            );
        } else {
            // Inform the user that the project was saved but some section operations failed.
            showToast(
                `Project "${savedProject.name}" saved, but some section changes failed. Please review the form.`,
                'warning',
            );
        }

        // Return the failed section names so the form can identify which operations need attention.
        return failedSectionNames;
    }

    // Open the form for creating a new project.
    function handleCreate() {
        setEditingProject(null);
        setShowForm(true);
    }

    // Open the form with the selected project's existing information.
    function handleEdit(project: Project) {
        setEditingProject(project);
        setShowForm(true);
    }

    // Archive the selected project.
    // The project hook handles the actual archive operation.
    async function handleArchive(project: Project) {
        await removeProject(project.id, { refresh: false });
    }

    // Restore the selected project from the archived list.
    async function handleRestore(project: Project) {
        await restoreExistingProject(project.id, { refresh: false });
    }

    // Close the project form and clear the selected project.
    function handleCancel() {
        setShowForm(false);
        setEditingProject(null);
    }

    // Keep the page and its open dialog mounted while save operations refresh shared data.
    // This prevents the loading state from replacing the form during an update.
    if (isLoading && !showForm) {
        return <p>Loading projects...</p>;
    }

    // Display an error message and allow the user to retry loading the application data.
    if (error) {
        return (
            <div>
                <p role="alert">{error}</p>
                <button onClick={refreshData}>Try Again</button>
            </div>
        );
    }

    return (
        <div>
            <div className="project-page-header">
                <div className="project-page-heading">
                    <h1>Projects</h1>
                    <p>Progress across every project.</p>
                </div>
                <div className="project-page-header-actions">
                    <button onClick={handleCreate}>Create Project</button>
                    <button onClick={toggleProjectView} aria-pressed={showArchived}>
                        {showArchived ? 'Show Active' : 'Show Archived'}
                    </button>
                </div>
            </div>

            {/* Display tag management on the Projects page.
                Keeping it here allows users to manage tags without navigating to a separate page. */}
            <TagManager />

            {showForm && (
                <ProjectForm
                    project={editingProject}
                    // When creating a project, the form receives an empty sections array.
                    // When editing a project, it receives only sections belonging to that project.
                    sections={
                        editingProject
                            ? sections.filter((section) => section.project_id === editingProject.id)
                            : []
                    }
                    teams={teams}
                    onSubmit={handleFormSubmit}
                    onCancel={handleCancel}
                />
            )}

            {displayedProjects.length === 0 ? (
                // Show a different empty-state message depending on the selected project view.
                <p className="project-empty-state">
                    {showArchived
                        ? 'No archived projects found.'
                        : 'No projects found. Create your first project.'}
                </p>
            ) : (
                <div className="project-list">
                    {displayedProjects.map((project) => {
                        // Only display sections belonging to the current project.
                        const projectSections = sections.filter(
                            (section) => section.project_id === project.id,
                        );

                        // Calculate the task completion progress for this project.
                        const projectProgress = getProjectProgress(tasks, project.id);

                        return (
                            <article
                                className="project-card"
                                key={project.id}
                                style={{
                                    borderTop: `6.5px solid ${project.color ?? '#ccc'}`,
                                    opacity: showArchived ? 0.5 : 1,
                                }}
                            >
                                <header
                                    className="project-card-header"
                                    style={{ marginBottom: '16px' }}
                                >
                                    <h2>{project.name}</h2>
                                </header>

                                <div className="project-details">
                                    <p className="project-description">
                                        {project.description ?? 'No description provided.'}
                                    </p>
                                    <p className="project-dates">
                                        {/* Format project dates consistently for display. */}
                                        <time>
                                            {formatDateOnly(project.start_date)} to{' '}
                                            {formatDateOnly(project.end_date)}
                                        </time>
                                    </p>
                                    <dl className="project-meta">
                                        <div className="project-meta-row">
                                            <dt>Status:</dt>
                                            <dd>{project.archived_at ? 'Archived' : 'Active'}</dd>
                                        </div>
                                        <div className="project-meta-row">
                                            <dt>Project type:</dt>
                                            <dd>{project.team_id ? 'Team' : 'Personal'}</dd>
                                        </div>
                                        {project.team_id && (
                                            <div className="project-meta-row">
                                                <dt>Team:</dt>
                                                <dd>{getTeamName(project.team_id)}</dd>
                                                <p>
                                                    To view a team's members, go to the{' '}
                                                    <strong>Teams</strong> page and locate the
                                                    respective team card.
                                                </p>
                                            </div>
                                        )}
                                    </dl>

                                    {/* Display the project's task completion progress. */}
                                    <div className="project-progress">
                                        <div className="project-progress-label">
                                            <span>
                                                {projectProgress.completedTasks} of{' '}
                                                {projectProgress.totalTasks} tasks completed
                                            </span>
                                            <span>{projectProgress.percentage}%</span>
                                        </div>

                                        {/* The progress element visually represents the completion
                                            percentage, with the project's colour used as its accent. */}
                                        <progress
                                            className="project-progress-bar"
                                            value={projectProgress.percentage}
                                            max={100}
                                            aria-label={`${project.name} task completion progress`}
                                            style={{ accentColor: project.color ?? '#ccc' }}
                                        />
                                    </div>
                                </div>

                                {/* Display sections belonging to this project.
                                    Each section uses its unique ID as the React key. */}
                                <div className="project-sections">
                                    <h3>Sections</h3>
                                    {projectSections.length === 0 ? (
                                        <p>No sections created yet.</p>
                                    ) : (
                                        <ul>
                                            {projectSections.map((section) => (
                                                <li key={section.id}>{section.name}</li>
                                            ))}
                                        </ul>
                                    )}
                                </div>

                                <div className="project-card-actions">
                                    {showArchived ? (
                                        // Archived projects provide a restore action instead of normal project actions.
                                        <button onClick={() => handleRestore(project)}>
                                            Restore
                                        </button>
                                    ) : (
                                        <div>
                                            {/* Navigate to the task list with this project's ID in the URL.
                                                The task page can use this parameter to filter its tasks. */}
                                            <button
                                                onClick={() =>
                                                    navigate(`/tasks?projectId=${project.id}`)
                                                }
                                            >
                                                View Tasks
                                            </button>
                                            <button onClick={() => handleEdit(project)}>
                                                Edit
                                            </button>
                                            <button onClick={() => handleArchive(project)}>
                                                Archive
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
