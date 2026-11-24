import { supabase } from './supabase';
import type { SavedView, SavedViewConfiguration } from '../types/savedView';

// Fields required when creating a saved view.
export type CreateSavedViewInput = {
    project_id: string | null; // The project ID, or null if the view is not linked to a project.
    name: string; // The name used to identify the saved view.
    view_type: string; // The type of view being saved.
    configuration: SavedViewConfiguration; // Stores the settings and configuration of the view.
};

// Save a new view to Supabase.
export async function createSavedView(view: CreateSavedViewInput): Promise<SavedView> {
    // Retrieve the authenticated user.
    const { data: userData, error: userError } = await supabase.auth.getUser();

    if (userError) throw userError; // Stop and pass the authentication error to the caller.

    // Ensure a user is logged in before saving the view.
    if (!userData.user) {
        throw new Error('You must be logged in to save a view.');
    }

    const { data, error } = await supabase
        .from('saved_views')
        .insert({
            ...view, // Includes the view name, project ID, type and configuration.
            user_id: userData.user.id, // Associate the saved view with the correct account.
        })
        .select('*') // Return the newly created saved view.
        .single(); // Expect exactly one returned record.

    if (error) throw error; // Stop and pass the database error to the caller.
    return data as SavedView; // Return the saved view with the SavedView type.
}

// Retrieve the saved views belonging to the logged-in user.
export async function getSavedViews(): Promise<SavedView[]> {
    const { data: userData, error: userError } = await supabase.auth.getUser();

    if (userError) throw userError;

    if (!userData.user) {
        throw new Error('You must be logged in to retrieve saved views.');
    }

    const { data, error } = await supabase
        .from('saved_views')
        .select('*')
        .eq('user_id', userData.user.id)
        .order('created_at', { ascending: false });

    if (error) throw error;

    return data as SavedView[];
}

// Rename an existing saved view.
export async function renameSavedView(viewId: string, name: string): Promise<SavedView> {
    // Update the name of the saved view in the Supabase database.
    const { data, error } = await supabase
        .from('saved_views')
        .update({ name: name /* Set the new name for the saved view. */ })
        .eq('id', viewId) // Find the saved view that matches the provided ID.
        .select('*') // Return the updated saved view.
        .single(); // Expect exactly one matching record.

    if (error) throw error; // Expect exactly one matching record.
    return data as SavedView; // Return the updated saved view.
}

// Update the filters, sorting and grouping of an existing saved view.
export async function updateSavedViewConfiguration(
    viewId: string,
    configuration: SavedViewConfiguration,
): Promise<SavedView> {
    // Update the configuration of the saved view in the Supabase database.
    const { data, error } = await supabase
        .from('saved_views')
        .update({
            // Save the updated filters, sorting, grouping and layout settings.
            configuration: configuration,
            view_type: configuration.layout.viewType,
        })
        .eq('id', viewId) // Find the saved view that matches the provided ID.
        .select('*') // Return the updated saved view.
        .single(); // Expect exactly one matching record.

    if (error) throw error; // Throw an error if the update operation fails.
    return data as SavedView; // Return the updated saved view.
}

// Delete an existing saved view from Supabase.
export async function deleteSavedView(viewId: string): Promise<void> {
    const { error } = await supabase.from('saved_views').delete().eq('id', viewId); // Find the saved view that matches the provided ID.

    if (error) throw error;
}
