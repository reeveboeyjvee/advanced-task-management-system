import { Children, type ReactNode } from 'react';
import { useDroppable } from '@dnd-kit/react';
import type { TaskStatus } from '../../types/task';

// Define the information required to display one Kanban status column.
interface KanbanColumnProps {
    status: TaskStatus;
    children: ReactNode;
    // Index in the task list where the card-shaped placeholder should appear.
    // null means no card is being dragged over this column.
    dropPlaceholderIndex?: number | null;
    // Height of the dragged card, used to size the placeholder.
    dropPlaceholderHeight?: number;
}

// Display a status column and register it as a valid drag-and-drop destination.
export default function KanbanColumn({
    status,
    children,
    dropPlaceholderIndex = null,
    dropPlaceholderHeight = 120
}: KanbanColumnProps) {
    // Register this column with dnd-kit using its task status as a unique ID.
    // The returned ref connects the column's DOM element to the drop target.
    const { ref, isDropTarget } = useDroppable({ id: status });

    // Convert the task cards into an array so the placeholder can be inserted between them.
    const columnItems = Children.toArray(children);

    if (dropPlaceholderIndex !== null) {
        // Insert the placeholder at the calculated drop position.
        columnItems.splice(
            Math.min(dropPlaceholderIndex, columnItems.length),
            0,
            <div
                key="kanban-drop-placeholder"
                className="kanban-drop-placeholder"
                style={{ height: dropPlaceholderHeight }}
                aria-hidden="true"
            />
        );
    }

    return (
        <div
            ref={ref}
            className={`kanban-column${isDropTarget ? ' kanban-column-over' : ''}`}
        >
            <h2>{status}</h2>

            <div className="kanban-column-content">
                {columnItems}
            </div>
        </div>
    )
}