import type { TaskStatus } from '../../types/task';

// Where the dragged card would be dropped right now.
export interface DropSlot {
    // The column (status) the pointer is over.
    status: TaskStatus;
    // 0 = top of the column, 1 = after the first card, ... cards.length = bottom.
    // Counted WITHOUT the dragged card itself.
    index: number;
    // Height of the indicator line in pixels, measured from the top of the column.
    lineTop: number;
}

// Half of the 12px gap between cards, and half of the 3px indicator line.
const HALF_CARD_GAP = 6;
const HALF_LINE_HEIGHT = 1.5;

// Work out which slot of a column the pointer is closest to.
// The pointer is "above" a card when it is in the top half of that card.
export function getDropSlot(
    columnElement: Element,
    draggedTaskId: string,
    pointerY: number,
): { index: number; lineTop: number } {
    const columnRect = columnElement.getBoundingClientRect();
    // The indicator is positioned inside the column's border, so measure from there.
    const columnTop = columnRect.top + columnElement.clientTop;

    // Every card in this column except the one being dragged.
    // (Each card wrapper is marked with data-task-id in TaskCard.)
    const cards = Array.from(columnElement.querySelectorAll<HTMLElement>('[data-task-id]')).filter(
        (card) => card.dataset.taskId !== draggedTaskId,
    );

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

    // Place the line in the gap above the card it will sit in front of,
    // or in the gap below the last card when dropping at the bottom.
    let lineY: number;
    if (cards.length === 0) {
        // Empty column: put the line under the column title.
        const title = columnElement.querySelector('h2');
        lineY = (title ? title.getBoundingClientRect().bottom : columnRect.top) + 8;
    } else if (index < cards.length) {
        lineY = cards[index].getBoundingClientRect().top - HALF_CARD_GAP;
    } else {
        lineY = cards[cards.length - 1].getBoundingClientRect().bottom + HALF_CARD_GAP;
    }

    return { index, lineTop: lineY - columnTop - HALF_LINE_HEIGHT };
}

// True when two slots point at exactly the same place (used to skip pointless re-renders).
export function isSameDropSlot(a: DropSlot | null, b: DropSlot | null): boolean {
    if (a === null || b === null) return a === b;
    return a.status === b.status && a.index === b.index && a.lineTop === b.lineTop;
}
