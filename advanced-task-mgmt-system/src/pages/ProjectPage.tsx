import { useState } from "react";
import { useAppState } from "../state/StateContext";
import { useProjects } from "../hooks/useProjects";
import ProjectForm from "../features/projects/ProjectForm";
import type { Project } from "../types/project";
import type { CreateProjectInput } from "../api/projectApi";

function formatProjectDate(date: string | null): string {
    if (!date) return "N/A";

    const parsedDate = new Date(`${date}T00:00:00`);
    if (Number.isNaN(parsedDate.getTime())) return date;

    return parsedDate.toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

export default function ProjectPage() {
    const { projects, isLoading, error, refreshData } = useAppState();
    const { addProject, editProject, removeProject } = useProjects();
    const [showForm, setShowForm] = useState(false);
    const [editingProject, setEditingProject] = useState<Project | null>(null);

    // Handle creating or updating a project.
    async function handleFormSubmit(projectData: CreateProjectInput) {
        let success: boolean;

        if (editingProject) {
            success = await editProject(editingProject.id, projectData);
        } else {
            success = await addProject(projectData);
        }

        if (success) {
            setShowForm(false);
            setEditingProject(null);
        }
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

    // Confirm before deleting a project.
    async function handleDelete(project: Project) {
        const confirmed = window.confirm(
            `Are you sure you want to delete "${project.name}"?\n\n` +
            "Its sections will be deleted. Tasks linked to this project " +
            "may remain but become detached from the project."
        );

        if (confirmed) {
            await removeProject(project.id);
        }
    }

    // Close the project form.
    function handleCancel() {
        setShowForm(false);
        setEditingProject(null);
    }

    if (isLoading) {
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
                <h1>Projects</h1>
                <button onClick={handleCreate}>Create Project</button>
            </div>

            {showForm && (
                <ProjectForm project={editingProject} onSubmit={handleFormSubmit} onCancel={handleCancel}/>
            )}

            {projects.length === 0 ? (
                <p className="project-empty-state">
                    No projects found. Create your first project.
                </p>
            ) : (
                <div className="project-list">
                    {projects.map((project) => (
                        <article className="project-card" key={project.id}
                            style={{
                                borderTop: `5px solid ${project.color ?? "#ccc"}`
                            }}>
                            <header className="project-card-header" style={{ marginBottom: "16px" }}>
                                <h2>{project.name}</h2>
                            </header>

                            <div className="project-details" 
                            style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                                <p style={{ lineHeight: 1.5 }}>
                                    {project.description ?? "No description provided."}
                                </p>
                                <p>
                                    <time>
                                        {formatProjectDate(project.start_date)} to {" "}
                                        {formatProjectDate(project.end_date)}
                                    </time>
                                </p>
                                <p><strong>{project.archived_at ? "Archived" : "Active"}</strong></p>
                            </div>

                            <div className="project-card-actions">
                                <button onClick={() => handleEdit(project)}>
                                    Edit
                                </button>
                                <button onClick={() => handleDelete(project)}>
                                    Delete
                                </button>
                            </div>
                        </article>
                    ))}
                </div>
            )}
        </div>
    );
}
