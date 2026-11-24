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

    // A ref lets us call the browser's built-in dialog methods (showModal / close).
    const dialogRef = useRef<HTMLDialogElement>(null);

    // Open or close the native dialog whenever showForm changes.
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
        setEditingTag(null);
        setName('');
        setColor('#6366f1');
        setShowForm(true);
    }

    function handleEdit(tag: Tag) {
        setEditingTag(tag);
        setName(tag.name);
        setColor(tag.color ?? '#6366f1');
        setShowForm(true);
    }

    function handleCancel() {
        setShowForm(false);
        setEditingTag(null);
        setName('');
        setColor('#6366f1');
    }

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();

        const trimmedName = name.trim();
        if (!trimmedName) return;

        setIsSaving(true);

        try {
            let success: boolean;

            if (editingTag) {
                success = await editTag(editingTag.id, { name: trimmedName, color });
            } else {
                success = Boolean(await addTag({ name: trimmedName, color }));
            }

            if (success) {
                handleCancel();
            }
        } finally {
            setIsSaving(false);
        }
    }

    async function handleDelete(tag: Tag) {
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
                    <button onClick={handleCreate}>Create Tag</button>
                </div>

                {isLoading && tags.length === 0 && <p>Loading tags...</p>}

                {error && (
                    <div>
                        <p role="alert">{error}</p>
                        <button onClick={refreshTags}>Try Again</button>
                    </div>
                )}

                {tags.length > 0 && (
                    <div className="tag-manager-list">
                        {tags.map((tag) => (
                            <article className="tag-manager-item" key={tag.id}>
                                <div className="tag-manager-item-info">
                                    <span
                                        className="tag-color-indicator"
                                        style={{ backgroundColor: tag.color ?? '#ccc' }}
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

                {!isLoading && !error && tags.length === 0 && <p>No tags created yet.</p>}
            </section>

            {/* Dialog for creating or editing a tag.
                It sits outside the <section> so it does not pick up the .tag-manager button styles.
                It reuses the project dialog classes so both dialogs look the same. */}
            <dialog
                ref={dialogRef}
                className="project-form-dialog"
                aria-labelledby="tag-dialog-title"
                // Esc key: close through our own handler so state stays in sync.
                onCancel={(e) => {
                    e.preventDefault();
                    if (!isSaving) handleCancel();
                }}
                // Clicking the dark backdrop closes the dialog.
                onClick={(e) => {
                    if (e.target === e.currentTarget && !isSaving) handleCancel();
                }}
            >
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
                                onChange={(e) => setName(e.target.value)}
                                placeholder="Enter tag name"
                                maxLength={50}
                                required
                                autoFocus
                            />
                        </div>

                        <div className="project-form-group">
                            <label htmlFor="tag-color">Tag Color</label>
                            <input
                                id="tag-color"
                                type="color"
                                value={color}
                                onChange={(e) => setColor(e.target.value)}
                            />
                        </div>

                        <div className="project-form-actions">
                            <button
                                type="button"
                                className="project-form-cancel"
                                onClick={handleCancel}
                                disabled={isSaving}
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="project-form-submit"
                                disabled={isSaving || !name.trim()}
                            >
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
