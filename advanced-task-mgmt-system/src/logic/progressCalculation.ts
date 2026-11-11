import type { Task } from '../types/task';

// Store the progress information returned for one project.
export interface ProjectProgress {
    totalTasks: number;
    completedTasks: number;
    percentage: number;
}

// Calculate the completion progress for a specific project.
export function getProjectProgress(tasks: Task[], projectId: string): ProjectProgress {
    // Only count active tasks that belong to this project.
    // Parent Task ID are excluded because the subtasks are not counted to be involved in the project card.
    // Archived tasks are excluded because they are no longer active work.
    // Deleted tasks are also excluded, even though StateContext already filters them.
    const projectTasks = tasks.filter(
        (task) =>
            task.project_id === projectId &&
            task.parent_task_id === null &&
            task.archived_at === null &&
            task.deleted_at === null,
    );

    // Count tasks whose status is Done.
    const completedTasks = projectTasks.filter((task) => task.status === 'Done').length;

    // Avoid dividing by zero when a project has no active tasks.
    const percentage =
        projectTasks.length === 0 ? 0 : Math.round((completedTasks / projectTasks.length) * 100);

    // Return all three values so the UI can display useful progress information.
    return { totalTasks: projectTasks.length, completedTasks, percentage };
}
