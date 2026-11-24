import { supabase } from './supabase';
import type { UserListItem, UserProfile } from '../types/user';

// Retrieve registered user profiles for the task assignment dropdown.
export async function getUsers(): Promise<UserListItem[]> {
    // Retrieve the user's ID, name and email from the users table.
    // Order the results alphabetically by name for easier selection.
    const { data, error } = await supabase
        .from('users')
        .select('id, name, email')
        .order('name', { ascending: true });

    // Stop execution and pass the database error to the caller if the query fails.
    if (error) throw error;

    // Return an empty array when no user records are found.
    // The type assertion tells TypeScript to treat the returned data as UserListItem[].
    return (data ?? []) as UserListItem[];
}

// Retrieve the current user's profile.
export async function getUserProfile(userId: string): Promise<UserProfile> {
    // Retrieve the profile information for the specified user.
    // eq() filters the result by user ID, while single() expects exactly one matching record.
    const { data, error } = await supabase
        .from('users')
        .select('id, name, email, theme')
        .eq('id', userId)
        .single();

    // Pass the database error to the caller if the profile cannot be retrieved.
    if (error) throw error;

    // Return the retrieved profile using the UserProfile type.
    return data as UserProfile;
}

// Update the current user's profile.
export async function updateUserProfile(userId: string, name: string): Promise<UserProfile> {
    // Update the name of the specified user in the users table.
    // select() retrieves the updated record, and single() returns it as one object.
    const { data, error } = await supabase
        .from('users')
        .update({ name })
        .eq('id', userId)
        .select('id, name, email, theme')
        .single();

    // Pass the database error to the caller if the update fails.
    if (error) throw error;

    // Return the updated profile so the application can update its shared state.
    return data as UserProfile;
}

// Request an email address change through Supabase Auth.
export async function requestEmailChange(newEmail: string): Promise<void> {
    // Use the application's current origin as the redirect destination.
    // Supabase uses this URL when the user follows the email confirmation link.
    const redirectUrl = window.location.origin;

    // Request an email address change through Supabase Authentication.
    // trim() removes accidental spaces before submitting the new email address.
    const { error } = await supabase.auth.updateUser(
        { email: newEmail.trim() },
        { emailRedirectTo: redirectUrl }
    );

    // Pass the authentication error to the caller if the request fails.
    if (error) throw error;
}

// Verify the current password and update it to the new password.
export async function changeUserPassword(currentPassword: string, newPassword: string): Promise<void> {
    // Retrieve the currently authenticated user from the Supabase session.
    const {
        data: { user },
        error: userError
    } = await supabase.auth.getUser();

    // Stop if Supabase cannot retrieve the current user.
    if (userError) throw userError;

    // The user's email is required to verify their current password.
    // Stop the password change if the account email is unavailable.
    if (!user?.email) {
        throw new Error('Unable to retrieve your account email.');
    }

    // Re-authenticate the user with their current email and password.
    // This verifies the existing password before allowing a password change.
    const { error: verificationError } =
        await supabase.auth.signInWithPassword({
            email: user.email,
            password: currentPassword
        });

    // Return a clear error message when the current password is incorrect.
    if (verificationError) {
        throw new Error('Current password is incorrect.');
    }

    // Update the authenticated user's password through Supabase Auth.
    const { error } = await supabase.auth.updateUser({
        password: newPassword
    });

    // Pass the authentication error to the caller if the update fails.
    if (error) throw error;
}

// Delete the current user's account through the secure Edge Function.
export async function deleteUserAccount(): Promise<void> {
    // Invoke the delete-account Edge Function to perform account deletion securely.
    // The server-side function handles the account deletion process.
    const { error } = await supabase.functions.invoke('delete-account');

    // Stop if the Edge Function reports an error.
    if (error) throw error;

    // Clear the deleted user's session from this browser.
    // The local scope signs out this browser without affecting other sessions.
    await supabase.auth.signOut({ scope: 'local' });
}

// Save the user's preferred startup page to Auth metadata.
export async function updateStartupView(startupView: string): Promise<void> {
    // Store the selected startup page in the authenticated user's metadata.
    // This allows the preference to persist between application sessions.
    const { error } = await supabase.auth.updateUser({
        data: { startup_view: startupView }
    });

    // Pass the authentication error to the caller if saving fails.
    if (error) throw error;
}

// Name of the Supabase Storage bucket used to store profile pictures.
const AVATAR_BUCKET = 'avatars';

// Signed avatar URLs remain valid for one hour before they expire.
const AVATAR_URL_EXPIRY = 60 * 60;

// Generate a consistent Storage path for each user.
function getAvatarPath(userId: string): string {
    // Each user has their own folder containing a profile picture named "profile".
    // Using a consistent path allows the application to upload, retrieve and delete
    // the same file without needing to store a separate file path in the database.
    return `${userId}/profile`;
}

// Upload or replace the current user's profile picture.
export async function uploadUserAvatar(userId: string, file: File): Promise<string> {
    // Generate the Storage path using the user's ID.
    const avatarPath = getAvatarPath(userId);

    // Upload the selected image to the avatars bucket.
    const { error: uploadError } = await supabase.storage
        .from(AVATAR_BUCKET)
        .upload(avatarPath, file, {
            // Allow the uploaded file to be cached for one hour.
            cacheControl: '3600',

            // Use the MIME type provided by the selected file.
            contentType: file.type,

            // Replace the existing profile picture when the same Storage path exists.
            upsert: true
        });

    // Stop if the image upload fails.
    if (uploadError) throw uploadError;

    // Generate a temporary signed URL to display the uploaded picture.
    // The URL expires after the duration specified by AVATAR_URL_EXPIRY.
    const { data, error } = await supabase.storage
        .from(AVATAR_BUCKET)
        .createSignedUrl(avatarPath, AVATAR_URL_EXPIRY);

    // Pass the Storage error to the caller if the signed URL cannot be generated.
    if (error) throw error;

    // Return the signed URL so the application can display the uploaded picture.
    return data.signedUrl;
}

// Retrieve profile picture URLs for multiple users.
export async function getUserAvatarUrls(userIds: string[]): Promise<Record<string, string>> {
    // Avoid making an unnecessary Storage request when there are no user IDs.
    if (userIds.length === 0) return {};

    // Generate the Storage paths for all requested users.
    // map() applies getAvatarPath() to each user ID.
    const avatarPaths = userIds.map(getAvatarPath);

    // Generate signed URLs for multiple profile pictures in one request.
    // This avoids making a separate Storage request for every user.
    const { data, error } = await supabase.storage
        .from(AVATAR_BUCKET)
        .createSignedUrls(avatarPaths, AVATAR_URL_EXPIRY);

    // Pass the Storage error to the caller if the request fails.
    if (error) throw error;

    // Create a lookup object that associates each user ID with their avatar URL.
    // This makes it easier for components to retrieve an avatar using a user ID.
    const avatarUrls: Record<string, string> = {};

    // Process the returned signed URLs and keep only successful results.
    data?.forEach((item) => {
        // Check that the Storage path and signed URL exist and that no item error occurred.
        if (item.path && item.signedUrl && !item.error) {
            // Extract the user ID from the first part of the Storage path.
            const userId = item.path.split('/')[0];

            // Store the signed URL using the corresponding user ID as the object key.
            avatarUrls[userId] = item.signedUrl;
        }
    });

    // Return the user ID-to-avatar URL lookup object.
    return avatarUrls;
}

// Delete the current user's profile picture.
export async function deleteUserAvatar(userId: string): Promise<void> {
    // Generate the Storage path of the user's profile picture and remove the file.
    const { error } = await supabase.storage
        .from(AVATAR_BUCKET)
        .remove([getAvatarPath(userId)]);

    // Pass the Storage error to the caller if the deletion fails.
    if (error) throw error;
}