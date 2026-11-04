import { createProject, updateProject, archiveProject, restoreProject, type CreateProjectInput, 
    type UpdateProjectInput} from "../api/projectApi";
import type { Project } from "../types/project";
import { useAppState } from "../state/StateContext";
import { useToast } from "../state/ToastContext";

interface ProjectActionOptions {
    notify?: boolean;
}

export function useProjects() {
    const { refreshData } = useAppState();
    const { showToast } = useToast();

    // Create a project and return its saved database record.
    async function addProject(project: CreateProjectInput, options: ProjectActionOptions = {}): 
    Promise<Project | null> {
        try {
            const createdProject = await createProject(project);
            await refreshData();
            if (options.notify !== false) {
                showToast("Project created successfully.", "success");
            }
            return createdProject;
        } catch (error) {
            console.error("Unable to create project:", error);
            if (options.notify !== false) {
                showToast("Failed to create project.", "error");
            }
            return null;
        }
    }

    // Update a project and return its saved database record.
    async function editProject(projectId: string, updates: UpdateProjectInput, options: ProjectActionOptions = 
        {}): Promise<Project | null> {
        try {
            const updatedProject = await updateProject(projectId, updates);
            await refreshData();
            if (options.notify !== false) {
                showToast("Project updated successfully.", "success");
            }
            return updatedProject;
        } catch (error) {
            console.error("Unable to update project:", error);
            if (options.notify !== false) {
                showToast("Project update failed.", "error");
            }
            return null;
        }
    }

    // Archive a project without permanently deleting its database record.
    async function removeProject(projectId: string, options: ProjectActionOptions = {}): Promise<boolean> {
        try {
            await archiveProject(projectId);
            await refreshData();
            if (options.notify !== false) {
                showToast("Project archived successfully.", "success");
            }
            return true;
        } catch (error) {
            console.error("Unable to archive project:", error);
            if (options.notify !== false) {
                showToast("Failed to archive project.", "error");
            }
            return false;
        }
    }

    // Restore an archived project and refresh the shared application data.
    async function restoreExistingProject(projectId: string, options: ProjectActionOptions = {}): 
    Promise<boolean> {
        try {
            await restoreProject(projectId);
            await refreshData();
            if (options.notify !== false) {
                showToast("Project restored successfully.", "success");
            }
            return true;
        } catch (error) {
            console.error("Unable to restore project:", error);
            if (options.notify !== false) {
                showToast("Failed to restore project.", "error");
            }
            return false;
        }
    }

    return { addProject, editProject, removeProject, restoreExistingProject }
}