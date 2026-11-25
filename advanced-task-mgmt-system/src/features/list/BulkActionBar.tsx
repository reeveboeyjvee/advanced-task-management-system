import type { RefObject } from 'react';
import {
    TASK_PRIORITIES,
    TASK_STATUSES,
    type TaskPriority,
    type TaskStatus,
} from '../../types/task';
import type { UserListItem } from '../../types/user';

interface BulkActionBarProps {
    selectedCount: number;
    users: UserListItem[];
    isLoadingUsers: boolean;
    userLoadError: string | null;
    onPriorityChange: (priority: TaskPriority) => void;
    onStatusChange: (status: TaskStatus) => void;
    onAssigneeChange: (assigneeId: string) => void;
    deleteTriggerRef: RefObject<HTMLButtonElement | null>;
    isDeleteMenuOpen: boolean;
    isArchivedView: boolean;
    onArchiveSelected: () => void;
    onRestoreSelected: () => void;
    onDeleteClick: () => void;
}

// Toolbar shown while at least one task is selected.
export default function BulkActionBar({
    selectedCount,
    users,
    isLoadingUsers,
    userLoadError,
    onPriorityChange,
    onStatusChange,
    onAssigneeChange,
    deleteTriggerRef,
    isDeleteMenuOpen,
    isArchivedView,
    onArchiveSelected,
    onRestoreSelected,
    onDeleteClick,
}: BulkActionBarProps) {
    return (
        <div className="bulk-action-toolbar" role="region" aria-label="Bulk task actions">
            <span role="status" aria-live="polite">
                {selectedCount} selected
            </span>

            {isArchivedView ? (
                /* Archived tasks: Restore only. */
                <div className="bulk-action-toolbar__archived">
                    <button type="button" onClick={onRestoreSelected}>
                        Restore selected
                    </button>
                </div>
            ) : (
                /* Active tasks: Bulk update, delete and archive actions. */
                <>
                    <select
                        id="bulk-update-priority"
                        name="bulk-update-priority"
                        aria-label="Bulk update priority"
                        defaultValue=""
                        onChange={(e) =>
                            onPriorityChange(e.target.value as TaskPriority)
                        }
                    >
                        <option value="" disabled>
                            Change priority
                        </option>
                        {TASK_PRIORITIES.map((priority) => (
                            <option key={priority} value={priority}>
                                {priority}
                            </option>
                        ))}
                    </select>
                    <select
                        id="bulk-update-status"
                        name="bulk-update-status"
                        aria-label="Bulk update status"
                        defaultValue=""
                        onChange={(e) =>
                            onStatusChange(e.target.value as TaskStatus)
                        }
                    >
                        <option value="" disabled>
                            Change status
                        </option>
                        {TASK_STATUSES.map((status) => (
                            <option key={status} value={status}>
                                {status}
                            </option>
                        ))}
                    </select>
                    <select
                        id="bulk-update-assignee"
                        name="bulk-update-assignee"
                        aria-label="Bulk update assignee"
                        defaultValue=""
                        disabled={isLoadingUsers || Boolean(userLoadError)}
                        onChange={(e) => onAssigneeChange(e.target.value)}
                    >
                        <option value="" disabled>
                            {isLoadingUsers
                                ? 'Loading assignees...'
                                : userLoadError
                                ? 'Assignees unavailable'
                                : 'Change assignee'}
                        </option>
                        <option value="unassigned">Unassigned</option>
                        {users.map((user) => (
                            <option key={user.id} value={user.id}>
                                {user.name}
                            </option>
                        ))}
                    </select>
                    <button
                        ref={deleteTriggerRef}
                        type="button"
                        aria-expanded={isDeleteMenuOpen}
                        aria-controls="bulk-delete-menu"
                        onClick={onDeleteClick}
                    >
                        Delete selected
                    </button>
                    <button type="button" onClick={onArchiveSelected}>
                        Archive selected
                    </button>
                </>
            )}
        </div>
    );   
}
