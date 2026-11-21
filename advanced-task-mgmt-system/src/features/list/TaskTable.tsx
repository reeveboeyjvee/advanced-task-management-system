import { memo } from 'react';
import { TASK_PRIORITIES, TASK_STATUSES, type Task, type TaskPriority,
    type TaskStatus
} from '../../types/task';
import type { Tag } from '../../types/tag';
import { isTaskOverdue } from '../../logic/taskFilters';
import { getContrastingTextColor } from '../../utils/tagColor';
import { formatDateOnly } from '../../utils/dateUtils';

interface TaskTableProps {
    tasks: Task[];
    isArchivedView: boolean;
    showProjectColumn: boolean;

    // User
    currentUserId: string | null;

    // Selection
    selectedTaskIds: Set<string>;
    onToggleSelect: (taskId: string) => void;

    // Lookups
    projectNames: Map<string, string>;
    userNames: Map<string, string>;
    taskTagsByTaskId: Map<string, Tag[]>;
    blockedTaskIds: Set<string>;

    // Loading and error states
    isLoadingUsers: boolean;
    userLoadError: string | null;
    areTagsLoading: boolean;
    areTagsUnavailable: boolean;

    // Row state
    savingTaskIds: Set<string>;
    pendingDeleteTaskId: string | null;

    // Row actions
    onPriorityChange: (task: Task, priority: TaskPriority) => void;
    onStatusChange: (task: Task, status: TaskStatus) => void;
    onEdit: (task: Task) => void;
    onDuplicate: (task: Task) => void;
    onArchive: (task: Task) => void;
    onRestore: (task: Task) => void;
    onDeleteClick: (task: Task, trigger: HTMLButtonElement) => void;
}

// Table of the tasks inside one group.
function TaskTable({
    tasks,
    isArchivedView,
    showProjectColumn,
    currentUserId,
    selectedTaskIds,
    onToggleSelect,
    projectNames,
    userNames,
    taskTagsByTaskId,
    blockedTaskIds,
    isLoadingUsers,
    userLoadError,
    areTagsLoading,
    areTagsUnavailable,
    savingTaskIds,
    pendingDeleteTaskId,
    onPriorityChange,
    onStatusChange,
    onEdit,
    onDuplicate,
    onArchive,
    onRestore,
    onDeleteClick
}: TaskTableProps) {
    // Keep rows visually stable while assignee profiles load.
    function getAssigneeLabel(task: Task) {
        if (isLoadingUsers) return '—';
        if (userLoadError) return 'Unable to load users';
        if (!task.assignee_id) return 'Unassigned';
        return userNames.get(task.assignee_id) ?? 'Unknown user';
    }

    function renderTags(task: Task) {
        if (areTagsLoading) return 'Loading tags...';
        if (areTagsUnavailable) return 'Tags unavailable';

        return (taskTagsByTaskId.get(task.id) ?? []).map((tag) => {
            const tagColor = tag.color ?? '#e5e7eb';
            return (
                <span
                    key={tag.id}
                    className="task-tag"
                    style={{ backgroundColor: tagColor, color: getContrastingTextColor(tagColor) }}
                >
                    {tag.name}
                </span>
            );
        });
    }

    return (
        <table className="task-list-table">
            <thead>
                <tr>
                    {!isArchivedView && <th>Select</th>}
                    <th>Task</th>
                    {showProjectColumn && <th>Project</th>}
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Assignee</th>
                    <th>Start Date</th>
                    <th>Due Date</th>
                    <th>Actions</th>
                </tr>
            </thead>
            <tbody>
                {tasks.map((task) => {
                    const isSaving = savingTaskIds.has(task.id);
                    return (
                        <tr key={task.id}>
                            {/* Each active task has its own checkbox for individual selection. */}
                            {!isArchivedView && (
                                <td>
                                    <input
                                        type="checkbox"
                                        checked={selectedTaskIds.has(task.id)}
                                        onChange={() => onToggleSelect(task.id)}
                                        aria-label={`Select ${task.title}`}
                                    />
                                </td>
                            )}
                            <td>
                                <strong>{task.title}</strong>
                                {blockedTaskIds.has(task.id) && (
                                    <span
                                        className="task-blocked-indicator"
                                        role="img"
                                        aria-label="Blocked by another task"
                                        title="Blocked by another task"
                                    >
                                        ⛔
                                    </span>
                                )}
                                {task.description && <p>{task.description}</p>}
                                <div className="task-tags">{renderTags(task)}</div>
                            </td>
                            {showProjectColumn && (
                                <td>
                                    {task.project_id
                                        ? (projectNames.get(task.project_id) ?? 'Unknown project')
                                        : 'No project'}
                                </td>
                            )}
                            <td>
                                {/* Controlled inputs reflect shared state. Successful saves
                                    dispatch updated records, which changes these values. */}
                                <select
                                    className="filter-select"
                                    id={`task-priority-${task.id}`}
                                    name={`task-priority-${task.id}`}
                                    aria-label={`Priority for ${task.title}`}
                                    value={task.priority}
                                    onChange={(e) =>
                                        onPriorityChange(task, e.target.value as TaskPriority)
                                    }
                                    disabled={isArchivedView || isSaving}
                                >
                                    {TASK_PRIORITIES.map((priority) => (
                                        <option key={priority} value={priority}>
                                            {priority}
                                        </option>
                                    ))}
                                </select>
                            </td>
                            <td>
                                <select
                                    className="filter-select"
                                    id={`task-status-${task.id}`}
                                    name={`task-status-${task.id}`}
                                    aria-label={`Status for ${task.title}`}
                                    value={task.status}
                                    onChange={(e) =>
                                        onStatusChange(task, e.target.value as TaskStatus)
                                    }
                                    disabled={isArchivedView || isSaving}
                                >
                                    {TASK_STATUSES.map((status) => (
                                        <option key={status} value={status}>
                                            {status}
                                        </option>
                                    ))}
                                </select>
                            </td>
                            <td>{getAssigneeLabel(task)}</td>
                            <td>{formatDateOnly(task.start_date)}</td>
                            <td>
                                {isTaskOverdue(task) ? (
                                    <div className="task-overdue-indicator">
                                        <span>{formatDateOnly(task.due_date)}</span>
                                    </div>
                                ) : (
                                    formatDateOnly(task.due_date)
                                )}
                            </td>
                            <td className="task-actions-cell">
                                {/* Archived tasks can only be restored. Active tasks expose edit,
                                    duplicate, archive and confirmed-delete actions. */}
                                {isArchivedView ? (
                                    <button type="button" onClick={() => onRestore(task)}>
                                        Restore
                                    </button>
                                ) : (
                                    <div>
                                        <button type="button" onClick={() => onEdit(task)}>
                                            Edit
                                        </button>
                                        <button type="button" onClick={() => onDuplicate(task)}>
                                            Duplicate
                                        </button>
                                        <button type="button" onClick={() => onArchive(task)}>
                                            Archive
                                        </button>
                                        {(
                                            task.project_id !== null ||
                                            task.created_by === currentUserId ||
                                            task.assignee_id === currentUserId) && (
                                            <button
                                                type="button"
                                                className="task-delete-trigger"
                                                aria-expanded={pendingDeleteTaskId === task.id}
                                                aria-controls={`delete-menu-${task.id}`}
                                                onClick={(e) => onDeleteClick(task, e.currentTarget)}
                                            >
                                                Delete
                                            </button>
                                        )}
                                    </div>
                                )}
                            </td>
                        </tr>
                    )
                })}
            </tbody>
        </table>
    )
}

export default memo(TaskTable);