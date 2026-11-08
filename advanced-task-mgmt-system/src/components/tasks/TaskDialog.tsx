import { useEffect, useRef, useState } from 'react';
import type { Task } from '../../types/task';
import { useTasks } from '../../hooks/useTasks';
import { useAuth } from '../../hooks/useAuth';
import { useAppState } from '../../state/StateContext';
import { useToast } from '../../state/ToastContext';
import TaskForm, { type TaskFormSubmitData } from './TaskForm';
import { clearFormDraft, getFormDraftKey } from '../../utils/formDraft';
import CommentForm from './CommentForm';
import CommentList from './CommentList';
import AuditHistoryPanel from '../../features/projects/AuditHistoryPanel';
import { canAddChecklistItem, getChecklistItems, getChecklistProgress, validateChecklistTitle } from 
'../../logic/checklistRules';
import { saveTaskTagIds } from '../../api/tagApi';

interface TaskDialogProps {
    task?: Task | null;
    initialProjectId?: string | null;
    onClose: () => void;
}

export default function TaskDialog({ task, initialProjectId, onClose }: TaskDialogProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const { projects, sections, tasks } = useAppState();
    const { addTask, addTaskWithResult, editTask } = useTasks();
    const { user } = useAuth();
    const { showToast } = useToast();
    const draftKey = getFormDraftKey(user?.id ?? 'anonymous', 'task', task?.id);
    const [commentsRefreshKey, setCommentsRefreshKey] = useState(0);
    const [subtaskStatusOverrides, setSubtaskStatusOverrides] = useState<Record<string, Task['status']>>({});
    const [savingSubtaskIds, setSavingSubtaskIds] = useState<Set<string>>(() => new Set());
    
    // Store input text separately for each checklist item's parent.
    const [checklistTitles, setChecklistTitles] = useState<Record<string, string>>({});
    const createdTaskId = useRef<string | null>(null);
    
    // Get active checklist items directly belonging to the selected task.
    const subtasks = task ? getChecklistItems(task.id, tasks) : [];

    // Calculate completion progress from the checklist items.
    const checklistProgress = task ? getChecklistProgress(task.id, tasks) : null;

    // Only top-level active tasks can contain checklist items.
    const canAddSubtask = task ? canAddChecklistItem(task, tasks) : false;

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
    async function handleSubmit({ tagIds, ...taskData }: TaskFormSubmitData): Promise<boolean> {
        let taskId: string;
        let success: boolean;

        if (task) {
            taskId = task.id;
            success = await editTask(taskId, taskData, { refresh: false });
        } else if (createdTaskId.current) {
            // Retry updates the task already created if saving its tags previously failed.
            taskId = createdTaskId.current;
            success = await editTask(taskId, taskData, { refresh: false });
        } else {
            const createdTask = await addTaskWithResult(taskData);
            if (!createdTask) return false;

            taskId = createdTask.id;
            createdTaskId.current = taskId;
            success = true;
        }

        if (!success) return false;

        try {
            await saveTaskTagIds(taskId, tagIds);
        } catch (error) {
            console.error('Unable to save task tags:', error);
            showToast('Task saved, but its tags could not be saved. Please try again.', 'error');
            return false;
        }

        // Close the dialog only after the database operation succeeds.
        onClose();
        return true;
    }

    // Add a checklist item under the selected parent task.
    async function handleAddChecklistItem(parentTask: Task) {
        const title = checklistTitles[parentTask.id] ?? '';

        // Check whether the parent can contain another checklist level.
        if (!canAddChecklistItem(parentTask, tasks) || !validateChecklistTitle(title)) {
            return;
        }

        const success = await addTask({
            title: title.trim(),
            priority: 'Medium',
            status: 'To Do',
            parent_task_id: parentTask.id,
            project_id: parentTask.project_id,
            section_id: parentTask.section_id
        });

        // Clear only the input belonging to this parent.
        if (success) {
            setChecklistTitles((previous) => ({ ...previous, [parentTask.id]: '' }));
        }
    }

    async function handleSubtaskStatusChange(subtask: Task) {
        if (savingSubtaskIds.has(subtask.id)) return;

        const currentStatus = subtaskStatusOverrides[subtask.id] ?? subtask.status;
        const nextStatus = currentStatus === 'Done' ? 'To Do' : 'Done';
        setSubtaskStatusOverrides((previous) => ({ ...previous, [subtask.id]: nextStatus }));
        setSavingSubtaskIds((previous) => new Set(previous).add(subtask.id));

        await editTask(subtask.id, { status: nextStatus }, { refresh: false });

        setSubtaskStatusOverrides((previous) => {
            const updated = { ...previous };
            delete updated[subtask.id];
            return updated;
        });
        setSavingSubtaskIds((previous) => {
            const updated = new Set(previous);
            updated.delete(subtask.id);
            return updated;
        });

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
                        <section className="task-dialog-subtasks">
                        <h3>Subtasks</h3>
                        {/* Show progress for the selected task's direct checklist items. */}
                        {checklistProgress && (
                            <div className="subtask-progress">
                                <p>
                                    {checklistProgress.completedItems} / {checklistProgress.totalItems} completed — {checklistProgress.percentage}%
                                </p>
                                <progress value={checklistProgress.percentage} max="100"/>
                            </div>
                        )}
                        {/* Allow adding checklist items under the selected task. */}
                        {canAddSubtask && (
                            <div className="subtask-input-group">
                                <input
                                    type="text"
                                    value={checklistTitles[task.id] ?? ''}
                                    onChange={(e) => setChecklistTitles((previous) => ({
                                        ...previous,
                                        [task.id]: e.target.value
                                    }))}
                                    placeholder="New checklist item"
                                />
                                <button
                                    type="button"
                                    onClick={() => handleAddChecklistItem(task)}
                                    disabled={!validateChecklistTitle(checklistTitles[task.id] ?? '')}
                                >
                                    Add
                                </button>
                            </div>
                        )}
                        {subtasks.length === 0 ? (
                            <p>No checklist items yet.</p>
                        ) : (
                            <ul className="subtask-list">
                                {subtasks.map((subtask) => {
                                    // Retrieve the nested items belonging to this subtask.
                                    const nestedItems = getChecklistItems(subtask.id, tasks);
                                    const nestedProgress = getChecklistProgress(subtask.id, tasks);
                                    const canAddNestedItem = canAddChecklistItem(subtask, tasks);
                                    return (
                                        <li key={subtask.id}>
                                            {/* Level 2: Subtask */}
                                            <div className="checklist-item">
                                                <input
                                                    type="checkbox"
                                                    checked={(subtaskStatusOverrides[subtask.id] ??
                                                        subtask.status) === 'Done'}
                                                    disabled={savingSubtaskIds.has(subtask.id)}
                                                    onChange={() => handleSubtaskStatusChange(subtask)}
                                                />
                                                <span>{subtask.title}</span>
                                            </div>
                                            {/* Show progress for this subtask's nested items. */}
                                            {nestedProgress && (
                                                <div className="subtask-progress nested-progress">
                                                    <p>
                                                        {nestedProgress.completedItems} / {nestedProgress.totalItems} completed — {nestedProgress.percentage}%
                                                    </p>
                                                    <progress value={nestedProgress.percentage} max="100"/>
                                                </div>
                                            )}
                                            {/* Level 3: Nested checklist items */}
                                            {nestedItems.length > 0 && (
                                                <ul className="nested-checklist-list">
                                                    {nestedItems.map((nestedItem) => (
                                                        <li key={nestedItem.id}>
                                                            <div className="checklist-item">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={
                                                                        (subtaskStatusOverrides[nestedItem.id] 
                                                                        ?? nestedItem.status) === 'Done'}
                                                                    disabled={
                                                                        savingSubtaskIds.has(nestedItem.id)
                                                                    }
                                                                    onChange={() => 
                                                                        handleSubtaskStatusChange(nestedItem)
                                                                    }
                                                                />
                                                                <span>{nestedItem.title}</span>
                                                            </div>
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}
                                            {/* Only Level 2 items can contain Level 3 items. */}
                                            {canAddNestedItem && (
                                                <div className="subtask-input-group nested-input-group">
                                                    <input
                                                        type="text"
                                                        value={checklistTitles[subtask.id] ?? ''}
                                                        onChange={(e) => setChecklistTitles((previous) => ({
                                                            ...previous,
                                                            [subtask.id]: e.target.value
                                                        }))}
                                                        placeholder="New nested item"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => handleAddChecklistItem(subtask)}
                                                        disabled={!validateChecklistTitle(
                                                            checklistTitles[subtask.id] ?? '')}
                                                    >
                                                        Add
                                                    </button>
                                                </div>
                                            )}
                                        </li>
                                    )
                                })}
                            </ul>
                        )}
                    </section>
                        <section className="task-dialog-comments">
                            <CommentList taskId={task.id} refreshKey={commentsRefreshKey}/>
                            <CommentForm taskId={task.id}
                                onCommentAdded={() => setCommentsRefreshKey((previous) => previous + 1)}
                            />
                        </section>
                        <section className="task-dialog-history">
                            <AuditHistoryPanel entity="task" entityId={task.id}/>
                        </section>
                    </div>
                )}
            </TaskForm>
        </dialog>
    )
}