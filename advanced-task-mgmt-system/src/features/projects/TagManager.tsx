import { useState, type FormEvent } from 'react';
import { useTags } from '../../hooks/useTags';
import type { Tag } from '../../types/tag';

export default function TagManager() {
    // useTags is a custom React hook that handles tag data and Supabase operations.
    // It allows this component to use tag information without writing database
    // requests directly inside the UI component.
    const { tags, isLoading, error, refreshTags, addTag, editTag, removeTag } = useTags();

    // React state stores information that can change while the component is running.
    // When state changes, React re-renders the component to display the latest information.
    const [showForm, setShowForm] = useState(false);
    const [editingTag, setEditingTag] = useState<Tag | null>(null);
    const [name, setName] = useState('');
    const [color, setColor] = useState('#6366f1');
    const [isSaving, setIsSaving] = useState(false);

    // Open the form with empty values when creating a new tag.
    function handleCreate() {
        setEditingTag(null);
        setName('');
        setColor('#6366f1');
        setShowForm(true);
    }

    // Fill the form with the existing tag information when editing.
    function handleEdit(tag: Tag) {
        setEditingTag(tag);
        setName(tag.name);
        setColor(tag.color ?? '#6366f1');
        setShowForm(true);
    }

    // Reset the form and close it without saving changes.
    function handleCancel() {
        setShowForm(false);
        setEditingTag(null);
        setName('');
        setColor('#6366f1');
    }

    // FormEvent is a TypeScript type describing a form submission event.
    // preventDefault() stops the browser from refreshing the page when the form is submitted.
    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();

        // Remove unnecessary spaces before saving the tag name.
        const trimmedName = name.trim();

        if (!trimmedName) return;

        setIsSaving(true);

        try {
            let success: boolean;

            // Check whether the user is creating a new tag or editing an existing one.
            if (editingTag) {
                // Update the existing tag using its unique database ID.
                success = await editTag(editingTag.id, { name: trimmedName, color });
            } else {
                // Create a new tag. Supabase generates its ID automatically.
                success = Boolean(await addTag({ name: trimmedName, color }));
            }

            // Only close the form when the database operation succeeds.
            if (success) {
                handleCancel();
            }
        } finally {
            // Always reset the saving state, even if an operation fails.
            setIsSaving(false);
        }
    }

    // Delete tag.
    async function handleDelete(tag: Tag) {
        await removeTag(tag.id);
    }

    return (
        <section className="tag-manager">
            <div className="tag-manager-header">
                <div>
                    <h2>Tags</h2>
                    <p>Create and manage tags used to organize tasks.</p>
                </div>
                <button onClick={handleCreate}>Create Tag</button>
            </div>

            {/* Display the loading state while the hook retrieves tags from Supabase. */}
            {isLoading && tags.length === 0 && <p>Loading tags...</p>}

            {/* Display an error message and allow the user to retry loading tags. */}
            {error && (
                <div>
                    <p role="alert">{error}</p>
                    <button onClick={refreshTags}>Try Again</button>
                </div>
            )}

            {/* Display the form for creating or editing a tag. */}
            {showForm && (
                <form onSubmit={handleSubmit} className="tag-manager-form">
                    <h3>{editingTag ? 'Edit Tag' : 'Create Tag'}</h3>
                    <div>
                        <label htmlFor="tag-name">Tag Name</label>
                        <input
                            id="tag-name"
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Enter tag name"
                            maxLength={50}
                            required
                        />
                    </div>
                    <div>
                        <label htmlFor="tag-color">Tag Color</label>
                        <input
                            id="tag-color"
                            type="color"
                            value={color}
                            onChange={(e) => setColor(e.target.value)}
                        />
                    </div>
                    <div>
                        <button type="submit" disabled={isSaving || !name.trim()}>
                            {isSaving ? 'Saving...' : editingTag ? 'Save Changes' : 'Create Tag'}
                        </button>
                        <button type="button" onClick={handleCancel} disabled={isSaving}>
                            Cancel
                        </button>
                    </div>
                </form>
            )}

            {/* Keep cached tags visible while navigating or retrying a failed request. */}
            {tags.length > 0 && (
                <div className="tag-manager-list">
                    {tags.map((tag) => (
                        <article className="tag-manager-item" key={tag.id}>
                            <div className="tag-manager-item-info">
                                {/* Use the saved tag color as a visual identifier. */}
                                <span
                                    className="tag-color-indicator"
                                    style={{
                                        backgroundColor: tag.color ?? '#ccc',
                                    }}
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
    );
}
