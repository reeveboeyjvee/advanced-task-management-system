import { useEffect, useState } from 'react';
import { createTag, getTags, updateTag, deleteTag, type CreateTagInput, type UpdateTagInput } 
from '../api/tagApi';
import type { Tag } from '../types/tag';
import { useToast } from '../state/ToastContext';

export function useTags() {
    const [tags, setTags] = useState<Tag[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const { showToast } = useToast();

    // Load all available tags from Supabase.
    async function refreshTags() {
        try {
            setIsLoading(true);
            setError(null);

            const tagData = await getTags();
            setTags(tagData);
        } catch (error) {
            console.error('Unable to load tags:', error);
            setError('Unable to load tags. Please try again.');
        } finally {
            setIsLoading(false);
        }
    }

    // Load tags when the page first uses this hook.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        refreshTags();
    }, []);

    // Create a tag and update the local tag list.
    async function addTag(tag: CreateTagInput): Promise<Tag | null> {
        try {
            const createdTag = await createTag(tag);

            setTags((previous) =>
                [...previous, createdTag].sort((a, b) => a.name.localeCompare(b.name))
            );

            showToast(`"${createdTag.name}" created successfully.`, 'success');
            return createdTag;
        } catch (error) {
            console.error('Unable to create tag:', error);
            showToast(`Failed to create "${tag.name}".`, 'error');
            return null;
        }
    }
    
    // Update a tag and refresh its information in the local list.
    async function editTag(tagId: string, updates: UpdateTagInput): Promise<boolean> {
        try {
            const updatedTag = await updateTag(tagId, updates);

            setTags((previous) =>
                previous
                    .map((tag) => tag.id === tagId ? updatedTag : tag)
                    .sort((a, b) => a.name.localeCompare(b.name))
            );

            showToast(`"${updatedTag.name}" updated successfully.`, 'success');
            return true;
        } catch (error) {
            console.error('Unable to update tag:', error);
            showToast('Failed to update tag.', 'error');
            return false;
        }
    }

    // Delete a tag and remove it from the local list.
    async function removeTag(tagId: string): Promise<boolean> {
        try {
            await deleteTag(tagId);

            setTags((previous) => previous.filter((tag) => tag.id !== tagId));

            showToast('Tag deleted successfully.', 'success');
            return true;
        } catch (error) {
            console.error('Unable to delete tag:', error);
            showToast('Failed to delete tag.', 'error');
            return false;
        }
    }

    return { tags, isLoading, error, refreshTags, addTag, editTag, removeTag }
}