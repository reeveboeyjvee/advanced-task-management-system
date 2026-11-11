import { useEffect, useRef, useState } from 'react';

interface RenameViewDialogProps {
    isOpen: boolean;
    initialName: string;
    onClose: () => void;
    onRename: (name: string) => void;
}

function RenameViewDialog({ isOpen, initialName, onClose, onRename }: RenameViewDialogProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const [name, setName] = useState(initialName);

    // Open or close the dialog when its visibility changes.
    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        if (isOpen && !dialog.open) {
            dialog.showModal();
        } else if (!isOpen && dialog.open) {
            dialog.close();
        }
    }, [isOpen]);

    // Load the selected saved view's current name.
    useEffect(() => {
        if (isOpen) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setName(initialName);
        }
    }, [isOpen, initialName]);

    function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();

        const trimmedName = name.trim();

        if (!trimmedName) return;

        onRename(trimmedName);
    }

    return (
        <dialog
            ref={dialogRef}
            className="save-view-dialog"
            aria-labelledby="rename-view-dialog-title"
            onCancel={(e) => {
                e.preventDefault();
                onClose();
            }}
            onClick={(e) => {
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
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Enter view name"
                        maxLength={100}
                        required
                        autoFocus
                    />
                </div>
                <div className="save-view-form-actions">
                    <button type="button" className="save-view-cancel" onClick={onClose}>
                        Cancel
                    </button>
                    <button
                        type="submit"
                        className="save-view-submit"
                        disabled={!name.trim() || name.trim() === initialName.trim()}
                    >
                        Rename
                    </button>
                </div>
            </form>
        </dialog>
    );
}

export default RenameViewDialog;
