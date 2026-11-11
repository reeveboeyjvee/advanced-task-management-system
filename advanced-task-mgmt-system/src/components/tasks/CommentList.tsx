import { useEffect, useState } from 'react';
import { getComments } from '../../api/commentApi';
import { getUsers } from '../../api/userApi';
import type { Comment } from '../../types/comment';
import type { UserProfile } from '../../types/user';

interface CommentListProps {
    taskId: string;
    refreshKey: number;
}

export default function CommentList({ taskId, refreshKey }: CommentListProps) {
    const [comments, setComments] = useState<Comment[]>([]);
    const [users, setUsers] = useState<UserProfile[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Retrieve comments and registered user profiles.
    useEffect(() => {
        let isActive = true;

        async function loadComments() {
            try {
                setIsLoading(true);
                setError(null);

                // Retrieves comments and user profiles concurrently.
                const [commentData, userData] = await Promise.all([
                    getComments(taskId),
                    getUsers(),
                ]);

                if (isActive) {
                    setComments(commentData);
                    setUsers(userData);
                }
            } catch (err) {
                if (isActive) {
                    setError(err instanceof Error ? err.message : 'Unable to load comments.');
                }
            } finally {
                if (isActive) {
                    setIsLoading(false);
                }
            }
        }

        loadComments();

        return () => {
            isActive = false;
        };
    }, [taskId, refreshKey]);

    return (
        <div className="task-comments-list">
            <h3>Comments ({comments.length})</h3>
            {isLoading ? (
                <p>Loading comments...</p>
            ) : error ? (
                <p role="alert">{error}</p>
            ) : comments.length === 0 ? (
                <p>No comments yet.</p>
            ) : (
                <div className="comment-list">
                    {comments.map((comment) => {
                        const commenter = users.find((user) => user.id === comment.user_id);
                        return (
                            <article key={comment.id} className="comment-item">
                                <header className="comment-item-header">
                                    <strong>{commenter?.name ?? 'Unknown user'}</strong>
                                    <time dateTime={comment.created_at}>
                                        {new Intl.DateTimeFormat(undefined, {
                                            day: 'numeric',
                                            month: 'short',
                                            hour: 'numeric',
                                            minute: '2-digit',
                                        }).format(new Date(comment.created_at))}
                                    </time>
                                </header>
                                <p>{comment.text}</p>
                            </article>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
