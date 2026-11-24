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
    notify?: boolean;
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
            const createdProject = await createProject(project);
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
            const updatedProject = await updateProject(projectId, updates);
            await refreshData();
            if (options.notify !== false) {
                showToast(`Project "${updatedProject.name}" updated successfully.`, 'success');
            }
            return updatedProject;
        } catch (error) {
            console.error('Unable to update project:', error);
            if (options.notify !== false) {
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
            const archivedProject = await archiveProject(projectId);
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
        const projectName =
            archivedProjects.find((project) => project.id === projectId)?.name ?? 'project';
        try {
            const restoredProject = await restoreProject(projectId);
            if (options.refresh === false) {
                updateProjectArchiveState(restoredProject);
            } else {
                await refreshData();
            }
            if (options.notify !== false) {
                showToast(`Project "${projectName}" restored successfully.`, 'success');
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
