import type { ReactNode } from 'react';
import { useDroppable } from '@dnd-kit/react';
import type { TaskStatus } from '../../types/task';

// Define the information required to display one Kanban status column.
interface KanbanColumnProps {
    status: TaskStatus;
    children: ReactNode;
    // Height (in pixels, from the top of the column) of the drop indicator line.
    // null means no card is being dragged over this column, so no line is shown.
    dropLineTop?: number | null;
}

// Display a status column and register it as a valid drag-and-drop destination.
export default function KanbanColumn({ status, children, dropLineTop = null }: KanbanColumnProps) {
    // Register this column with dnd-kit using its task status as a unique ID.
    // The returned ref connects the column's DOM element to the drop target.
    const { ref, isDropTarget } = useDroppable({ id: status });

    return (
        <div ref={ref} className={`kanban-column${isDropTarget ? ' kanban-column-over' : ''}`}>
            <h2>{status}</h2>
            {children}

            {/*
                Thin line showing where the dragged card will land: at the top,
                between two cards or at the bottom of this column.
                It is positioned absolutely, so it never moves the cards around.
            */}
            {dropLineTop !== null && (
                <div className="kanban-drop-line" style={{ top: dropLineTop }} aria-hidden="true" />
            )}
        </div>
    )
}
