import {
    createProject,
    updateProject,
    archiveProject,
    restoreProject,
    type CreateProjectInput,
    type UpdateProjectInput,
} from '../api/projectApi';
import type { Project } from '../types/project';
import { useProjectState, useAppStatus } from '../state/StateContext';
import { useToast } from '../state/ToastContext';

interface ProjectActionOptions {
    // Allow callers to control whether an operation displays a toast message.
    notify?: boolean;

    // Allow callers to choose between refreshing all application data
    // and updating the project archive state directly.
    refresh?: boolean;
}

export function useProjects() {
    const { projects, archivedProjects, updateProjectArchiveState } = useProjectState();
    const { refreshData } = useAppStatus();
    const { showToast } = useToast();

    // Create a project and return its saved database record.
    async function addProject(
        project: CreateProjectInput,
        options: ProjectActionOptions = {},
    ): Promise<Project | null> {
        try {
            // Save the new project through the project API.
            const createdProject = await createProject(project);

            // Reload shared application data so the new project appears in the UI.
            await refreshData();

            if (options.notify !== false) {
                showToast(`Project "${createdProject.name}" created successfully.`, 'success');
            }
            return createdProject;
        } catch (error) {
            console.error('Unable to create project:', error);
            if (options.notify !== false) {
                showToast(`Failed to create project "${project.name}".`, 'error');
            }
            return null;
        }
    }

    // Update a project and return its saved database record.
    async function editProject(
        projectId: string,
        updates: UpdateProjectInput,
        options: ProjectActionOptions = {},
    ): Promise<Project | null> {
        try {
            // Apply the supplied changes to the selected project.
            const updatedProject = await updateProject(projectId, updates);

            // Refresh shared data to reflect the saved changes.
            await refreshData();

            if (options.notify !== false) {
                showToast(`Project "${updatedProject.name}" updated successfully.`, 'success');
            }
            return updatedProject;
        } catch (error) {
            console.error('Unable to update project:', error);
            if (options.notify !== false) {
                // Use the existing project name for the error message when available.
                showToast(
                    `Failed to update project "${
                        projects.find((project) => project.id === projectId)?.name ?? 'project'
                    }".`,
                    'error',
                );
            }
            return null;
        }
    }

    // Archive a project without permanently deleting its database record.
    async function removeProject(
        projectId: string,
        options: ProjectActionOptions = {},
    ): Promise<boolean> {
        try {
            // Mark the project as archived in the database.
            const archivedProject = await archiveProject(projectId);

            // Update only the archive state when a full data refresh is not required.
            if (options.refresh === false) {
                updateProjectArchiveState(archivedProject);
            } else {
                await refreshData();
            }

            if (options.notify !== false) {
                // Let the user undo the archive operation.
                showToast(`Project "${archivedProject.name}" archived successfully.`, 'success', {
                    label: 'Undo',
                    // Restore the project when the user clicks Undo.
                    onClick: () => {
                        restoreExistingProject(projectId, { refresh: false });
                    },
                });
            }
            return true;
        } catch (error) {
            console.error('Unable to archive project:', error);
            if (options.notify !== false) {
                showToast(
                    `Failed to archive project "${
                        projects.find((project) => project.id === projectId)?.name ?? 'project'
                    }".`,
                    'error',
                );
            }
            return false;
        }
    }

    // Restore an archived project and refresh the shared application data.
    async function restoreExistingProject(
        projectId: string,
        options: ProjectActionOptions = {},
    ): Promise<boolean> {
        // Get the project name before restoring it so it can be used in notifications.
        const projectName =
            archivedProjects.find((project) => project.id === projectId)?.name ?? 'project';
        try {
            // Restore the project in the database.
            const restoredProject = await restoreProject(projectId);

            // Update the archive state directly or reload all shared application data.
            if (options.refresh === false) {
                updateProjectArchiveState(restoredProject);
            } else {
                await refreshData();
            }

            if (options.notify !== false) {
                showToast(`Project "${restoredProject.name}" restored successfully.`, 'success');
            }
            return true;
        } catch (error) {
            console.error('Unable to restore project:', error);
            if (options.notify !== false) {
                showToast(`Failed to restore project "${projectName}".`, 'error');
            }
            return false;
        }
    }

    return { addProject, editProject, removeProject, restoreExistingProject };
}
