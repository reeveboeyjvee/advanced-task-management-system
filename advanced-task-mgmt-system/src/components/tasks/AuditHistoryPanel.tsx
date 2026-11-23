import { useEffect, useState } from 'react';
import { getAuditLogs } from '../../api/auditApi';
import { usePeopleState, useProjectState } from '../../state/StateContext';
import type { Audit } from '../../types/audit';
import { getTasksByIds } from '../../api/taskApi';
import { getChecklistItemsByTaskIds } from '../../api/checklistApi';
import type { Task } from '../../types/task';
import type { ChecklistItem } from '../../types/checklist';
import '../../styles/AuditHistoryPanel.css';    

interface AuditHistoryPanelProps {
    entity: Audit['entity'];
    entityId: string;
    refreshKey?: number;
}

// Capitalise the first letter, for example "updated" becomes "Updated".
function capitalize(value: string) {
    return value.charAt(0).toUpperCase() + value.slice(1);
}

// Retrieve the names of newly added tags.
function getAddedTagNames(value: unknown): string[] {
    if (!Array.isArray(value)) return [];
    return value.filter((name): name is string => typeof name === 'string');
}

// Retrieve the names of remove tags.
function getRemovedTagNames(value: unknown): string[] {
    if (!Array.isArray(value)) return [];
    return value.filter((name): name is string => typeof name === 'string');
}


// Convert database field names into readable labels.
function getFieldLabel(field: string, entity: Audit['entity']) {
    const fieldLabels: Record<string, string> = {
        // A task's title is shown as "Task Title".
        title: entity === 'task' ? 'Task Title' : 'Title',
        name: 'Name',
        description: 'Description',
        status: 'Status',
        priority: 'Priority',
        assignee_id: 'Assignee',
        due_date: 'Due Date',
        start_date: 'Start Date',
        end_date: 'End Date',
        color: 'Color',
        section_id: 'Section',
        project_id: 'Project',
        parent_task_id: 'Parent Task',
        recurrence: 'Recurrence'
    };

    return fieldLabels[field] ?? field
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

// Format date values into D/M/YYYY.
function formatAuditDate(value: unknown): string {
    if (value === null || value === undefined || value === '') {
        return 'None';
    }

    // Handle JavaScript Date objects.
    if (value instanceof Date) {
        if (Number.isNaN(value.getTime())) return 'Invalid date';

        return `${value.getDate()}/${value.getMonth() + 1}/${value.getFullYear()}`;
    }

    if (typeof value !== 'string') {
        return String(value);
    }

    // Extract the date from ISO strings without applying timezone conversion.
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);

    if (!match) {
        return value;
    }

    const [, year, month, day] = match;

    return `${Number(day)}/${Number(month)}/${year}`;
}

// Show recurrence values with a capital first letter.
function formatRecurrence(value: unknown): string {
    if (value === null || value === undefined || value === '' || value === 'none') {
        return 'None';
    }

    if (typeof value === 'string') {
        return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
    }

    return JSON.stringify(value);
}

// Format audit values before displaying them in React.
function formatAuditValue(field: string, value: unknown, users: { id: string; name: string }[],
    projects: { id: string; name: string }[],
    sections: { id: string; name: string }[] = []
): string {
    // Display Unassigned when no assignee is selected.
    if (field === 'assignee_id') {
        if (!value) return 'Unassigned';

        const user = users.find((item) => item.id === String(value));

        return user?.name ?? 'Unknown user';
    }

    // Display the project name instead of its database ID.
    if (field === 'project_id') {
        if (!value) return 'None';

        const project = projects.find(
            (item) => item.id === String(value)
        );

        return project?.name ?? 'Unknown project';
    }

    // Display the section name instead of its database ID.
    if (field === 'section_id') {
        if (!value) return 'None';

        const section = sections.find((item) => item.id === String(value));

        return section?.name ?? 'Unknown section';
    }

    // Display recurrence as Weekly, Daily or Monthly.
    if (field === 'recurrence') {
        return formatRecurrence(value);
    }

    // Format task and project dates.
    if (field === 'due_date' || field === 'start_date' || field === 'end_date') {
        return formatAuditDate(value);
    }

    if (value === null || value === undefined || value === '') {
        return 'None';
    }

    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? 'Invalid date' : value.toLocaleString();
    }

    if (typeof value === 'object') {
        return JSON.stringify(value);
    }

    return String(value);
}

// Format the activity timestamp using Malaysia's timezone.
function formatTimestamp(value: string | Date): string {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return 'Unknown date';
    }

    return date.toLocaleString('en-GB', {
        timeZone: 'Asia/Kuala_Lumpur',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
    });
}

// Generate up to two initials for the user avatar.
function getInitials(name: string) {
    return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join('');
}

// Calculate readable avatar text colour.
function getAvatarTextColor(backgroundColor: string) {
    const hex = backgroundColor.replace('#', '');

    if (!/^[0-9a-fA-F]{6}$/.test(hex)) {
        return '#FFFFFF';
    }

    const red = parseInt(hex.slice(1, 3), 16);
    const green = parseInt(hex.slice(3, 5), 16);
    const blue = parseInt(hex.slice(5, 7), 16);

    const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;

    return luminance > 0.55 ? '#17181d' : '#ffffff';
}

// Generate readable activity descriptions for subtasks and checklist items.
function getActivityDescription(
    log: Audit,
    selectedTaskId: string,
    tasks: Task[],
    checklistItems: ChecklistItem[],
    historyLogs: Audit[]
): string {
    const task = tasks.find((item) => item.id === log.entity_id);
    const parentTask = tasks.find((item) => item.id === task?.parent_task_id);
    // Find the parent's latest title change at or before this activity.
    const parentTitleLog = historyLogs
        .filter((entry) =>
            entry.entity_id === parentTask?.id &&
            entry.changes?.title &&
            new Date(entry.changed_at).getTime() <= new Date(log.changed_at).getTime()
        )
        .sort((a, b) => new Date(b.changed_at).getTime() - new Date(a.changed_at).getTime())[0];

    const parentTaskTitle = String(
        parentTitleLog?.changes?.title?.new ??
        parentTitleLog?.changes?.title?.old ??
        parentTask?.title ??
        'Untitled task'
    );

    const taskTitle = String(
        log.action === 'deleted'
            ? log.changes?.title?.old ?? task?.title ?? 'Untitled task'
            : log.changes?.title?.new ?? task?.title ?? 'Untitled task'
    );

    const isSubtask = task?.parent_task_id === selectedTaskId;
    const isNestedItem = parentTask?.parent_task_id === selectedTaskId;

    // Identify checklist item activity recorded in the task's audit history.
    const checklistChange = Object.entries(log.changes ?? {}).find(([field]) =>
        /^checklist_item_(created|deleted|text|completed):/.test(field)
    );

    if (checklistChange) {
        const [field, change] = checklistChange;
        const [, action, itemId] = field.match(/^checklist_item_(created|deleted|text|completed):(.+)$/) ?? [];

        const checklistItem = checklistItems.find((item) => item.id === itemId);

        const itemTitle = checklistItem?.text
            ?? String(
                action === 'deleted'
                    ? change.old
                    : action === 'created' || action === 'text'
                        ? change.new
                        : 'Checklist'
            );

        let description = 'Updated checklist';

        if (action === 'created') {
            description = 'Added checklist';
        } else if (action === 'deleted') {
            description = 'Deleted checklist';
        } else if (action === 'completed') {
            if (change.new === true) {
                description = 'Completed checklist';
            } else if (change.old === true && change.new === false) {
                description = 'Unchecked checklist';
            }
        }

        return `${description} (at ${taskTitle}): ${itemTitle}`;
    }

    if (isNestedItem) {
        if (log.action === 'created') return `Added checklist (at ${parentTaskTitle}): ${taskTitle}`;
        if (log.action === 'deleted') return `Deleted checklist (at ${parentTaskTitle}): ${taskTitle}`;
        if (log.changes?.status?.new === 'Done') return `Completed checklist (at ${parentTaskTitle}): ${taskTitle}`;
        if (log.changes?.status?.old === 'Done' && log.changes?.status?.new !== 'Done') return `Unchecked checklist (at ${parentTaskTitle}): ${taskTitle}`;
        if (log.action === 'updated') return `Updated checklist (at ${parentTaskTitle}): ${taskTitle}`;
    }

    if (isSubtask) {
        if (log.action === 'created') return `Added subtask: ${taskTitle}`;
        if (log.action === 'deleted') return `Deleted subtask: ${taskTitle}`;
        if (log.changes?.status?.new === 'Done') return `Completed subtask: ${taskTitle}`;
        if (log.changes?.status?.old === 'Done' && log.changes?.status?.new !== 'Done') return `Unchecked subtask: ${taskTitle}`;
        if (log.action === 'updated') return `Updated subtask: ${taskTitle}`;
    }

    // Display tag assignments as a task update, not a separate tag activity.
    if (log.changes?.tags_added || log.changes?.tags_removed) {
        return 'Updated Task';
    }

    return `${capitalize(log.action)} Task`;
}

export default function AuditHistoryPanel({ entity, entityId, refreshKey = 0 }: AuditHistoryPanelProps) {
    // Store the activity history retrieved from the database.
    const [logs, setLogs] = useState<Audit[]>([]);

    // Store the tasks associated with the activity history.
    const [tasks, setTasks] = useState<Task[]>([]);

    // Store checklist items belonging to the selected task and its subtasks.
    const [checklistItems, setChecklistItems] = useState<ChecklistItem[]>([]);

    // Track whether the activity history panel is expanded.
    const [isExpanded, setIsExpanded] = useState(false);

    // Track whether the activity history is loading.
    const [isLoading, setIsLoading] = useState(false);

    // Store an error message if loading fails.
    const [error, setError] = useState<string | null>(null);

    // Retrieve user profiles and avatar colours.
    const { users, avatarColors } = usePeopleState();

    const { projects, archivedProjects, sections } = useProjectState();

    // Load activity history only when the panel is expanded.
    useEffect(() => {
        if (!isExpanded) return;

        let isActive = true;

        async function loadHistory() {
            try {
                setIsLoading(true);
                setError(null);

                const auditData = await getAuditLogs(entity, entityId);

                if (entity === 'task') {
                    // Retrieve tasks, including soft-deleted records, for activity history.
                    const taskIds = [
                        ...new Set([entityId, ...auditData.map((log) => log.entity_id)])
                    ];

                    const initialTasks = await getTasksByIds(taskIds);

                    // Include parent tasks so nested checklist activities can display their names.
                    const parentTaskIds = initialTasks
                        .map((task) => task.parent_task_id)
                        .filter((id): id is string => Boolean(id));

                    const taskData = await getTasksByIds([...new Set([...taskIds, ...parentTaskIds])]);

                    // Retrieve checklist items belonging to the selected task and its subtasks.
                    const checklistData = await getChecklistItemsByTaskIds(taskIds);

                    if (isActive) {
                        setLogs(auditData);
                        setTasks(taskData);
                        setChecklistItems(checklistData);
                    }
                } else if (isActive) {
                    setLogs(auditData);
                }
            } catch (error) {
                if (isActive) {
                    setError(error instanceof Error ? error.message : 'Unable to load activity history.');
                }
            } finally {
                if (isActive) {
                    setIsLoading(false);
                }
            }
        }

        loadHistory();

        return () => {
            isActive = false;
        };
    }, [entity, entityId, refreshKey, isExpanded]);

    return (
        <section className="audit-panel">
            <button
                type="button"
                className="audit-panel-toggle"
                aria-expanded={isExpanded}
                onClick={() => setIsExpanded((expanded) => !expanded)}
            >
                <span className="audit-panel-toggle-content">
                    <span className="audit-panel-icon" aria-hidden="true">
                        <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                            <path d="M3 3v5h5" />
                            <path d="M12 7v5l3 2" />
                        </svg>
                    </span>

                    <span>Activity History</span>
                </span>

                <span className={`audit-panel-chevron ${isExpanded ? 'expanded' : ''}`}>
                    ▼
                </span>
            </button>

            {isExpanded && (
                <div className="audit-panel-content">
                    <div className="audit-panel-heading">
                        <h3>Activity History</h3>
                        <p>Track changes made to this {entity}.</p>
                    </div>

                    {isLoading ? (
                        <p className="audit-panel-message">
                            Loading activity history...
                        </p>
                    ) : error ? (
                        <p className="audit-panel-error" role="alert">
                            {error}
                        </p>
                    ) : logs.length === 0 ? (
                        <p className="audit-panel-empty">
                            No activity recorded yet.
                        </p>
                    ) : (
                        <div className="audit-panel-list">
                            {logs.map((log) => {
                                const user = users.find((item) => item.id === log.user_id);
                                const name = user?.name ?? 'Unknown user';
                                const backgroundColor = (
                                    log.user_id
                                        ? avatarColors[log.user_id]
                                        : undefined
                                ) ?? '#808080';
                                const isSpecialAction = [
                                    'deleted',
                                    'archived',
                                    'restored'
                                ].includes(log.action);
                                // Hide internal metadata fields from the activity history.
                                const visibleChanges = Object.entries(log.changes ?? {}).filter(
                                    ([field]) =>
                                        field !== 'entity_name' &&
                                        field !== 'task_context' &&
                                        field !== 'tags_added' &&
                                        field !== 'tags_removed'
                                );
                                const addedTagNames = getAddedTagNames(log.changes?.tags_added?.new);
                                const removedTagNames = getRemovedTagNames(log.changes?.tags_removed?.old);
                                
                                return (
                                    <article
                                        key={log.id}
                                        className="audit-panel-entry"
                                    >
                                        <div className="audit-panel-entry-header">
                                            <div
                                                className="audit-history-avatar"
                                                style={{
                                                    backgroundColor,
                                                    color: getAvatarTextColor(backgroundColor)
                                                }}
                                            >
                                                {getInitials(name)}
                                            </div>

                                            <div className="audit-panel-entry-info">
                                                <p className="audit-panel-description">
                                                    <strong>{name}</strong>{' '}
                                                    {entity === 'task'
                                                        ? getActivityDescription(log, entityId, tasks, checklistItems, logs)
                                                        : (
                                                            <>
                                                                {capitalize(log.action)}{' '}
                                                                {capitalize(log.entity)}
                                                                {(isSpecialAction || log.action === 'created') && log.changes?.title && (
                                                                    <>
                                                                        :{' '}
                                                                        {formatAuditValue(
                                                                            'title',
                                                                            log.action === 'deleted'
                                                                                ? log.changes.title.old
                                                                                : log.changes.title.new,
                                                                            users,
                                                                            [...projects, ...archivedProjects],
                                                                            sections
                                                                        )}
                                                                    </>
                                                                )}
                                                            </>
                                                        )}
                                                </p>
                                                <small className="audit-panel-timestamp">
                                                    {formatTimestamp(log.changed_at)}
                                                </small>
                                            </div>
                                        </div>
                                        {/* Display all changed task fields and tag assignments together. */}
                                        {(visibleChanges.length > 0 || 
                                          addedTagNames.length > 0  || 
                                          removedTagNames.length > 0
                                        ) &&
                                            !isSpecialAction &&
                                            log.action !== 'created' &&
                                            !visibleChanges.some(([field]) => field.startsWith('checklist_item_')) && (
                                                <div className="audit-panel-changes">
                                                    {visibleChanges.map(([field, change]) => (
                                                        <div key={field} className="audit-panel-change">
                                                            <span className="audit-panel-field">
                                                                {getFieldLabel(field, log.entity)}
                                                            </span>

                                                            <div className="audit-panel-values">
                                                                <span className="audit-panel-old-value">
                                                                    {formatAuditValue(
                                                                        field,
                                                                        change.old,
                                                                        users,
                                                                        [...projects, ...archivedProjects],
                                                                        sections
                                                                    )}
                                                                </span>

                                                                <span className="audit-panel-arrow" aria-label="changed to">
                                                                    →
                                                                </span>

                                                                <span className="audit-panel-new-value">
                                                                    {formatAuditValue(
                                                                        field,
                                                                        change.new,
                                                                        users,
                                                                        [...projects, ...archivedProjects],
                                                                        sections
                                                                    )}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    ))}

                                                    {removedTagNames.length > 0 && (
                                                        <div className="audit-panel-change">
                                                            <span className="audit-panel-field">
                                                                {removedTagNames.length === 1 ? 'Removed tag' : 'Removed tags'}
                                                            </span>

                                                            <div className="audit-panel-values">
                                                                <span className="audit-panel-new-value">
                                                                    {removedTagNames.join(', ')}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    )}

                                                    {addedTagNames.length > 0 && (
                                                        <div className="audit-panel-change">
                                                            <span className="audit-panel-field">
                                                                {addedTagNames.length === 1 ? 'Added tag' : 'Added tags'}
                                                            </span>

                                                            <div className="audit-panel-values">
                                                                <span className="audit-panel-new-value">
                                                                    {addedTagNames.join(', ')}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                    </article>
                                )
                            })}
                        </div>
                    )}
                </div>
            )}
        </section>
    )
}