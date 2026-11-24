import { useEffect, useSyncExternalStore } from 'react';
import {
    createTag,
    getTags,
    updateTag,
    deleteTag,
    type CreateTagInput,
    type UpdateTagInput,
} from '../api/tagApi';
import type { Tag } from '../types/tag';
import { useToast } from '../state/ToastContext';
import { useAuth } from './useAuth';

interface TagStore {
    tags: Tag[];
    isLoading: boolean;
    error: string | null;
    hasLoaded: boolean;
}

const tagStores = new Map<string, TagStore>();
const refreshPromises = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();

function getTagStore(userId: string): TagStore {
    let store = tagStores.get(userId);
    if (!store) {
        store = {
            tags: [],
            isLoading: true,
            error: null,
            hasLoaded: false,
        };
        tagStores.set(userId, store);
    }
    return store;
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

function getSnapshot(userId: string) {
    return getTagStore(userId);
}

function updateTagStore(userId: string, updates: Partial<TagStore>) {
    tagStores.set(userId, { ...getTagStore(userId), ...updates });
    listeners.forEach((listener) => listener());
}

async function refreshTagStore(userId: string) {
    const existingRequest = refreshPromises.get(userId);
    if (existingRequest) return existingRequest;

    const currentStore = getTagStore(userId);
    updateTagStore(userId, {
        isLoading: currentStore.tags.length === 0,
        error: null,
    });

    const request = (async () => {
        try {
            const tagData = await getTags();
            updateTagStore(userId, {
                tags: tagData,
                error: null,
                hasLoaded: true,
            });
        } catch (error) {
            console.error('Unable to load tags:', error);
            updateTagStore(userId, {
                error: 'Unable to load tags. Please try again.',
                hasLoaded: true,
            });
        } finally {
            updateTagStore(userId, { isLoading: false });
            refreshPromises.delete(userId);
        }
    })();

    refreshPromises.set(userId, request);
    return request;
}

export function useTags() {
    const { user } = useAuth();
    const userId = user?.id ?? 'anonymous';
    const { tags, isLoading, error } = useSyncExternalStore(
        subscribe,
        () => getSnapshot(userId),
        () => getSnapshot(userId),
    );
    const { showToast } = useToast();

    useEffect(() => {
        if (!getTagStore(userId).hasLoaded) {
            void refreshTagStore(userId);
        }
    }, [userId]);

    // Load tags on demand. Existing cached tags remain available while refreshing.
    async function refreshTags() {
        await refreshTagStore(userId);
    }

    // Create a tag and update the shared tag list.
    async function addTag(tag: CreateTagInput): Promise<Tag | null> {
        try {
            const createdTag = await createTag(tag);

            updateTagStore(userId, {
                tags: [...getTagStore(userId).tags, createdTag].sort((a, b) =>
                    a.name.localeCompare(b.name),
                ),
                error: null,
                hasLoaded: true,
            });

            showToast(`Tag "${createdTag.name}" created successfully.`, 'success');
            return createdTag;
        } catch (error) {
            console.error('Unable to create tag:', error);
            showToast(`Failed to create tag "${tag.name}".`, 'error');
            return null;
        }
    }

    // Update a tag in the shared list.
    async function editTag(tagId: string, updates: UpdateTagInput): Promise<boolean> {
        try {
            const updatedTag = await updateTag(tagId, updates);

            updateTagStore(userId, {
                tags: getTagStore(userId)
                    .tags.map((tag) => (tag.id === tagId ? updatedTag : tag))
                    .sort((a, b) => a.name.localeCompare(b.name)),
                error: null,
                hasLoaded: true,
            });

            showToast(`Tag "${updatedTag.name}" updated successfully.`, 'success');
            return true;
        } catch (error) {
            console.error('Unable to update tag:', error);
            showToast('Failed to update tag.', 'error');
            return false;
        }
    }

    // Delete a tag from the shared list.
    async function removeTag(tagId: string): Promise<boolean> {
        const tag = getTagStore(userId).tags.find((item) => item.id === tagId);

        try {
            await deleteTag(tagId);

            updateTagStore(userId, {
                tags: getTagStore(userId).tags.filter((tag) => tag.id !== tagId),
                error: null,
                hasLoaded: true,
            });

            showToast(`Tag "${tag?.name ?? 'Unknown'}" deleted successfully.`, 'success');
            return true;
        } catch (error) {
            console.error('Unable to delete tag:', error);
            showToast('Failed to delete tag.', 'error');
            return false;
        }
    }

    return {
        tags,
        isLoading: isLoading && tags.length === 0,
        error,
        refreshTags,
        addTag,
        editTag,
        removeTag,
    };
}
