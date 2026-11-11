import { supabase } from './supabase';
import type { Comment } from '../types/comment';

// Retrieve all comments accessible to the currently logged-in user.
export async function getAllComments(): Promise<Comment[]> {
    const { data, error } = await supabase
        .from('comments')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) throw error;

    return (data ?? []) as Comment[];
}

// Retrieve comments for a specific task, oldest first.
export async function getComments(taskId: string): Promise<Comment[]> {
    const { data, error } = await supabase
        .from('comments')
        .select('*')
        .eq('task_id', taskId)
        .order('created_at', { ascending: true });

    if (error) throw error;

    return (data ?? []) as Comment[];
}

// Save a comment using the currently logged-in user's ID.
export async function addComment(taskId: string, text: string): Promise<Comment> {
    const { data: authData, error: authError } = await supabase.auth.getUser();

    if (authError) throw authError;

    const user = authData.user;

    if (!user) {
        throw new Error('You must be logged in to add a comment.');
    }

    const { data, error } = await supabase
        .from('comments')
        .insert({
            task_id: taskId,
            user_id: user.id,
            text: text.trim(),
        })
        .select()
        .single();

    if (error) throw error;

    return data as Comment;
}
