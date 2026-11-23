import { supabase } from './supabase';
import type { Tag } from '../types/tag';
import type { CreateAuditInput } from '../types/audit';
import { addAuditLog } from './auditApi';

// Record tag activity without treating audit failures as CRUD failures.
async function recordTagAuditLog(input: CreateAuditInput): Promise<void> {
    try {
        await addAuditLog(input);
    } catch (error) {
        console.error('Unable to record tag audit log:', error);
    }
}

// Fields required when creating a tag.
// The database generates the ID automatically.
export type CreateTagInput = Pick<Tag, 'name' | 'color'>;

// Fields that can be changed when updating a tag.
// Partial makes both name and color optional.
export type UpdateTagInput = Partial<CreateTagInput>;

// Create a tag and return the saved record.
export async function createTag(tag: CreateTagInput): Promise<Tag> {
    const { data, error } = await supabase
        .from('tags')
        .insert(tag) // Insert the new tag into the tags table.
        .select('*') // Return the newly created tag.
        .single(); // Expect exactly one returned record.

    if (error) throw error; // Stop and pass the database error to the caller.

    const createdTag = data as Tag;

    // Record the successful tag creation.
    await recordTagAuditLog({
        entity: 'tag',
        entityId: createdTag.id,
        action: 'created',
        changes: {
            name: {
                old: null,
                new: createdTag.name
            }
        }
    });

    return createdTag;
}

// Update an existing tag and return the updated record.
export async function updateTag(tagId: string, updates: UpdateTagInput): Promise<Tag> {
    // Retrieve the existing tag before updating.
    const { data: previousData, error: previousError } = await supabase
        .from('tags')
        .select('*')
        .eq('id', tagId)
        .single();

    if (previousError) throw previousError;

    const previousTag = previousData as Tag;

    // Compare the previous and updated values.
    const changes: Record<string, { old: unknown; new: unknown }> = {};

    for (const [key, newValue] of Object.entries(updates)) {
        const oldValue = previousTag[key as keyof Tag];

        if (oldValue !== newValue) {
            changes[key] = {
                old: oldValue,
                new: newValue
            };
        }
    }

    const { data, error } = await supabase
        .from('tags')
        .update(updates)
        .eq('id', tagId)
        .select('*')
        .single();

    if (error) throw error;

    const updatedTag = data as Tag;

    // Record the successful tag update.
    if (Object.keys(changes).length > 0) {
        await recordTagAuditLog({
            entity: 'tag',
            entityId: tagId,
            action: 'updated',
            changes: {
                ...changes,
                entity_name: {
                    old: previousTag.name,
                    new: updatedTag.name
                }
            }
        });
    }

    return updatedTag;
}

// Get all tags, sorted alphabetically by name.
export async function getTags(): Promise<Tag[]> {
    const { data, error } = await supabase
        .from('tags')
        .select('*') // Retrieve all columns from the tags table.
        .order('name', { ascending: true }); // Sort tags from A to Z.

    if (error) throw error; // Stop and pass the database error to the caller.

    return data as Tag[]; // Return the list of tags with the Tag type.
}

// Retrieve specific tags by their IDs.
export async function getTagsByIds(tagIds: string[]): Promise<Tag[]> {
    if (tagIds.length === 0) return [];

    const { data, error } = await supabase
        .from('tags')
        .select('*')
        .in('id', tagIds);

    if (error) throw error;

    return data as Tag[];
}

// Delete a tag using its ID.
export async function deleteTag(tagId: string): Promise<void> {
    // Retrieve the tag before deleting it.
    const { data: previousData, error: previousError } = await supabase
        .from('tags')
        .select('*')
        .eq('id', tagId)
        .single();

    if (previousError) throw previousError;

    const previousTag = previousData as Tag;

    // Delete the tag from Supabase.
    const { error } = await supabase
        .from('tags')
        .delete()
        .eq('id', tagId);

    if (error) throw error;

    // Record the successful tag deletion.
    await recordTagAuditLog({
        entity: 'tag',
        entityId: tagId,
        action: 'deleted',
        changes: {
            name: {
                old: previousTag.name,
                new: null
            },
            color: {
                old: previousTag.color,
                new: null
            }
        }
    });
}

// Retrieve the tag IDs assigned to a specific task.
export async function getTaskTagIds(taskId: string): Promise<string[]> {
    const { data, error } = await supabase
        .from('task_tags')
        .select('tag_id')
        .eq('task_id', taskId);

    if (error) throw error;

    return data.map((item) => item.tag_id);
}

// Retrieve tag assignments for multiple tasks.
export async function getTaskTagAssignments(
    taskIds: string[]
): Promise<{ task_id: string; tag_id: string }[]> {
    if (taskIds.length === 0) return [];

    const { data, error } = await supabase
        .from('task_tags')
        .select('task_id, tag_id')
        .in('task_id', taskIds);

    if (error) throw error;

    return data;
}

// Replace the tag assignments for a task with the latest selection.
export async function saveTaskTagIds(taskId: string, tagIds: string[]): Promise<void> {
    // Remove the task's previous tag assignments first.
    const { error: deleteError } = await supabase.from('task_tags').delete().eq('task_id', taskId);

    if (deleteError) throw deleteError;

    // If no tags are selected, there is nothing else to save.
    if (tagIds.length === 0) return;

    // Create one relationship record for each selected tag.
    const assignments = tagIds.map((tagId) => ({ task_id: taskId, tag_id: tagId }));

    const { error: insertError } = await supabase.from('task_tags').insert(assignments);

    if (insertError) throw insertError;
}