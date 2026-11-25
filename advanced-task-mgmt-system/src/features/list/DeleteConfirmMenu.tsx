import { useEffect, type RefObject } from 'react';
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
    // Keep keyboard focus inside the delete confirmation menu.
    useEffect(() => {
        const menu = menuRef.current;
        if (!menu) return;

        // Get all enabled buttons inside the menu so keyboard focus
        // can move between the confirmation and cancellation actions.
        const buttons = menu.querySelectorAll<HTMLButtonElement>(
            'button:not(:disabled)',
        );

        const firstButton = buttons[0];
        const lastButton = buttons[buttons.length - 1];

        // Focus Cancel first to avoid immediately focusing the destructive action.
        lastButton?.focus();

        function handleKeyDown(event: KeyboardEvent) {
            if (event.key !== 'Tab' || !firstButton || !lastButton) return;

            // Keep Tab within the confirmation buttons.
            // Shift + Tab from the first button moves to the last button.
            if (event.shiftKey && document.activeElement === firstButton) {
                event.preventDefault();
                lastButton.focus();
            } else if (
                // Tab from the last button moves back to the first button.
                !event.shiftKey &&
                document.activeElement === lastButton
            ) {
                event.preventDefault();
                firstButton.focus();
            }
        }

        // Listen for keyboard navigation while the menu is open.
        menu.addEventListener('keydown', handleKeyDown);

        // Remove the event listener when the component unmounts or the
        // effect runs again, preventing unnecessary event listeners.
        return () => {
            menu.removeEventListener('keydown', handleKeyDown);
        };
    }, [menuRef]);

    // Check whether other tasks depend on the task(s) being deleted.
    // This determines whether the dependency warning should be displayed.
    const hasDependents = dependents.length > 0;

    return createPortal(
        <div
            id={id}
            ref={menuRef}
            className={`dropdown-menu task-delete-menu${
                hasDependents ? ' task-delete-menu--with-dependents' : ''
            }`}
            role="dialog"
            aria-modal="true"
            aria-label={label}
            style={{
                position: 'fixed',
                top: position.top,
                left: position.left,
                right: 'auto',
            }}
        >
            {hasDependents && (
                // Show a warning when other tasks depend on the task(s)
                // being deleted, so the user can review the affected tasks.
                <div className="delete-dependency-warning" role="alert">
                    <strong>
                        <span aria-hidden="true">⚠ </span>
                        {dependentsTitle}
                    </strong>
                    <ul>
                        {dependents.map((dependentTask) => (
                            // Use the task ID as the key so React can
                            // identify each dependent task in the list.
                            <li key={dependentTask.id}>{dependentTask.title}</li>
                        ))}
                    </ul>
                    <p>{dependentsNote}</p>
                </div>
            )}

            <div className="delete-menu-actions">
                <button
                    type="button"
                    className="dropdown-item delete-menu-confirm"
                    onClick={onConfirm}
                >
                    {confirmLabel}
                </button>
                <button
                    type="button"
                    className="dropdown-item"
                    onClick={onCancel}
                >
                    Cancel
                </button>
            </div>
        </div>,
        // Render the popup directly inside document.body instead of inside
        // its parent table, preventing the table's overflow from clipping it.
        document.body,
    );
}