import { useEffect, useState } from 'react';
import { getComments, updateComment, deleteComment, restoreComment } from '../../api/commentApi';
import { getUsers } from '../../api/userApi';
import { useAuth } from '../../hooks/useAuth';
import type { Comment } from '../../types/comment';
import type { UserListItem } from '../../types/user';
import { useToast } from '../../state/ToastContext';

interface CommentListProps {
    taskId: string;
    refreshKey: number;
}

export default function CommentList({ taskId, refreshKey }: CommentListProps) {
    // Get the currently authenticated user so the component can check
    // whether a comment belongs to the logged-in user.
    const { user } = useAuth();
    const { showToast } = useToast();

    // Store the comments and registered user profiles retrieved from Supabase.
    // User profiles are used to display the commenter's name instead of their ID.
    const [comments, setComments] = useState<Comment[]>([]);
    const [users, setUsers] = useState<UserListItem[]>([]);

    // Track the loading and error states so the component can provide
    // appropriate feedback when retrieving or modifying comments.
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Keep track of which comment is currently being edited and its input text.
    // This allows the selected comment to switch between display and edit modes.
    const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
    const [editingText, setEditingText] = useState('');

    // Track the comment currently being saved or deleted.
    // These states prevent users from repeatedly triggering the same operation.
    const [savingCommentId, setSavingCommentId] = useState<string | null>(null);
    const [deletingCommentId, setDeletingCommentId] = useState<string | null>(null);

    // Retrieve the comments for the selected task and the registered user profiles.
    useEffect(() => {
        // This flag prevents state updates if the component is no longer active,
        // such as when the user switches to another task before loading finishes.
        let isActive = true;

        async function loadComments() {
            try {
                setIsLoading(true);
                setError(null);

                // Both requests are independent, so Promise.all runs them together
                // instead of waiting for one request to finish before starting the other.
                const [commentData, userData] = await Promise.all([
                    getComments(taskId),
                    getUsers(),
                ]);

                // Only update the component if it is still active.
                if (isActive) {
                    setComments(commentData);
                    setUsers(userData);
                }
            } catch (error) {
                // Display a readable error message if either request fails.
                if (isActive) {
                    setError(error instanceof Error ? error.message : 'Unable to load comments.');
                }
            } finally {
                // Stop displaying the loading state after the requests finish,
                // regardless of whether they succeeded or failed.
                if (isActive) {
                    setIsLoading(false);
                }
            }
        }

        loadComments();

        // Run cleanup when the component unmounts or its dependencies change.
        // This prevents an earlier request from updating a newer component state.
        return () => {
            isActive = false;
        };
    }, [taskId, refreshKey]);

    // Start editing by storing the selected comment's ID and existing text.
    // The ID determines which comment should display the editing form.
    function handleStartEditing(comment: Comment) {
        setEditingCommentId(comment.id);
        setEditingText(comment.text);
    }

    // Exit editing mode and clear the temporary input without saving anything.
    function handleCancelEditing() {
        setEditingCommentId(null);
        setEditingText('');
    }

    // Save the updated comment to Supabase.
    async function handleSaveComment(commentId: string) {
        // Remove unnecessary spaces before checking or saving the comment.
        const trimmedText = editingText.trim();

        // Do not save empty comments or start another save while one is running.
        if (!trimmedText || savingCommentId) return;

        try {
            // Record which comment is being saved and clear any previous error.
            setSavingCommentId(commentId);
            setError(null);

            // Send the updated text to the API and retrieve the updated comment.
            const updatedComment = await updateComment(commentId, trimmedText);

            // Update only the matching comment in local state.
            // This avoids retrieving the entire comment list again after saving.
            setComments((previous) =>
                previous.map((comment) => (comment.id === commentId ? updatedComment : comment)),
            );

            // Close the editing form after the update succeeds.
            handleCancelEditing();
        } catch (error) {
            // Keep the editing form available so the user can correct or retry.
            setError(error instanceof Error ? error.message : 'Unable to update comment.');
        } finally {
            // Clear the saving state so another comment can be edited and saved.
            setSavingCommentId(null);
        }
    }

    // Restore a deleted comment when the user clicks Undo.
    async function handleUndoDelete(comment: Comment) {
        try {
            const restoredComment = await restoreComment(comment);

            // Restore the comment in the displayed list.
            setComments((previous) =>
                [...previous, restoredComment].sort(
                    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
                ),
            );

            showToast('Comment restored.', 'success');
        } catch (error) {
            showToast(
                error instanceof Error ? error.message : 'Unable to restore comment.',
                'error',
            );
        }
    }

    // Delete a comment and provide an Undo option.
    async function handleDeleteComment(commentId: string) {
        if (deletingCommentId) return;

        // Keep the original comment data for possible restoration.
        const commentToDelete = comments.find((comment) => comment.id === commentId);

        if (!commentToDelete) return;

        try {
            setDeletingCommentId(commentId);
            setError(null);

            await deleteComment(commentId);

            // Remove the deleted comment from the displayed list.
            setComments((previous) => previous.filter((comment) => comment.id !== commentId));

            // Show an Undo action for five seconds.
            showToast('Comment deleted.', 'success', {
                label: 'Undo',
                onClick: () => {
                    handleUndoDelete(commentToDelete);
                },
            });
        } catch (error) {
            showToast(
                error instanceof Error ? error.message : 'Unable to delete comment.',
                'error',
            );
        } finally {
            setDeletingCommentId(null);
        }
    }

    return (
        <div className="task-comments-list">
            {/* Display the current number of comments. */}
            <h3>Comments ({comments.length})</h3>

            {/* Show different content depending on the loading and comment states. */}
            {isLoading ? (
                // Display a loading message while comments are being retrieved.
                <p>Loading comments...</p>
            ) : error && comments.length === 0 ? (
                // Display the error when comments could not be loaded.
                <p role="alert">{error}</p>
            ) : comments.length === 0 ? (
                // Provide an empty state when the task has no comments.
                <p>No comments yet.</p>
            ) : (
                // Display all retrieved comments when available.
                <div className="comment-list">
                    {comments.map((comment) => {
                        // Match the comment's user ID with a registered profile
                        // to retrieve the name of the person who posted it.
                        const commenter = users.find((user) => user.id === comment.user_id);

                        // Only the original commenter is allowed to edit or delete
                        // their own comment through this interface.
                        const isAuthor = user?.id === comment.user_id;

                        // Check whether this particular comment is in editing mode.
                        const isEditing = editingCommentId === comment.id;

                        return (
                            <article key={comment.id} className="comment-item">
                                {/* Display the commenter's name and posting date. */}
                                <header className="comment-item-header">
                                    <strong>{commenter?.name ?? 'Unknown user'}</strong>

                                    {/* The dateTime attribute provides the original
                                        timestamp while Intl formats it for display. */}
                                    <time dateTime={comment.created_at}>
                                        {new Intl.DateTimeFormat(undefined, {
                                            day: 'numeric',
                                            month: 'short',
                                            hour: 'numeric',
                                            minute: '2-digit',
                                        }).format(new Date(comment.created_at))}
                                    </time>
                                </header>

                                {/* Switch between the editing form and normal comment text
                                    depending on whether this comment is being edited. */}
                                {isEditing ? (
                                    <div className="comment-edit-form">
                                        {/* A controlled textarea keeps its value in React state
                                            so every change is reflected in editingText. */}
                                        <textarea
                                            id={`edit-comment-${comment.id}`}
                                            name={`edit-comment-${comment.id}`}
                                            value={editingText}
                                            onChange={(e) => setEditingText(e.target.value)}
                                            rows={3}
                                            aria-label="Edit comment"
                                        />

                                        {/* Save the updated text when clicked.
                                            Disable the button for empty input or while saving. */}
                                        <button
                                            type="button"
                                            onClick={() => handleSaveComment(comment.id)}
                                            disabled={
                                                !editingText.trim() || savingCommentId !== null
                                            }
                                        >
                                            {savingCommentId === comment.id ? 'Saving...' : 'Save'}
                                        </button>

                                        {/* Allow the user to leave editing mode without saving.
                                            Prevent cancellation while the save request is running. */}
                                        <button
                                            type="button"
                                            onClick={handleCancelEditing}
                                            disabled={savingCommentId !== null}
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                ) : (
                                    // Display the saved comment when it is not being edited.
                                    <p>{comment.text}</p>
                                )}

                                {/* Only display editing and deletion actions to the author.
                                    Hide these actions while the comment is being edited. */}
                                {isAuthor && !isEditing && (
                                    <div className="comment-actions">
                                        {/* Load the existing comment into the editing form. */}
                                        <button
                                            type="button"
                                            onClick={() => handleStartEditing(comment)}
                                        >
                                            Edit
                                        </button>

                                        {/* Delete the comment after confirmation.
                                            Disable deletion while another deletion is running. */}
                                        <button
                                            type="button"
                                            onClick={() => handleDeleteComment(comment.id)}
                                            disabled={deletingCommentId !== null}
                                        >
                                            {deletingCommentId === comment.id
                                                ? 'Deleting...'
                                                : 'Delete'}
                                        </button>
                                    </div>
                                )}
                            </article>
                        );
                    })}
                </div>
            )}

            {/* Also display errors that occur during editing or deletion
                when the existing comments are still available. */}
            {error && comments.length > 0 && <p role="alert">{error}</p>}
        </div>
    );
}
