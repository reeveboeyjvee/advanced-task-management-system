import { useEffect, useState } from 'react';
import {
    createChecklistItem,
    getChecklistItemsByTaskIds,
    updateChecklistItem,
    deleteChecklistItem
} from '../../api/checklistApi';
import { validateChecklistTitle } from '../../logic/checklistRules';
import type { ChecklistItem } from '../../types/checklist';

// Define the information that the checklist editor receives.
interface ChecklistEditorProps {
    taskId: string;
}

// Display and manage checklist items belonging to a task.
export default function ChecklistEditor({ taskId }: ChecklistEditorProps) {
    // Store the checklist items retrieved from the database.
    // The ChecklistItem[] type ensures that each item follows the
    // structure defined in types/checklist.ts.
    const [checklistItems, setChecklistItems] = useState<ChecklistItem[]>([]);

    // Store the new checklist item text entered by the user.
    const [newItemText, setNewItemText] = useState('');

    // Store the ID of the checklist item currently being edited.
    // A null value means that no item is currently being edited.
    const [editingItemId, setEditingItemId] = useState<string | null>(null);

    // Store the updated text entered while editing a checklist item.
    const [editItemText, setEditItemText] = useState('');

    // Track whether checklist items are currently being loaded.
    const [isLoading, setIsLoading] = useState(true);

    // Track whether a new checklist item is currently being saved.
    const [isSaving, setIsSaving] = useState(false);

    // Store the IDs of checklist items that are currently being updated.
    //
    // A Set is used because each item ID should appear only once.
    // This also allows different checklist items to be updated independently.
    const [updatingItemIds, setUpdatingItemIds] = useState<Set<string>>(new Set());

    // Store an error message if a checklist operation fails.
    // A null value means that no error has occurred.
    const [error, setError] = useState<string | null>(null);

    // Retrieve checklist items whenever the task ID changes.
    useEffect(() => {
        // Track whether this effect is still active.
        // This prevents an older request from updating the component
        // after the user has switched to another task or closed the dialog.
        let isActive = true;

        // Retrieve checklist items belonging to the current task.
        async function loadChecklistItems() {
            setIsLoading(true);
            setError(null);

            try {
                // Retrieve checklist items for the current task.
                const data = await getChecklistItemsByTaskIds([taskId]);

                // Update the component only if this effect is still active.
                if (isActive) {
                    setChecklistItems(data);
                }
            } catch (error) {
                // Display a readable error message if retrieval fails.
                if (isActive) {
                    setError(
                        error instanceof Error ? error.message : 'Failed to load checklists.',
                    );
                }
            } finally {
                // Stop the loading indicator when the request finishes.
                if (isActive) {
                    setIsLoading(false);
                }
            }
        }

        // Start retrieving the checklist items.
        loadChecklistItems();

        // Clean up the effect when the component unmounts or taskId changes.
        return () => {
            isActive = false;
        };
    }, [taskId]);

    // Add a new top-level checklist item.
    async function handleAddChecklistItem(e: React.FormEvent<HTMLFormElement>) {
        // Prevent the browser from refreshing the page when the form is submitted.
        e.preventDefault();

        // Remove unnecessary whitespace before validating the title.
        const trimmedText = newItemText.trim();

        // Use the existing validation function to prevent empty checklist titles.
        if (!validateChecklistTitle(trimmedText)) {
            setError('Checklist title cannot be empty.');
            return;
        }

        // Prevent another submission while a database request is in progress.
        if (isSaving) return;

        setIsSaving(true);
        setError(null);

        try {
            // Only count top-level checklist items when determining
            // the position of the next top-level item.
            const topLevelItems = checklistItems.filter((item) => item.parent_item_id === null);

            // Find the highest existing position.
            // Starting from -1 ensures that the first item receives position 0.
            const nextPosition =
                topLevelItems.reduce(
                    (highestPosition, item) => Math.max(highestPosition, item.position),
                    -1,
                ) + 1;

            // Save the new checklist item to Supabase.
            // The parent item ID is null because this is a top-level item.
            const newItem = await createChecklistItem(taskId, trimmedText, null, nextPosition);

            // Update local React state only after the database insertion succeeds.
            setChecklistItems((previousItems) => [...previousItems, newItem]);

            // Clear the input after the item has been saved successfully.
            setNewItemText('');
        } catch (error) {
            // Display an error message if saving the checklist item fails.
            setError(error instanceof Error ? error.message : 'Failed to create checklist.');
        } finally {
            // Allow another checklist item to be submitted.
            setIsSaving(false);
        }
    }

    // Change whether a checklist item is marked as completed.
    async function handleToggleChecklistItem(item: ChecklistItem, isCompleted: boolean) {
        // Prevent the same checklist item from receiving multiple
        // simultaneous update requests.
        if (updatingItemIds.has(item.id)) return;

        // Clear any previous error before starting another operation.
        setError(null);

        // Add this item's ID to the Set of items currently being updated.
        setUpdatingItemIds((previousIds) => {
            const updatedIds = new Set(previousIds);
            updatedIds.add(item.id);
            return updatedIds;
        });

        try {
            // Update the completion state in Supabase.
            //
            // The update function accepts partial properties, so only
            // is_completed needs to be supplied.
            const updatedItem = await updateChecklistItem(item.id, { is_completed: isCompleted });

            // Update the matching item in React state after Supabase
            // confirms that the database update was successful.
            //
            // map() creates a new array while preserving all other items.
            setChecklistItems((previousItems) =>
                previousItems.map((previousItem) =>
                    previousItem.id === item.id ? updatedItem : previousItem,
                ),
            );
        } catch (error) {
            // Keep the existing checklist state unchanged if the database
            // update fails, and display an appropriate error message.
            setError(error instanceof Error ? error.message : 'Failed to update checklist.');
        } finally {
            // Remove this item's ID from the updating Set.
            // This allows the user to change its completion state again.
            setUpdatingItemIds((previousIds) => {
                const updatedIds = new Set(previousIds);
                updatedIds.delete(item.id);
                return updatedIds;
            });
        }
    }

    // Enter editing mode for the selected checklist item.
    function handleStartEditing(item: ChecklistItem) {
        // Clear any previous error message.
        setError(null);

        // Store the ID of the item that the user wants to edit.
        setEditingItemId(item.id);

        // Copy the existing item text into the editing input.
        //
        // This gives the user the original text as a starting point
        // instead of requiring them to type the entire title again.
        setEditItemText(item.text);
    }

    // Cancel editing and discard any unsaved text changes.
    function handleCancelEditing() {
        // Clear the editing item ID to return to the normal display.
        setEditingItemId(null);

        // Clear the temporary editing text.
        //
        // The original checklist item remains unchanged because
        // no database update has been performed.
        setEditItemText('');
    }

    // Save the updated text of an existing checklist item.
    async function handleSaveChecklistItem(item: ChecklistItem) {
        // Remove unnecessary whitespace before validating the updated text.
        const trimmedText = editItemText.trim();

        // Prevent users from saving an empty checklist item title.
        if (!validateChecklistTitle(trimmedText)) {
            setError('Checklist title cannot be empty.');
            return;
        }

        // Prevent another operation from updating this item simultaneously.
        if (updatingItemIds.has(item.id)) return;

        // Clear any previous error before starting the update.
        setError(null);

        // Add this item's ID to the updating Set.
        setUpdatingItemIds((previousIds) => {
            const updatedIds = new Set(previousIds);
            updatedIds.add(item.id);
            return updatedIds;
        });

        try {
            // Update the checklist item's text in Supabase.
            //
            // Only the text property is changed.
            // Other properties, such as is_completed and position,
            // remain unchanged.
            const updatedItem = await updateChecklistItem(item.id, { text: trimmedText });

            // Replace the existing item with the updated database record.
            //
            // This ensures React displays the latest saved information.
            setChecklistItems((previousItems) =>
                previousItems.map((previousItem) =>
                    previousItem.id === item.id ? updatedItem : previousItem,
                ),
            );

            // Exit editing mode after the update succeeds.
            setEditingItemId(null);
            setEditItemText('');
        } catch (error) {
            // Keep the original checklist item unchanged if the update fails.
            // The user can still correct the text and try saving again.
            setError(error instanceof Error ? error.message : 'Failed to edit checklist item.');
        } finally {
            // Remove this item's ID from the updating Set.
            setUpdatingItemIds((previousIds) => {
                const updatedIds = new Set(previousIds);
                updatedIds.delete(item.id);
                return updatedIds;
            });
        }
    }

    // Delete an existing checklist item.
    async function handleDeleteChecklistItem(item: ChecklistItem) {
        // Ask the user to confirm before permanently deleting the item.
        //
        // This helps prevent accidental deletion when the user
        // clicks the Delete button unintentionally.
        const confirmed = window.confirm(`Are you sure you want to delete "${item.text}"?`);

        // Stop the operation if the user cancels the confirmation.
        if (!confirmed) return;

        // Prevent another operation from deleting or updating this item.
        if (updatingItemIds.has(item.id)) return;

        // Clear any previous error before starting the deletion.
        setError(null);

        // Add this item's ID to the updating Set.
        setUpdatingItemIds((previousIds) => {
            const updatedIds = new Set(previousIds);
            updatedIds.add(item.id);
            return updatedIds;
        });

        try {
            // Permanently delete the checklist item from Supabase.
            await deleteChecklistItem(item.id);

            // Remove the deleted item from local React state
            // only after the database deletion succeeds.
            setChecklistItems((previousItems) =>
                previousItems.filter((previousItem) => previousItem.id !== item.id),
            );

            // Exit editing mode if the deleted item was being edited.
            if (editingItemId === item.id) {
                setEditingItemId(null);
                setEditItemText('');
            }
        } catch (error) {
            // Keep the item in the interface if the database deletion fails.
            setError(error instanceof Error ? error.message : 'Failed to delete checklist item.');
        } finally {
            // Remove this item's ID from the updating Set.
            setUpdatingItemIds((previousIds) => {
                const updatedIds = new Set(previousIds);
                updatedIds.delete(item.id);
                return updatedIds;
            });
        }
    }

    return (
        <div className="checklist-editor">
            <h3>Checklist</h3>

            {/* Display a loading message while retrieving checklist items. */}
            {isLoading && <p>Loading checklist...</p>}

            {/* Display an error message if a checklist operation fails. */}
            {error && <p>{error}</p>}

            {/* Display the retrieved checklist items after loading succeeds. */}
            {!isLoading && (
                <>
                    {checklistItems.length === 0 ? (
                        <p>No checklist yet.</p>
                    ) : (
                        <ul>
                            {checklistItems.map((item) => (
                                <li key={item.id}>
                                    {/*
                                        Use a checkbox to let users change
                                        the completion state of each item.

                                        The checked property makes this a
                                        controlled input, meaning React state
                                        determines whether it is checked.
                                    */}
                                    <input
                                        type="checkbox"
                                        id={`checklist-item-complete-${item.id}`}
                                        name={`checklist-item-complete-${item.id}`}
                                        checked={item.is_completed}
                                        disabled={updatingItemIds.has(item.id)}
                                        onChange={(e) =>
                                            handleToggleChecklistItem(item, e.target.checked)
                                        }
                                        aria-label={`Mark ${item.text} complete`}
                                    />

                                    {/*
                                        Display an editing input when this item
                                        is selected for editing.

                                        Otherwise, display its saved text.
                                    */}
                                    {editingItemId === item.id ? (
                                        <>
                                            <input
                                                type="text"
                                                id={`checklist-item-edit-${item.id}`}
                                                name={`checklist-item-edit-${item.id}`}
                                                value={editItemText}
                                                onChange={(e) => setEditItemText(e.target.value)}
                                                disabled={updatingItemIds.has(item.id)}
                                                aria-label="Edit checklist"
                                            />
                                            {/* Save the updated checklist item text. */}
                                            <button
                                                type="button"
                                                onClick={() => handleSaveChecklistItem(item)}
                                                disabled={updatingItemIds.has(item.id)}
                                            >
                                                {updatingItemIds.has(item.id)
                                                    ? 'Saving...'
                                                    : 'Save'}
                                            </button>

                                            {/* Discard the changes and leave editing mode. */}
                                            <button
                                                type="button"
                                                onClick={handleCancelEditing}
                                                disabled={updatingItemIds.has(item.id)}
                                            >
                                                Cancel
                                            </button>
                                        </>
                                    ) : (
                                        <>
                                            <span>{item.text}</span>
                                            {/* Enter editing mode for this checklist item. */}
                                            <button
                                                type="button"
                                                onClick={() => handleStartEditing(item)}
                                                disabled={updatingItemIds.has(item.id)}
                                            >
                                                Edit
                                            </button>
                                            {/* Delete this checklist item after confirmation. */}
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteChecklistItem(item)}
                                                disabled={updatingItemIds.has(item.id)}
                                            >
                                                Delete
                                            </button>
                                        </>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}
                </>
            )}
            {/* Provide a form for creating new checklist items. */}
            <form onSubmit={handleAddChecklistItem}>
                <input
                    type="text"
                    id="checklist-new-item"
                    name="checklist-new-item"
                    value={newItemText}
                    onChange={(e) => setNewItemText(e.target.value)}
                    placeholder="Add a checklist..."
                    aria-label="Add a checklist"
                    disabled={isSaving}
                />
                <button type="submit" disabled={isSaving || isLoading}>
                    {isSaving ? 'Adding...' : 'Add Item'}
                </button>
            </form>
        </div>
    )
}