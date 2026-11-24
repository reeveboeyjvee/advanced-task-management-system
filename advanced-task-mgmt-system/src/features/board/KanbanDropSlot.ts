import type { TaskStatus } from '../../types/task';

// Where the dragged card would be dropped right now.
export interface DropSlot {
    // The column (status) the pointer is over.
    status: TaskStatus;
    // 0 = top of the column, 1 = after the first card, ... cards.length = bottom.
    // Counted WITHOUT the dragged card itself.
    index: number;
    // ID of the task currently being dragged.
    draggedTaskId: string;
    // Height of the dragged card, used to size the placeholder.
    placeholderHeight: number;
}

// Work out which slot of a column the pointer is closest to.
// The pointer is "above" a card when it is in the top half of that card.
export function getDropSlot(
    columnElement: Element,
    draggedTaskId: string,
    pointerY: number,
): { index: number; placeholderHeight: number } {
    // Retrieve the scrollable area containing the task cards.
    const contentElement = columnElement.querySelector<HTMLElement>('.kanban-column-content');

    if (!contentElement) {
        return { index: 0, placeholderHeight: 120 };
    }

    // Every card in this column except the one being dragged.
    // (Each card wrapper is marked with data-task-id in TaskCard.)
    const cards = Array.from(contentElement.querySelectorAll<HTMLElement>('[data-task-id]')).filter(
        (card) => card.dataset.taskId !== draggedTaskId,
    );

    // Retrieve the dragged card's height so the placeholder matches its dimensions.
    const draggedCard = Array.from(document.querySelectorAll<HTMLElement>('[data-task-id]')).find(
        (card) => card.dataset.taskId === draggedTaskId,
    );

    const placeholderHeight = draggedCard?.getBoundingClientRect().height ?? 120;

    // Find the first card whose middle is below the pointer.
    // If there is none, the pointer is below every card, so the slot is the bottom.
    let index = cards.length;

    for (let position = 0; position < cards.length; position++) {
        const rect = cards[position].getBoundingClientRect();

        if (pointerY < rect.top + rect.height / 2) {
            index = position;
            break;
        }
    }

    return { index, placeholderHeight };
}

// True when two slots point at exactly the same place (used to skip pointless re-renders).
export function isSameDropSlot(a: DropSlot | null, b: DropSlot | null): boolean {
    if (a === null || b === null) return a === b;

    return (
        a.status === b.status &&
        a.index === b.index &&
        a.draggedTaskId === b.draggedTaskId &&
        a.placeholderHeight === b.placeholderHeight
    );
}
