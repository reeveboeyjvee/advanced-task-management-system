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

// Stores the tag data and loading state for an individual user.
interface TagStore {
    tags: Tag[];
    isLoading: boolean;
    error: string | null;
    hasLoaded: boolean;
}

// Keep a separate in-memory tag store for each user so their tag data
// does not get mixed with another user's data.
const tagStores = new Map<string, TagStore>();

// Track ongoing refresh requests to prevent multiple requests for the same user.
const refreshPromises = new Map<string, Promise<void>>();

// Components subscribe to this shared store to receive updates whenever tag data changes.
const listeners = new Set<() => void>();

// Retrieve the user's existing tag store or create an initial store if one does not exist.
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

// Register a listener so React components can be notified when the shared store changes.
// Return a cleanup function to remove the listener when it is no longer needed.
function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

// Provide the current user's tag store to useSyncExternalStore.
function getSnapshot(userId: string) {
    return getTagStore(userId);
}

// Update the user's store by creating a new object instead of modifying the existing one.
// Notify all subscribed components so they can read the updated data.
function updateTagStore(userId: string, updates: Partial<TagStore>) {
    tagStores.set(userId, { ...getTagStore(userId), ...updates });
    listeners.forEach((listener) => listener());
}

// Load the latest tags from the database and update the shared store.
async function refreshTagStore(userId: string) {
    // Reuse an ongoing request instead of sending another request for the same user.
    const existingRequest = refreshPromises.get(userId);
    if (existingRequest) return existingRequest;

    const currentStore = getTagStore(userId);

    // Show the initial loading state only when no cached tags are available.
    // Existing tags remain visible while a background refresh is running.
    updateTagStore(userId, {
        isLoading: currentStore.tags.length === 0,
        error: null,
    });

    const request = (async () => {
        try {
            // Retrieve the latest tags and save them in the user's shared store.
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
            // Clear the loading state and allow a future refresh request.
            updateTagStore(userId, { isLoading: false });
            refreshPromises.delete(userId);
        }
    })();

    // Save the request so other callers can reuse it while it is running.
    refreshPromises.set(userId, request);
    return request;
}

export function useTags() {
    const { user } = useAuth();

    // Use the authenticated user's ID to access the correct tag store.
    // The fallback provides a store key when no user is authenticated.
    const userId = user?.id ?? 'anonymous';

    // Subscribe to the shared tag store so components automatically receive updates.
    const { tags, isLoading, error } = useSyncExternalStore(
        subscribe,
        () => getSnapshot(userId),
        () => getSnapshot(userId),
    );

    const { showToast } = useToast();

    // Load tags when the hook is first used for a user.
    // Avoid another initial request when that user's tags have already been loaded.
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
            // Save the new tag through the API before updating the local store.
            const createdTag = await createTag(tag);

            // Add the returned database record and keep the list sorted alphabetically.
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
            // Save the changes and retrieve the updated tag from the API.
            const updatedTag = await updateTag(tagId, updates);

            // Replace only the matching tag and maintain alphabetical ordering.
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
        // Keep the tag name for the success message before removing it from the store.
        const tag = getTagStore(userId).tags.find((item) => item.id === tagId);

        try {
            // Delete the tag through the API before removing it from the local store.
            await deleteTag(tagId);

            // Remove the deleted tag and notify subscribed components of the change.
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
        // Show the initial loading state only when there are no cached tags to display.
        isLoading: isLoading && tags.length === 0,
        error,
        refreshTags,
        addTag,
        editTag,
        removeTag,
    };
}
