import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTags } from '../../hooks/useTags';
import type { Tag } from '../../types/tag';

export default function TagManager() {
    const { tags, isLoading, error, refreshTags, addTag, editTag, removeTag } = useTags();

    const [showForm, setShowForm] = useState(false);
    const [editingTag, setEditingTag] = useState<Tag | null>(null);
    const [name, setName] = useState('');
    const [color, setColor] = useState('#6366f1');
    const [isSaving, setIsSaving] = useState(false);

    // Stores a reference to the native dialog so we can control its open and close methods.
    const dialogRef = useRef<HTMLDialogElement>(null);

    // Stores the Create Tag button so keyboard focus can return to it after the dialog closes.
    const createButtonRef = useRef<HTMLButtonElement>(null);

    // Synchronizes the React state with the native dialog's open state.
    // The dialog must use showModal() to open as a modal and provide its built-in focus behavior.
    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        if (showForm && !dialog.open) {
            dialog.showModal();
        } else if (!showForm && dialog.open) {
            dialog.close();
        }
    }, [showForm]);

    function handleCreate() {
        // Clear the previous form values so a new tag starts with the default settings.
        setEditingTag(null);
        setName('');
        setColor('#6366f1');
        setShowForm(true);
    }

    function handleEdit(tag: Tag) {
        // Keep the selected tag so the form knows which record should be updated.
        // Populate the fields with its existing values instead of starting with an empty form.
        setEditingTag(tag);
        setName(tag.name);
        setColor(tag.color ?? '#6366f1');
        setShowForm(true);
    }

    function handleCancel() {
        // Reset the form state so the next time it opens, it does not contain old values.
        setShowForm(false);
        setEditingTag(null);
        setName('');
        setColor('#6366f1');

        // Return keyboard focus to the button that opened the dialog.
        // This helps keyboard users continue from where they started.
        createButtonRef.current?.focus();
    }

    function handleDialogKeyDown(e: React.KeyboardEvent<HTMLDialogElement>) {
        // Only handle Tab navigation because other keys do not need focus wrapping.
        if (e.key !== 'Tab') return;

        const dialog = dialogRef.current;
        if (!dialog) return;

        // Find enabled form controls inside the dialog that can receive keyboard focus.
        // Keeping the search inside the dialog prevents unrelated page controls from being included.
        const focusableElements = Array.from(
            dialog.querySelectorAll<HTMLElement>(
                'input:not(:disabled), button:not(:disabled), select:not(:disabled), textarea:not(:disabled)',
            ),
        );

        if (focusableElements.length === 0) return;

        // The first and last controls are used to wrap focus within the dialog.
        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];

        // If Shift+Tab is pressed on the first control, move focus to the last control.
        if (e.shiftKey && document.activeElement === firstElement) {
            e.preventDefault();
            lastElement.focus();
        } else if (!e.shiftKey && document.activeElement === lastElement) {
            // If Tab is pressed on the last control, move focus back to the first control.
            // This prevents keyboard focus from leaving the dialog through normal Tab navigation.
            e.preventDefault();
            firstElement.focus();
        }
    }

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        // Prevent the browser from reloading the page when the form is submitted.
        e.preventDefault();

        // Remove spaces from the beginning and end before saving the tag name.
        const trimmedName = name.trim();

        // Stop submission if the name contains only spaces or is empty.
        if (!trimmedName) return;

        // Disable the submit and cancel buttons while the database operation is running.
        setIsSaving(true);

        try {
            let success: boolean;

            if (editingTag) {
                // Update the existing tag using its ID when the form is in edit mode.
                success = await editTag(editingTag.id, { name: trimmedName, color });
            } else {
                // Create a new tag when no existing tag is selected.
                // Boolean converts the returned value into true or false to indicate success.
                success = Boolean(await addTag({ name: trimmedName, color }));
            }

            // Close and reset the form only after the operation succeeds.
            if (success) {
                handleCancel();
            }
        } finally {
            // Restore the buttons even if the save operation fails.
            setIsSaving(false);
        }
    }

    async function handleDelete(tag: Tag) {
        // Pass the selected tag's ID to the hook so it can remove the correct tag.
        await removeTag(tag.id);
    }

    return (
        <div>
            <section className="tag-manager">
                <div className="tag-manager-header">
                    <div>
                        <h2>Tags</h2>
                        <p>Create and manage tags used to organize tasks.</p>
                    </div>

                    <button ref={createButtonRef} type="button" onClick={handleCreate}>
                        Create Tag
                    </button>
                </div>

                {/* Show the loading message only when there are no tags to display yet. */}
                {isLoading && tags.length === 0 && <p>Loading tags...</p>}

                {error && (
                    <div>
                        {/* role="alert" announces the error to screen readers when it appears. */}
                        <p role="alert">{error}</p>
                        <button onClick={refreshTags}>Try Again</button>
                    </div>
                )}

                {tags.length > 0 && (
                    <div className="tag-manager-list">
                        {tags.map((tag) => (
                            // Use the tag ID as the key so React can identify each list item.
                            <article className="tag-manager-item" key={tag.id}>
                                <div className="tag-manager-item-info">
                                    <span
                                        className="tag-color-indicator"
                                        style={{ backgroundColor: tag.color ?? '#ccc' }}
                                        // The color indicator is decorative because the tag name is shown beside it.
                                        aria-hidden="true"
                                    />
                                    <span>{tag.name}</span>
                                </div>

                                <div className="tag-manager-item-actions">
                                    <button type="button" onClick={() => handleEdit(tag)}>
                                        Edit
                                    </button>
                                    <button type="button" onClick={() => handleDelete(tag)}>
                                        Delete
                                    </button>
                                </div>
                            </article>
                        ))}
                    </div>
                )}

                {/* Show the empty state only after loading finishes and no error occurred. */}
                {!isLoading && !error && tags.length === 0 && <p>No tags created yet.</p>}
            </section>

            {/* Keep the dialog outside the tag-manager section so it does not inherit that section's button styles.
                Reuse the project dialog classes to maintain a consistent appearance across forms. */}
            <dialog
                ref={dialogRef}
                className="project-form-dialog"
                // Connect the dialog to its visible heading for screen reader users.
                aria-labelledby="tag-dialog-title"
                onKeyDown={handleDialogKeyDown}
                // Prevent the browser from closing the dialog automatically with Escape.
                // Our handler closes it through React state so the form stays synchronized.
                onCancel={(e) => {
                    e.preventDefault();
                    if (!isSaving) handleCancel();
                }}
                // Close the dialog when the user clicks the backdrop outside its content.
                // Checking the target prevents clicks inside the dialog from closing it.
                onClick={(e) => {
                    if (e.target === e.currentTarget && !isSaving) handleCancel();
                }}
            >
                {/* Render the form only while the dialog is being used.
                    This keeps the form content out of the page when it is not needed. */}
                {showForm && (
                    <form onSubmit={handleSubmit} className="project-form">
                        <h2 id="tag-dialog-title" className="project-form-title">
                            {editingTag ? 'Edit Tag' : 'Create Tag'}
                        </h2>

                        <div className="project-form-group">
                            <label htmlFor="tag-name">Tag Name</label>
                            <input
                                id="tag-name"
                                type="text"
                                value={name}
                                // Update React state whenever the user changes the input.
                                onChange={(e) => setName(e.target.value)}
                                placeholder="Enter tag name"
                                maxLength={50}
                                // Require a name before the browser allows the form to submit.
                                required
                                // Move focus to the name field when the dialog opens.
                                autoFocus
                            />
                        </div>

                        <div className="project-form-group">
                            <label htmlFor="tag-color">Tag Color</label>
                            <input
                                id="tag-color"
                                type="color"
                                value={color}
                                // Keep the selected color in React state so it can be saved with the tag.
                                onChange={(e) => setColor(e.target.value)}
                            />
                        </div>

                        <div className="project-form-actions">
                            <button
                                type="button"
                                className="project-form-cancel"
                                onClick={handleCancel}
                                // Prevent closing the form while a save operation is in progress.
                                disabled={isSaving}
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="project-form-submit"
                                // Prevent repeated submissions while the current request is running.
                                disabled={isSaving}
                            >
                                {/* Show the appropriate button text for saving, editing, or creating. */}
                                {isSaving
                                    ? 'Saving...'
                                    : editingTag
                                      ? 'Save Changes'
                                      : 'Create Tag'}
                            </button>
                        </div>
                    </form>
                )}
            </dialog>
        </div>
    );
}
