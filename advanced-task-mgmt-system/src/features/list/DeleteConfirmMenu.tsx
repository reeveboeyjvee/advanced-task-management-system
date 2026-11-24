import type { RefObject } from 'react';
import { createPortal } from 'react-dom';
import type { Task } from '../../types/task';

interface DeleteConfirmMenuProps {
    id: string;
    label: string;
    position: { top: number; left: number };
    menuRef: RefObject<HTMLDivElement | null>;
    // Tasks that depend on the task(s) being deleted.
    dependents: Task[];
    dependentsTitle: string;
    dependentsNote: string;
    confirmLabel: string;
    onConfirm: () => void;
    onCancel: () => void;
}

// Small fixed-position confirmation popup. It renders in a portal so the
// horizontally scrolling table cannot clip it.
export default function DeleteConfirmMenu({
    id,
    label,
    position,
    menuRef,
    dependents,
    dependentsTitle,
    dependentsNote,
    confirmLabel,
    onConfirm,
    onCancel,
}: DeleteConfirmMenuProps) {
    return createPortal(
        <div
            id={id}
            ref={menuRef}
            className="dropdown-menu task-delete-menu"
            role="group"
            aria-label={label}
            style={{ position: 'fixed', top: position.top, left: position.left, right: 'auto' }}
        >
            {dependents.length > 0 && (
                <div className="delete-dependency-warning" role="alert">
                    <strong>{dependentsTitle}</strong>
                    <ul>
                        {dependents.map((dependentTask) => (
                            <li key={dependentTask.id}>{dependentTask.title}</li>
                        ))}
                    </ul>
                    <p>{dependentsNote}</p>
                </div>
            )}
            <button type="button" className="dropdown-item delete-menu-confirm" onClick={onConfirm}>
                {confirmLabel}
            </button>
            <button type="button" className="dropdown-item" onClick={onCancel}>
                Cancel
            </button>
        </div>,
        document.body,
    );
}
