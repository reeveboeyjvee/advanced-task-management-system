import { supabase } from './supabase';
import type { ChecklistItem } from '../types/checklist';

// Retrieve checklist items belonging to the specified tasks.
export async function getChecklistItemsByTaskIds(taskIds: string[]): Promise<ChecklistItem[]> {
    // Avoid making a database request when there are no task IDs.
    if (taskIds.length === 0) return [];

    // Retrieve checklist items whose task_id matches one of the supplied task IDs.
    // The IN filter allows us to retrieve checklist items for multiple tasks
    // in a single database request instead of making separate requests.
    const { data, error } = await supabase
        .from('checklist_items')
        .select('*')
        .in('task_id', taskIds)
        .order('position', { ascending: true });

    // Stop and report the database error if the request fails.
    if (error) throw error;

    // Return the retrieved checklist items.
    return (data ?? []) as ChecklistItem[];
}

// Create a new checklist item for a task.
export async function createChecklistItem(
    taskId: string,
    text: string,
    parentItemId: string | null,
    position: number,
): Promise<ChecklistItem> {
    // Insert the new checklist item into the database.
    const { data, error } = await supabase
        .from('checklist_items')
        .insert({
            task_id: taskId,
            text,
            parent_item_id: parentItemId,
            position,
        })
        .select()
        .single();

    // Stop and report the database error if the request fails.
    if (error) throw error;

    // Return the newly created checklist item.
    return data as ChecklistItem;
}

// Update the text, completion state, position, or parent of a checklist item.
export async function updateChecklistItem(
    itemId: string,
    updates: Partial<Pick<ChecklistItem, 'text' | 'is_completed' | 'position' | 'parent_item_id'>>,
): Promise<ChecklistItem> {
    // Update only the properties supplied through the updates parameter.
    const { data, error } = await supabase
        .from('checklist_items')
        .update(updates)
        .eq('id', itemId)
        .select()
        .single();

    // Stop and report the database error if the request fails.
    if (error) throw error;

    // Return the updated checklist item.
    return data as ChecklistItem;
}

// Delete a checklist item from the database.
export async function deleteChecklistItem(itemId: string): Promise<void> {
    // Delete the checklist item matching the supplied ID.
    const { error } = await supabase.from('checklist_items').delete().eq('id', itemId);

    // Stop and report the database error if the request fails.
    if (error) throw error;
}
