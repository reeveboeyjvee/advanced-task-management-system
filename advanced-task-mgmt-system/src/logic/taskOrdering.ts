import type { Task } from '../types/task';

// Get the number used to order a task inside its Kanban column.
// Tasks without a saved position fall back to their creation time, newest first,
// which is the order the board used before positions existed.
export function getTaskPosition(task: Task): number {
    return task.position ?? -new Date(task.created_at).getTime() / 1000;
}

// Sort the tasks of one column from top to bottom (smallest position first).
export function sortTasksByPosition(tasks: Task[]): Task[] {
    return [...tasks].sort((a, b) => {
        const difference = getTaskPosition(a) - getTaskPosition(b);
        if (difference !== 0) return difference;

        // Two tasks with the same position: keep the newest first so the order is stable.
        return a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0;
    });
}

// Work out the position number for a card dropped into a column.
//
// otherTasks : the tasks already in the column, top to bottom, WITHOUT the dragged task.
// slot       : where the card goes. 0 = very top, otherTasks.length = very bottom,
//              anything in between = between two cards.
export function calculateDropPosition(otherTasks: Task[], slot: number): number {
    const count = otherTasks.length;

    // Empty column: any number works because there is nothing to compare with.
    if (count === 0) return 0;

    // Top of the column: go just above the first card.
    if (slot <= 0) return getTaskPosition(otherTasks[0]) - 1;

    // Bottom of the column: go just below the last card.
    if (slot >= count) return getTaskPosition(otherTasks[count - 1]) + 1;

    // Between two cards: use the number exactly halfway between them.
    return (getTaskPosition(otherTasks[slot - 1]) + getTaskPosition(otherTasks[slot])) / 2;
}
