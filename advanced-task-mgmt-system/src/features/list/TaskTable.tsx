
import { memo } from 'react';
import { addDays, isWithinInterval } from 'date-fns';
import { isTaskOverdue, getMalaysiaToday } from '../../logic/taskFilters';
import {
    TASK_PRIORITIES,
    TASK_STATUSES,
    type Task,
    type TaskPriority,
    type TaskStatus,
} from '../../types/task';
import type { Tag } from '../../types/tag';
import { getContrastingTextColor } from '../../utils/tagColor';
import { formatDateOnly, parseDateOnly } from '../../utils/dateUtils';

interface TaskTableProps {
    tasks: Task[];
    isArchivedView: boolean;
    showProjectColumn: boolean;

    // Identifies the current user for user-specific row actions.
    currentUserId: string | null;

    // Tracks selected rows and delegates selection changes to the parent.
    selectedTaskIds: Set<string>;
    onToggleSelect: (taskId: string) => void;

    // Lookup maps avoid repeatedly searching full project, user, and tag lists.
    projectNames: Map<string, string>;
    userNames: Map<string, string>;
    taskTagsByTaskId: Map<string, Tag[]>;
    blockedTaskIds: Set<string>;

    // Allows the table to show loading or unavailable states for related data.
    isLoadingUsers: boolean;
    userLoadError: string | null;
    areTagsLoading: boolean;
    areTagsUnavailable: boolean;

    // Identifies rows with an ongoing save or a pending delete confirmation.
    savingTaskIds: Set<string>;
    pendingDeleteTaskId: string | null;

    // Parent-provided handlers keep task updates and persistence outside this table.
    onPriorityChange: (task: Task, priority: TaskPriority) => void;
    onStatusChange: (task: Task, status: TaskStatus) => void;
    onEdit: (task: Task) => void;
    onDuplicate: (task: Task) => void;
    onArchive: (task: Task) => void;
    onRestore: (task: Task) => void;
    onDeleteClick: (task: Task, trigger: HTMLButtonElement) => void;
}

// Matches the Dashboard's definition of tasks due within the next 7 days.
const DUE_SOON_DAYS = 7;

// Identifies unfinished tasks due today or within the upcoming 7-day period.
// Overdue tasks are handled separately so they can receive their own styling.
function isTaskDueSoon(task: Task, today: Date): boolean {
    if (task.status === 'Done' || !task.due_date) return false;

    // Parse the date-only value using the project's date utility.
    const dueDate = parseDateOnly(task.due_date);
    if (!dueDate) return false;

    return isWithinInterval(dueDate, { start: today, end: addDays(today, DUE_SOON_DAYS) });
}

// Displays tasks in a table on wider screens and as responsive cards on narrow screens.
// The responsive layout is handled by CSS using each cell's data-label.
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
    onDeleteClick,
}: TaskTableProps) {
    // Use Malaysia's current date consistently when checking due-soon tasks.
    const today = getMalaysiaToday();

    // Provides a meaningful label for each possible assignee-loading state.
    function getAssigneeLabel(task: Task) {
        if (isLoadingUsers) return '—';
        if (userLoadError) return 'Unable to load users';
        if (!task.assignee_id) return 'Unassigned';
        return userNames.get(task.assignee_id) ?? 'Unknown user';
    }

    // Handles tag loading states and applies readable text colours to tag badges.
    function renderTags(task: Task) {
        if (areTagsLoading) return 'Loading tags...';
        if (areTagsUnavailable) return 'Tags unavailable';

        return (taskTagsByTaskId.get(task.id) ?? []).map((tag) => {
            // Use a neutral fallback when a tag has no saved colour.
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
            {/* Keeps column widths aligned when the project column is optional. */}
            <colgroup>
                <col className="task-select-column" />
                <col className="task-title-column" />
                {showProjectColumn && <col className="task-project-column" />}
                <col className="task-priority-column" />
                <col className="task-status-column" />
                <col className="task-assignee-column" />
                <col className="task-date-column" />
                <col className="task-date-column" />
                <col className="task-actions-column" />
            </colgroup>
            <thead>
                <tr>
                    <th>
                        <span className="visually-hidden">Select</span>
                    </th>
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
                    // Row-level state controls whether task updates are temporarily disabled.
                    const isSaving = savingTaskIds.has(task.id);

                    return (
                        <tr key={task.id}>
                            <td className="task-cell-select">
                                <input
                                    type="checkbox"
                                    id={`select-task-${task.id}`}
                                    name={`select-task-${task.id}`}
                                    checked={selectedTaskIds.has(task.id)}
                                    onChange={() => onToggleSelect(task.id)}
                                    aria-label={`Select ${task.title}`}
                                />
                            </td>
                            <td className="task-cell-title">
                                <strong>{task.title}</strong>
                                {blockedTaskIds.has(task.id) && (
                                    // Provides both a visible indicator and an accessible explanation.
                                    <span
                                        className="task-blocked-indicator"
                                        role="img"
                                        aria-label="Blocked by another task"
                                        title="Blocked by another task. Edit this task to view which task it depends on."
                                    >
                                        ⛔
                                    </span>
                                )}
                                {task.description && <p>{task.description}</p>}
                                <div className="task-tags">{renderTags(task)}</div>
                            </td>
                            {showProjectColumn && (
                                <td data-label="Project">
                                    {task.project_id
                                        ? (projectNames.get(task.project_id) ?? 'Unknown project')
                                        : 'No project'}
                                </td>
                            )}
                            <td data-label="Priority">
                                {/* Controlled selects display the task's current shared state.
                                    Parent handlers perform the update and persistence. */}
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
                            <td data-label="Status">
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
                            <td data-label="Assignee" title={getAssigneeLabel(task)}>
                                {getAssigneeLabel(task)}
                            </td>
                            <td data-label="Start Date">{formatDateOnly(task.start_date)}</td>
                            <td data-label="Due Date">
                                {isTaskOverdue(task) ? (
                                    // Overdue tasks take priority over the due-soon indicator.
                                    <div className="task-overdue-indicator">
                                        <span>{formatDateOnly(task.due_date)}</span>
                                    </div>
                                ) : isTaskDueSoon(task, today) ? (
                                    <div
                                        className="task-due-soon-indicator"
                                        title="Due within the next 7 days"
                                    >
                                        <span>{formatDateOnly(task.due_date)}</span>
                                        {/* Makes the due-soon status available to screen readers. */}
                                        <span className="visually-hidden">
                                            {' '}
                                            (due within the next 7 days)
                                        </span>
                                    </div>
                                ) : (
                                    formatDateOnly(task.due_date)
                                )}
                            </td>
                            <td className="task-actions-cell">
                                {/* Archived rows offer restoration only; active rows offer task
                                    management actions and a conditional delete option. */}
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
                                        {(task.project_id !== null ||
                                            task.created_by === currentUserId ||
                                            task.assignee_id === currentUserId) && (
                                            <button
                                                type="button"
                                                className="task-delete-trigger"
                                                aria-expanded={pendingDeleteTaskId === task.id}
                                                aria-controls={`delete-menu-${task.id}`}
                                                onClick={(e) =>
                                                    onDeleteClick(task, e.currentTarget)
                                                }
                                            >
                                                Delete
                                            </button>
                                        )}
                                    </div>
                                )}
                            </td>
                        </tr>
                    );
                })}
            </tbody>
        </table>
    );
}

// Avoids re-rendering when the table's props remain shallowly unchanged.
export default memo(TaskTable);
