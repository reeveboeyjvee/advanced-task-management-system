import { useEffect, useRef, useState } from 'react';

interface RenameViewDialogProps {
    isOpen: boolean;
    initialName: string;
    onClose: () => void;
    onRename: (name: string) => void;
}

export default function RenameViewDialog({
    isOpen,
    initialName,
    onClose,
    onRename,
}: RenameViewDialogProps) {
    // useRef provides access to the native HTML dialog element.
    const dialogRef = useRef<HTMLDialogElement>(null);

    // Store the name entered by the user.
    const [name, setName] = useState(initialName);

    // Open or close the dialog when its visibility changes.
    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        // Use the native dialog methods to show or hide the modal.
        // Check dialog.open first to avoid calling the methods unnecessarily.
        if (isOpen && !dialog.open) {
            dialog.showModal();

            // Keep focus on the dialog instead of automatically focusing the input.
            dialog.focus();
        } else if (!isOpen && dialog.open) {
            dialog.close();
        }
    }, [isOpen]);

    // Load the selected saved view's current name.
    useEffect(() => {
        // Restore the original name whenever the dialog opens or
        // the selected saved view changes.
        if (isOpen) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setName(initialName);
        }
    }, [isOpen, initialName]);

    // Keep keyboard focus within the open rename dialog.
    function handleDialogKeyDown(e: React.KeyboardEvent<HTMLDialogElement>) {
        // Only handle Tab navigation.
        if (e.key !== 'Tab') return;

        const dialog = dialogRef.current;
        if (!dialog) return;

        // Find all visible and enabled elements that can receive keyboard focus.
        // Exclude hidden elements and elements that should not be focusable.
        const focusableElements = Array.from(
            dialog.querySelectorAll<HTMLElement>(
                'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
            ),
        ).filter(
            (element) =>
                element.getAttribute('aria-hidden') !== 'true' &&
                element.getClientRects().length > 0,
        );

        // Keep focus on the dialog if there are no focusable elements.
        if (focusableElements.length === 0) {
            e.preventDefault();
            dialog.focus();
            return;
        }

        // Get the first and last focusable elements to control
        // where keyboard focus moves when reaching either end.
        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];
        const activeElement = document.activeElement;

        // Shift + Tab moves backwards. Wrap focus to the last element
        // when the user tries to move backwards from the first element.
        if (
            e.shiftKey &&
            (activeElement === firstElement || !dialog.contains(activeElement))
        ) {
            e.preventDefault();
            lastElement.focus();
        } else if (
            // Tab moves forwards. Wrap focus to the first element
            // when the user tries to move forwards from the last element.
            !e.shiftKey &&
            (activeElement === lastElement || !dialog.contains(activeElement))
        ) {
            e.preventDefault();
            firstElement.focus();
        }
    }

    // Handle the form submission when the user renames the saved view.
    function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        // Prevent the browser from refreshing the page on form submission.
        e.preventDefault();

        // Remove unnecessary spaces from the beginning and end of the name.
        const trimmedName = name.trim();

        // Do not allow an empty or whitespace-only name.
        if (!trimmedName) return;

        // Pass the cleaned name to the parent component to update the saved view.
        onRename(trimmedName);
    }

    return (
        <dialog
            ref={dialogRef}
            className="save-view-dialog"
            aria-labelledby="rename-view-dialog-title"
            onKeyDown={handleDialogKeyDown}
            tabIndex={-1}
            onCancel={(e) => {
                // Prevent the native dialog from closing before
                // the parent component handles the close action.
                e.preventDefault();
                onClose();
            }}
            onClick={(e) => {
                // Close the dialog only when the user clicks its backdrop,
                // not when clicking inside the dialog content.
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div className="saved-view-dialog-header">
                <h2 id="rename-view-dialog-title">Rename Saved View</h2>
                <p className="saved-view-dialog-description">
                    Enter a new name for this saved view.
                </p>
            </div>

            <form onSubmit={handleSubmit}>
                <div className="save-view-form-group">
                    <label htmlFor="rename-view-name">View Name</label>
                    <input
                        id="rename-view-name"
                        type="text"
                        value={name}
                        // Keep the input value synchronised with React state.
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Enter view name"
                        maxLength={100}
                        required
                    />
                </div>

                <div className="save-view-form-actions">
                    <button
                        type="button"
                        className="save-view-cancel"
                        onClick={onClose}
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        className="save-view-submit"
                        // Disable Rename when the name is empty or unchanged.
                        disabled={!name.trim() || name.trim() === initialName.trim()}
                    >
                        Rename
                    </button>
                </div>
            </form>
        </dialog>
    );
}