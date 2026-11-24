import { supabase } from './supabase';
import { addAuditLog } from './auditApi';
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

    // Record the creation of the checklist item in the task's activity history.
    await addAuditLog({
        entity: 'task',
        entityId: taskId,
        action: 'updated',
        changes: {
            [`checklist_item_created:${data.id}`]: {
                old: null,
                new: data.text,
            },
            [`checklist_item_parent:${data.id}`]: {
                old: null,
                new: parentItemId,
            },
        },
    });

    // Return the newly created checklist item.
    return data as ChecklistItem;
}

// Update the text, completion state, position, or parent of a checklist item.
export async function updateChecklistItem(
    itemId: string,
    updates: Partial<Pick<ChecklistItem, 'text' | 'is_completed' | 'position' | 'parent_item_id'>>,
): Promise<ChecklistItem> {
    // Retrieve the existing checklist item before applying changes.
    const { data: previousItem, error: fetchError } = await supabase
        .from('checklist_items')
        .select('*')
        .eq('id', itemId)
        .single();

    if (fetchError) throw fetchError;

    // Update only the properties supplied through the updates parameter.
    const { data, error } = await supabase
        .from('checklist_items')
        .update(updates)
        .eq('id', itemId)
        .select()
        .single();

    // Stop and report the database error if the request fails.
    if (error) throw error;

    // Record the checklist item changes in the owning task's activity history.
    const changes: Record<string, { old: unknown; new: unknown }> = {};

    if (updates.text !== undefined && updates.text !== previousItem.text) {
        changes[`checklist_item_text:${itemId}`] = {
            old: previousItem.text,
            new: data.text,
        };
    }

    if (updates.is_completed !== undefined && updates.is_completed !== previousItem.is_completed) {
        changes[`checklist_item_completed:${itemId}`] = {
            old: previousItem.is_completed,
            new: data.is_completed,
        };
    }

    if (
        updates.parent_item_id !== undefined &&
        updates.parent_item_id !== previousItem.parent_item_id
    ) {
        changes[`checklist_item_parent:${itemId}`] = {
            old: previousItem.parent_item_id,
            new: data.parent_item_id,
        };
    }

    if (Object.keys(changes).length > 0) {
        await addAuditLog({
            entity: 'task',
            entityId: data.task_id,
            action: 'updated',
            changes,
        });
    }

    // Return the updated checklist item.
    return data as ChecklistItem;
}

// Delete a checklist item from the database.
export async function deleteChecklistItem(itemId: string): Promise<void> {
    // Retrieve the checklist item before deleting it.
    const { data: previousItem, error: fetchError } = await supabase
        .from('checklist_items')
        .select('*')
        .eq('id', itemId)
        .single();

    if (fetchError) throw fetchError;

    // Delete the checklist item matching the supplied ID.
    const { error } = await supabase.from('checklist_items').delete().eq('id', itemId);

    // Stop and report the database error if the request fails.
    if (error) throw error;

    // Record the deletion in the owning task's activity history.
    await addAuditLog({
        entity: 'task',
        entityId: previousItem.task_id,
        action: 'updated',
        changes: {
            [`checklist_item_deleted:${itemId}`]: {
                old: previousItem.text,
                new: null,
            },
        },
    });
}
