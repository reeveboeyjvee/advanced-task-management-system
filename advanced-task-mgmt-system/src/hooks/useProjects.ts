import { useAppState } from "../state/StateContext";
import { useToast } from "../state/ToastContext";
import {createProject, updateProject, deleteProject, type CreateProjectInput, type UpdateProjectInput} 
from "../api/projectApi";

export function useProjects() {
    const { refreshData } = useAppState();
    const { showToast } = useToast();

    // Create a project
    async function addProject(project: CreateProjectInput): Promise<boolean> {
        try {
            await createProject(project);
            await refreshData();
            showToast("Project created successfully.", "success");
            return true;
        } catch (error) {
            console.error("Unable to create project:", error);
            showToast("Failed to create project.", "error");
            return false;
        }
    }


    // Update an existing project
    async function editProject(projectId: string, updates: UpdateProjectInput): Promise<boolean> {
        try {
            await updateProject(projectId, updates);
            await refreshData();
            showToast("Project updated successfully.", "success");
            return true;
        } catch (error) {
            console.error("Unable to update project:", error);
            showToast("Failed to update project.", "error");
            return false;
        }
    }

    // Delete an existing project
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

    return {addProject, editProject, removeProject};
}