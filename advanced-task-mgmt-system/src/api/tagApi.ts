import { supabase } from './supabase';
import type { Tag } from '../types/tag';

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

    return data as Tag; // Return the saved tag with the Tag type.
}

// Update an existing tag and return the updated record.
export async function updateTag(tagId: string, updates: UpdateTagInput): Promise<Tag> {
    const { data, error } = await supabase
        .from('tags')
        .update(updates) // Apply the provided changes to the tag.
        .eq('id', tagId) // Only update the tag matching this ID.
        .select('*') // Return the updated tag.
        .single(); // Expect exactly one returned record.

    if (error) throw error; // Stop and pass the database error to the caller.

    return data as Tag; // Return the updated tag with the Tag type.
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

// Delete a tag using its ID.
export async function deleteTag(tagId: string): Promise<void> {
    const { error } = await supabase
        .from('tags')
        .delete() // Delete the matching tag from the database.
        .eq('id', tagId); // Only delete the tag matching this ID.

    if (error) throw error; // Stop and pass the database error to the caller.
}

// Retrieve the tag IDs assigned to a specific task.
// The task_tags table connects tasks and tags through their IDs.
export async function getTaskTagIds(taskId: string): Promise<string[]> {
    const { data, error } = await supabase
        .from('task_tags')
        .select('tag_id')
        .eq('task_id', taskId);

    if (error) throw error;

    // Return only the tag IDs instead of the complete database records.
    return data.map((item) => item.tag_id);
}

// Retrieve tag assignments for multiple tasks.
export async function getTaskTagAssignments(taskIds: string[]): Promise<{ task_id: string; 
    tag_id: string }[]> {
    // Return an empty list if there are no tasks.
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