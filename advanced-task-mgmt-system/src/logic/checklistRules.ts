import type { Task } from '../types/task';
import type { ChecklistItem } from '../types/checklist';

// The checklist supports a maximum of three task levels.
export const MAX_CHECKLIST_DEPTH = 3;

// Store the completion information calculated from a parent's children.
export interface ChecklistProgress {
    totalItems: number;
    completedItems: number;
    percentage: number;
}

// Calculate how deeply a task is nested.
// A main task has depth 1, its child has depth 2, and so on.
export function getTaskDepth(task: Task, tasks: Task[]): number {
    let depth = 1;
    let currentParentId = task.parent_task_id;
    const visitedTaskIds = new Set<string>([task.id]);

    // Follow the parent_task_id links until reaching the main task.
    while (currentParentId !== null) {
        // Prevent an invalid circular parent relationship.
        if (visitedTaskIds.has(currentParentId)) {
            return MAX_CHECKLIST_DEPTH + 1;
        }

        visitedTaskIds.add(currentParentId);

        const parentTask = tasks.find((item) => item.id === currentParentId);

        if (!parentTask) {
            return MAX_CHECKLIST_DEPTH + 1;
        }

        depth++;
        currentParentId = parentTask.parent_task_id;
    }

    return depth;
}

// Check whether a task is allowed to contain another checklist item.
export function canAddChecklistItem(parentTask: Task, tasks: Task[]): boolean {
    const taskDepth = getTaskDepth(parentTask, tasks);

    return (
        parentTask.archived_at === null &&
        parentTask.deleted_at === null &&
        taskDepth < MAX_CHECKLIST_DEPTH
    );
}

// Check whether a checklist title contains valid text.
export function validateChecklistTitle(title: string): boolean {
    return title.trim().length > 0;
}

// Retrieve the direct checklist items belonging to a parent task.
export function getChecklistItems(parentTaskId: string, tasks: Task[]): Task[] {
    return tasks.filter(
        (task) =>
            task.parent_task_id === parentTaskId &&
            task.archived_at === null &&
            task.deleted_at === null,
    );
}

// Calculate completion progress using the parent's direct children.
export function getChecklistProgress(
    parentTaskId: string,
    tasks: Task[],
): ChecklistProgress | null {
    const checklistItems = getChecklistItems(parentTaskId, tasks);

    // Return null when the parent has no checklist items.
    if (checklistItems.length === 0) {
        return null;
    }

    // Count children whose status is Done.
    const completedItems = checklistItems.filter((item) => item.status === 'Done').length;

    // Convert the completed item count into a percentage.
    const percentage = Math.round((completedItems / checklistItems.length) * 100);

    return { totalItems: checklistItems.length, completedItems, percentage };
}

// Calculate completion progress using individual checklist items.
export function getChecklistItemProgress(
    checklistItems: ChecklistItem[],
): ChecklistProgress | null {
    // Return null when there are no checklist items.
    if (checklistItems.length === 0) {
        return null;
    }

    // Count checklist items that have been marked as completed.
    const completedItems = checklistItems.filter((item) => item.is_completed).length;

    // Calculate the percentage of completed checklist items.
    const percentage = Math.round((completedItems / checklistItems.length) * 100);

    return { totalItems: checklistItems.length, completedItems, percentage };
}
