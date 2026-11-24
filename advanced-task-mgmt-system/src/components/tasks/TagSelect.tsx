import { useState } from 'react';
import { useTags } from '../../hooks/useTags';
import { getContrastingTextColor } from '../../utils/tagColor';

interface TagSelectProps {
    selectedTagIds: string[];
    onChange: (tagIds: string[]) => void;
}

export default function TagSelect({ selectedTagIds, onChange }: TagSelectProps) {
    const { tags, isLoading, error, refreshTags, addTag } = useTags();

    const [newTagName, setNewTagName] = useState('');
    const [isCreating, setIsCreating] = useState(false);

    // Add or remove an existing tag.
    function handleTagChange(tagId: string) {
        if (!tagId || selectedTagIds.includes(tagId)) {
            return;
        }

        onChange([...selectedTagIds, tagId]);
    }

    // Remove a selected tag.
    function handleRemoveTag(tagId: string) {
        onChange(selectedTagIds.filter((id) => id !== tagId));
    }

    // Create a new tag and automatically select it.
    async function handleCreateTag() {
        const trimmedName = newTagName.trim();

        if (!trimmedName) {
            return;
        }

        setIsCreating(true);

        const createdTag = await addTag({ name: trimmedName, color: '#6366f1' });

        if (createdTag) {
            onChange([...selectedTagIds, createdTag.id]);
            setNewTagName('');
        }

        setIsCreating(false);
    }

    // Find the selected tag information using its ID.
    const selectedTags = tags.filter((tag) => selectedTagIds.includes(tag.id));

    return (
        <fieldset className="tag-select">
            <legend>Tags</legend>

            {isLoading && tags.length === 0 && <p>Loading tags...</p>}

            {error && (
                <div>
                    <p role="alert">{error}</p>
                    <button type="button" onClick={refreshTags}>
                        Try Again
                    </button>
                </div>
            )}

            {(tags.length > 0 || (!isLoading && !error)) && (
                <div>
                    {/* Display selected tags. */}
                    <div className="tag-select-selected">
                        {selectedTags.length === 0 ? (
                            <p>No tags yet.</p>
                        ) : (
                            selectedTags.map((tag) => (
                                <span
                                    className="tag-select-chip"
                                    key={tag.id}
                                    style={{
                                        backgroundColor: tag.color ?? '#e5e7eb',
                                        color: getContrastingTextColor(tag.color ?? '#e5e7eb'),
                                    }}
                                >
                                    <span
                                        className="tag-color-indicator"
                                        style={{
                                            backgroundColor: tag.color ?? '#ccc',
                                        }}
                                    />
                                    {tag.name}
                                    <button
                                        type="button"
                                        onClick={() => handleRemoveTag(tag.id)}
                                        aria-label={`Remove ${tag.name}`}
                                    >
                                        ×
                                    </button>
                                </span>
                            ))
                        )}
                    </div>

                    {/* Select an existing tag or create a new one. */}
                    <div className="tag-select-controls">
                        <select
                            id="tag-select-existing"
                            name="tag-select-existing"
                            value=""
                            onChange={(e) => handleTagChange(e.target.value)}
                            aria-label="Add an existing tag"
                        >
                            <option value="">Add an existing tag...</option>
                            {tags
                                .filter((tag) => !selectedTagIds.includes(tag.id))
                                .map((tag) => (
                                    <option key={tag.id} value={tag.id}>
                                        {tag.name}
                                    </option>
                                ))}
                        </select>
                        <input
                            type="text"
                            id="tag-select-new-name"
                            name="tag-select-new-name"
                            placeholder="Or create a new tag"
                            aria-label="Create a new tag"
                            value={newTagName}
                            onChange={(e) => setNewTagName(e.target.value)}
                        />
                    </div>
                    <button
                        type="button"
                        className="tag-select-add-button"
                        onClick={handleCreateTag}
                        disabled={!newTagName.trim() || isCreating}
                    >
                        {isCreating ? 'Creating...' : 'Add tag'}
                    </button>
                </div>
            )}
        </fieldset>
    );
}
