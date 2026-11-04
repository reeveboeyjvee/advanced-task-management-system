import { createProject, updateProject, deleteProject, type CreateProjectInput, 
    type UpdateProjectInput } from "../api/projectApi";
import type { Project } from "../types/project";
import { useAppState } from "../state/StateContext";
import { useToast } from "../state/ToastContext";

export function useProjects() {
    const { refreshData } = useAppState();
    const { showToast } = useToast();

    // Create a project and return its saved database record
    async function addProject(project: CreateProjectInput): Promise<Project | null> {
        try {
            const createdProject = await createProject(project);
            await refreshData();
            showToast("Project created successfully.", "success");
            return createdProject;
        } catch (error) {
            console.error("Unable to create project:", error);
            showToast("Failed to create project.", "error");
            return null;
        }
    }

    // Update a project and return its saved database record
    async function editProject(projectId: string, updates: UpdateProjectInput): Promise<Project | null> {
        try {
            const updatedProject = await updateProject(projectId, updates);
            await refreshData();
            showToast("Project updated successfully.", "success");
            return updatedProject;
        } catch (error) {
            console.error("Unable to update project:", error);
            showToast("Project update failed.", "error");
            return null;
        }
    }

    // Delete a project using its ID
    async function removeProject(projectId: string): Promise<boolean> {
        try {
            await deleteProject(projectId);
            await refreshData();
            showToast("Project deleted successfully.", "success");
            return true;
        } catch (error) { 
            console.error("Unable to delete project:", error);
            showToast("Failed to delete project.", "error");
            return false;
        }
    }

    return { addProject, editProject, removeProject }
}