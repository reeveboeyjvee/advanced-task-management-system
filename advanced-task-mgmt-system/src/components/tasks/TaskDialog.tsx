import { useEffect, useRef, useState } from 'react';
import type { Task } from '../../types/task';
import type { CreateTaskInput } from '../../api/taskApi';
import { useTasks } from '../../hooks/useTasks';
import { useAuth } from '../../hooks/useAuth';
import { useAppState } from '../../state/StateContext';
import TaskForm from './TaskForm';
import { clearFormDraft, getFormDraftKey } from '../../utils/formDraft';
import CommentForm from './CommentForm';
import CommentList from './CommentList';
import AuditHistoryPanel from '../../features/projects/AuditHistoryPanel';

interface TaskDialogProps {
    task?: Task | null;
    initialProjectId?: string | null;
    onClose: () => void;
}

export default function TaskDialog({ task, initialProjectId, onClose }: TaskDialogProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const { projects, sections } = useAppState();
    const { addTask, editTask } = useTasks();
    const { user } = useAuth();
    const draftKey = getFormDraftKey(user?.id ?? 'anonymous', 'task', task?.id);
    const [commentsRefreshKey, setCommentsRefreshKey] = useState(0);

    // Open the dialog when this component appears and close it when it is removed.
    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        dialog.showModal();

        return () => {
            if (dialog.open) dialog.close();
        };
    }, []);

    // Decide whether to create a new task or update the selected task.
    async function handleSubmit(taskData: CreateTaskInput): Promise<boolean> {
        const success = task ? await editTask(task.id, taskData, { refresh: false }) : await addTask(taskData);

        // Close the dialog only after the database operation succeeds.
        if (success) onClose();
        return success;
    }

    return (
        <dialog ref={dialogRef} className="task-dialog" aria-labelledby="task-dialog-title"
            onCancel={(e) => {
                e.preventDefault();
                clearFormDraft(draftKey);
                onClose();
            }}
        >
            <TaskForm key={task?.id ?? 'new'} task={task} projects={projects} sections={sections}
                initialProjectId={initialProjectId} onSubmit={handleSubmit} onCancel={onClose}>
                {task && (
                    <div>
                        <section className="task-dialog-comments">
                            <CommentList
                                taskId={task.id}
                                refreshKey={commentsRefreshKey}
                            />
                            <CommentForm
                                taskId={task.id}
                                onCommentAdded={() =>
                                    setCommentsRefreshKey((previous) => previous + 1)
                                }
                            />
                        </section>
                        <section className="task-dialog-history">
                            <AuditHistoryPanel
                                entity="task"
                                entityId={task.id}
                            />
                        </section>
                    </div>
                )}
            </TaskForm>
        </dialog>
    )
}