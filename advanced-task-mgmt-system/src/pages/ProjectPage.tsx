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
    // Store the selected project view in the URL so reloads and shared links keep it.
    const [searchParams, setSearchParams] = useSearchParams();
    const [pendingToast, setPendingToast] = useState<string | null>(null);
    const navigate = useNavigate();
    const { tasks } = useTaskState();
    const { projects, archivedProjects, sections } = useProjectState();
    const { isLoading, error, refreshData } = useAppStatus();
    const { addProject, editProject, removeProject, restoreExistingProject } = useProjects();
    const { addSection, editSection, removeSection } = useSections();
    const { showToast } = useToast();
    const { teams } = useTeams();

    const [showForm, setShowForm] = useState(false);
    const [editingProject, setEditingProject] = useState<Project | null>(null);
    const showArchived = searchParams.get('view') === 'archived';
    const displayedProjects = showArchived ? archivedProjects : projects;

    useEffect(() => {
        if (!pendingToast || showForm) return;

        showToast(pendingToast, 'success');
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setPendingToast(null);
    }, [pendingToast, showForm, showToast]);

    // Find a team's name from its ID. Returns null for personal projects.
    function getTeamName(teamId: string | null): string | null {
        if (!teamId) return null;
        return teams.find((team) => team.id === teamId)?.name ?? 'Unknown team';
    }

    function toggleProjectView() {
        setSearchParams((currentParams) => {
            const nextParams = new URLSearchParams(currentParams);
            if (showArchived) {
                nextParams.delete('view');
            } else {
                nextParams.set('view', 'archived');
            }
            return nextParams;
        });
    }

    // Handle creating or updating a project.
    async function handleFormSubmit(
        projectData: CreateProjectInput,
        sectionNames: string[],
    ): Promise<string[] | null | false> {
        // Check whether any existing sections will be permanently deleted.
        const existingSectionsBeforeSave = editingProject
            ? sections.filter((section) => section.project_id === editingProject.id)
            : [];

        const unmatchedSectionsBeforeSave = [...existingSectionsBeforeSave];
        const newSectionNames: string[] = [];

        // Match existing section names before checking for deletions.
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

        const isCreatingProject = editingProject === null;
        let savedProject: Project | null;

        if (editingProject) {
            savedProject = await editProject(editingProject.id, projectData, {
                notify: false,
                refresh: false,
            });
        } else {
            savedProject = await addProject(projectData, { notify: false, refresh: false });
        }

        if (!savedProject) {
            showToast(`Unable to save "${projectData.name}". Please try again.`, 'error');
            return null;
        }

        // Keep the saved project selected if section creation needs to be retried.
        if (!editingProject) setEditingProject(savedProject);

        const existingSections = sections.filter(
            (section) => section.project_id === savedProject.id,
        );

        const unmatchedSections = [...existingSections];
        const sectionAssignments: { name: string; sectionId: string | null }[] = [];

        // Match submitted names with existing sections first.
        for (const sectionName of sectionNames) {
            const matchingIndex = unmatchedSections.findIndex(
                (section) => section.name.toLowerCase() === sectionName.toLowerCase(),
            );

            if (matchingIndex !== -1) {
                const matchingSection = unmatchedSections.splice(matchingIndex, 1)[0];
                sectionAssignments.push({ name: sectionName, sectionId: matchingSection.id });
            } else {
                sectionAssignments.push({ name: sectionName, sectionId: null });
            }
        }

        const failedSectionNames: string[] = [];

        // Match renamed sections with their previous IDs.
        const newAssignments = sectionAssignments.filter(
            (assignment) => assignment.sectionId === null,
        );

        const renameCount = Math.min(unmatchedSections.length, newAssignments.length);

        for (let index = 0; index < renameCount; index++) {
            newAssignments[index].sectionId = unmatchedSections[index].id;
        }

        // Update or create sections using their textarea positions.
        for (let position = 0; position < sectionAssignments.length; position++) {
            const assignment = sectionAssignments[position];

            let success: boolean;

            if (assignment.sectionId) {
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

            if (!success) {
                failedSectionNames.push(assignment.name);
            }
        }

        // Identify sections that were removed rather than renamed.
        const sectionsToDelete = unmatchedSections.slice(renameCount);

        // Delete existing sections that were removed.
        for (const section of sectionsToDelete) {
            const success = await removeSection(section.id, { notify: false });

            if (!success) {
                failedSectionNames.push(section.name);
            }
        }

        // Refresh shared project and section data once after all changes.
        await refreshData();

        if (failedSectionNames.length === 0) {
            setShowForm(false);
            setEditingProject(null);
            setPendingToast(
                isCreatingProject
                    ? `Project "${savedProject.name}" created successfully.`
                    : `Project "${savedProject.name}" updated successfully.`,
            );
        } else {
            showToast(
                `Project "${savedProject.name}" saved, but some section changes failed. Please review the form.`,
                'warning',
            );
        }

        return failedSectionNames;
    }

    // Open the form for creating a project.
    function handleCreate() {
        setEditingProject(null);
        setShowForm(true);
    }

    // Open the form with existing project information.
    function handleEdit(project: Project) {
        setEditingProject(project);
        setShowForm(true);
    }

    // Confirm before archiving a project.
    async function handleArchive(project: Project) {
        await removeProject(project.id, { refresh: false });
    }

    // Confirm before restoring an archived project.
    async function handleRestore(project: Project) {
        await restoreExistingProject(project.id, { refresh: false });
    }

    // Close the project form
    function handleCancel() {
        setShowForm(false);
        setEditingProject(null);
    }

    // Keep the page and its open dialog mounted while save operations refresh shared data
    if (isLoading && !showForm) {
        return <p>Loading projects...</p>;
    }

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
                    // When editing a project, the form receives only that project's existing sections.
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
                <p className="project-empty-state">
                    {showArchived
                        ? 'No archived projects found.'
                        : 'No projects found. Create your first project.'}
                </p>
            ) : (
                <div className="project-list">
                    {displayedProjects.map((project) => {
                        // Only display sections belonging to this project
                        const projectSections = sections.filter(
                            (section) => section.project_id === project.id,
                        );

                        // Calculate the completion progress for this project.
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
                                            percentage. */}
                                        <progress
                                            className="project-progress-bar"
                                            value={projectProgress.percentage}
                                            max={100}
                                            aria-label={`${project.name} task completion progress`}
                                            style={{ accentColor: project.color ?? '#ccc' }}
                                        />
                                    </div>
                                </div>

                                {/* Display sections belonging to this project */}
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
                                        <button onClick={() => handleRestore(project)}>
                                            Restore
                                        </button>
                                    ) : (
                                        <div>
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
