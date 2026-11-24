import { useState } from 'react';
import { addComment } from '../../api/commentApi';

interface CommentFormProps {
    taskId: string;
    onCommentAdded: () => void;
}

export default function CommentForm({ taskId, onCommentAdded }: CommentFormProps) {
    const [text, setText] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Save a new comment for the selected task.
    async function handleSubmit() {
        const trimmedText = text.trim();

        if (!trimmedText || isSubmitting) return;

        try {
            setIsSubmitting(true);
            setError(null);

            await addComment(taskId, trimmedText);

            setText('');
            onCommentAdded();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Unable to add comment.');
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
        <div className="comment-form">
            <textarea
                id="task-comment"
                name="task-comment"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Write a comment..."
                aria-label="Write a comment"
                rows={3}
            />
            <button type="button" onClick={handleSubmit} disabled={!text.trim() || isSubmitting}>
                {isSubmitting ? 'Posting...' : 'Add Comment'}
            </button>
            {error && <p role="alert">{error}</p>}
        </div>
    );
}
