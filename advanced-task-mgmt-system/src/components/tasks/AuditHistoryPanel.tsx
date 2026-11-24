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

// Retrieve the names of newly added tags from the audit change data.
function getAddedTagNames(value: unknown): string[] {
    // Check that the value is an array before using array methods.
    if (!Array.isArray(value)) return [];

    // Keep only string values because tag names are stored as text.
    return value.filter((name): name is string => typeof name === 'string');
}

// Retrieve the names of removed tags from the audit change data.
function getRemovedTagNames(value: unknown): string[] {
    // Check that the value is an array before using array methods.
    if (!Array.isArray(value)) return [];

    // Keep only string values so the returned list contains valid tag names.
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
        recurrence: 'Recurrence',
    };

    // Use the custom label when one exists; otherwise, format the database field name.
    return (
        fieldLabels[field] ??
        field.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
    );
}

// Format date values into D/M/YYYY.
function formatAuditDate(value: unknown): string {
    // Show None when the field does not contain a date.
    if (value === null || value === undefined || value === '') {
        return 'None';
    }

    // Handle JavaScript Date objects.
    if (value instanceof Date) {
        // Check that the Date object contains a valid date.
        if (Number.isNaN(value.getTime())) return 'Invalid date';

        return `${value.getDate()}/${value.getMonth() + 1}/${value.getFullYear()}`;
    }

    // Convert non-string values to text without attempting date formatting.
    if (typeof value !== 'string') {
        return String(value);
    }

    // Extract the date from ISO strings without applying timezone conversion.
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);

    // Keep the original value if it does not match the expected date format.
    if (!match) {
        return value;
    }

    const [, year, month, day] = match;

    // Convert the date parts into D/M/YYYY format.
    return `${Number(day)}/${Number(month)}/${year}`;
}

// Show recurrence values with a capital first letter.
function formatRecurrence(value: unknown): string {
    // Display None when recurrence is not set or is disabled.
    if (value === null || value === undefined || value === '' || value === 'none') {
        return 'None';
    }

    // Format text values so they have a capital first letter.
    if (typeof value === 'string') {
        return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
    }

    // Convert other recurrence values into readable JSON text.
    return JSON.stringify(value);
}

// Format audit values before displaying them in React.
function formatAuditValue(
    field: string,
    value: unknown,
    users: { id: string; name: string }[],
    projects: { id: string; name: string }[],
    sections: { id: string; name: string }[] = [],
): string {
    // Display Unassigned when no assignee is selected.
    if (field === 'assignee_id') {
        if (!value) return 'Unassigned';

        // Find the user whose ID matches the value stored in the audit log.
        const user = users.find((item) => item.id === String(value));

        return user?.name ?? 'Unknown user';
    }

    // Display the project name instead of its database ID.
    if (field === 'project_id') {
        if (!value) return 'None';

        // Find the project using the ID recorded in the audit log.
        const project = projects.find((item) => item.id === String(value));

        return project?.name ?? 'Unknown project';
    }

    // Display the section name instead of its database ID.
    if (field === 'section_id') {
        if (!value) return 'None';

        // Find the section using its recorded ID.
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

    // Display None when the audit value is empty.
    if (value === null || value === undefined || value === '') {
        return 'None';
    }

    // Convert valid Date objects into readable local date and time text.
    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? 'Invalid date' : value.toLocaleString();
    }

    // Convert object values into JSON text so they can be displayed.
    if (typeof value === 'object') {
        return JSON.stringify(value);
    }

    // Convert remaining values, such as numbers and booleans, into strings.
    return String(value);
}

// Format the activity timestamp using Malaysia's timezone.
function formatTimestamp(value: string | Date): string {
    // Convert the stored timestamp into a JavaScript Date object.
    const date = new Date(value);

    // Show a fallback when the timestamp cannot be converted into a valid date.
    if (Number.isNaN(date.getTime())) {
        return 'Unknown date';
    }

    // Display the timestamp in Malaysia time using a consistent date and time format.
    return date.toLocaleString('en-GB', {
        timeZone: 'Asia/Kuala_Lumpur',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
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
    // Remove the # symbol before checking the hexadecimal colour value.
    const hex = backgroundColor.replace('#', '');

    // Use white text when the background colour is not a valid six-digit hexadecimal value.
    if (!/^[0-9a-fA-F]{6}$/.test(hex)) {
        return '#FFFFFF';
    }

    // Convert the hexadecimal colour into its red, green and blue values.
    const red = parseInt(hex.slice(1, 3), 16);
    const green = parseInt(hex.slice(3, 5), 16);
    const blue = parseInt(hex.slice(5, 7), 16);

    // Calculate brightness to choose a text colour that is easier to read.
    const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;

    return luminance > 0.55 ? '#17181d' : '#ffffff';
}

// Generate readable activity descriptions for subtasks and checklist items.
function getActivityDescription(
    log: Audit,
    selectedTaskId: string,
    tasks: Task[],
    checklistItems: ChecklistItem[],
    historyLogs: Audit[],
): string {
    // Find the task associated with this activity log.
    const task = tasks.find((item) => item.id === log.entity_id);

    // Find its parent task when the activity belongs to a subtask.
    const parentTask = tasks.find((item) => item.id === task?.parent_task_id);

    // Find the parent's latest title change at or before this activity.
    const parentTitleLog = historyLogs
        .filter(
            (entry) =>
                entry.entity_id === parentTask?.id &&
                entry.changes?.title &&
                new Date(entry.changed_at).getTime() <= new Date(log.changed_at).getTime(),
        )
        // Sort the matching title changes from newest to oldest.
        .sort((a, b) => new Date(b.changed_at).getTime() - new Date(a.changed_at).getTime())[0];

    // Use the parent's title as it was at the time of the activity.
    const parentTaskTitle = String(
        parentTitleLog?.changes?.title?.new ??
            parentTitleLog?.changes?.title?.old ??
            parentTask?.title ??
            'Untitled task',
    );

    // Use the old title for deleted tasks and the current or new title for other actions.
    const taskTitle = String(
        log.action === 'deleted'
            ? (log.changes?.title?.old ?? task?.title ?? 'Untitled task')
            : (log.changes?.title?.new ?? task?.title ?? 'Untitled task'),
    );

    // Check whether the activity belongs to a direct subtask or a nested checklist item.
    const isSubtask = task?.parent_task_id === selectedTaskId;
    const isNestedItem = parentTask?.parent_task_id === selectedTaskId;

    // Identify checklist item activity recorded in the task's audit history.
    const checklistChange = Object.entries(log.changes ?? {}).find(([field]) =>
        /^checklist_item_(created|deleted|text|completed):/.test(field),
    );

    if (checklistChange) {
        // Separate the checklist field name from the recorded change information.
        const [field, change] = checklistChange;
        const [, action, itemId] =
            field.match(/^checklist_item_(created|deleted|text|completed):(.+)$/) ?? [];

        // Find the checklist item using the ID included in the audit field name.
        const checklistItem = checklistItems.find((item) => item.id === itemId);

        // Use the current checklist text or the old/new text saved in the audit log.
        const itemTitle =
            checklistItem?.text ??
            String(
                action === 'deleted'
                    ? change.old
                    : action === 'created' || action === 'text'
                      ? change.new
                      : 'Checklist',
            );

        // Set a default description before checking the specific checklist action.
        let description = 'Updated checklist';

        if (action === 'created') {
            description = 'Added checklist';
        } else if (action === 'deleted') {
            description = 'Deleted checklist';
        } else if (action === 'completed') {
            // Use the old and new completion values to distinguish checking from unchecking.
            if (change.new === true) {
                description = 'Completed checklist';
            } else if (change.old === true && change.new === false) {
                description = 'Unchecked checklist';
            }
        }

        // Include the task and checklist item names in the activity description.
        return `${description} (at ${taskTitle}): ${itemTitle}`;
    }

    // Describe activities involving nested checklist items using their parent task's title.
    if (isNestedItem) {
        if (log.action === 'created')
            return `Added checklist (at ${parentTaskTitle}): ${taskTitle}`;
        if (log.action === 'deleted')
            return `Deleted checklist (at ${parentTaskTitle}): ${taskTitle}`;
        if (log.changes?.status?.new === 'Done')
            return `Completed checklist (at ${parentTaskTitle}): ${taskTitle}`;
        if (log.changes?.status?.old === 'Done' && log.changes?.status?.new !== 'Done')
            return `Unchecked checklist (at ${parentTaskTitle}): ${taskTitle}`;
        if (log.action === 'updated')
            return `Updated checklist (at ${parentTaskTitle}): ${taskTitle}`;
    }

    // Describe activities involving direct subtasks separately from their parent task.
    if (isSubtask) {
        if (log.action === 'created') return `Added subtask: ${taskTitle}`;
        if (log.action === 'deleted') return `Deleted subtask: ${taskTitle}`;
        if (log.changes?.status?.new === 'Done') return `Completed subtask: ${taskTitle}`;
        if (log.changes?.status?.old === 'Done' && log.changes?.status?.new !== 'Done')
            return `Unchecked subtask: ${taskTitle}`;
        if (log.action === 'updated') return `Updated subtask: ${taskTitle}`;
    }

    // Display tag assignments as a task update, not a separate tag activity.
    if (log.changes?.tags_added || log.changes?.tags_removed) {
        return 'Updated Task';
    }

    // Use a general description when the activity is not a subtask or checklist change.
    return `${capitalize(log.action)} Task`;
}

export default function AuditHistoryPanel({
    entity,
    entityId,
    refreshKey = 0,
}: AuditHistoryPanelProps) {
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
    const { users, avatarColors, avatarUrls } = usePeopleState();

    // Retrieve project and section information for displaying readable names in the history.
    const { projects, archivedProjects, sections } = useProjectState();

    // Load activity history only when the panel is expanded.
    useEffect(() => {
        // Do not request activity data while the panel is collapsed.
        if (!isExpanded) return;

        // Track whether this effect is still active before updating component state.
        let isActive = true;

        async function loadHistory() {
            try {
                // Show the loading message and clear any previous error.
                setIsLoading(true);
                setError(null);

                // Retrieve the activity records for the selected entity.
                const auditData = await getAuditLogs(entity, entityId);

                if (entity === 'task') {
                    // Collect unique task IDs from the selected task and its activity records.
                    // These records may include tasks that have since been soft-deleted.
                    const taskIds = [
                        ...new Set([entityId, ...auditData.map((log) => log.entity_id)]),
                    ];

                    // Retrieve the task records needed to describe the activity.
                    const initialTasks = await getTasksByIds(taskIds);

                    // Include parent tasks so nested checklist activities can display their names.
                    const parentTaskIds = initialTasks
                        .map((task) => task.parent_task_id)
                        .filter((id): id is string => Boolean(id));

                    // Retrieve the original task records together with their parent tasks.
                    const taskData = await getTasksByIds([
                        ...new Set([...taskIds, ...parentTaskIds]),
                    ]);

                    // Retrieve checklist items belonging to the selected task and its subtasks.
                    const checklistData = await getChecklistItemsByTaskIds(taskIds);

                    // Update the panel only if it is still active.
                    // This prevents an older request from updating state after the panel is closed.
                    if (isActive) {
                        setLogs(auditData);
                        setTasks(taskData);
                        setChecklistItems(checklistData);
                    }
                } else if (isActive) {
                    // For projects and other supported entities, only the audit records are needed.
                    setLogs(auditData);
                }
            } catch (error) {
                // Display the error only if this effect is still active.
                if (isActive) {
                    setError(
                        error instanceof Error ? error.message : 'Unable to load activity history.',
                    );
                }
            } finally {
                // Stop the loading indicator after the requests finish.
                if (isActive) {
                    setIsLoading(false);
                }
            }
        }

        // Start retrieving the activity history.
        loadHistory();

        // Mark the effect as inactive when the panel closes or its dependencies change.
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
                // Expand or collapse the activity history when the button is clicked.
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

                {/* Change the chevron styling to show whether the panel is expanded. */}
                <span className={`audit-panel-chevron ${isExpanded ? 'expanded' : ''}`}>▼</span>
            </button>

            {isExpanded && (
                <div className="audit-panel-content">
                    <div className="audit-panel-heading">
                        <h3>Activity History</h3>
                        <p>Track changes made to this {entity}.</p>
                    </div>

                    {/* Show the appropriate message depending on the current loading state. */}
                    {isLoading ? (
                        <p className="audit-panel-message">Loading activity history...</p>
                    ) : error ? (
                        // Display loading errors so the user knows why the history is unavailable.
                        <p className="audit-panel-error" role="alert">
                            {error}
                        </p>
                    ) : logs.length === 0 ? (
                        // Show an empty state when no activity records have been found.
                        <p className="audit-panel-empty">No activity recorded yet.</p>
                    ) : (
                        <div className="audit-panel-list">
                            {logs.map((log) => {
                                // Find the user who performed this activity.
                                const user = users.find((item) => item.id === log.user_id);
                                const name = user?.name ?? 'Unknown user';

                                // Retrieve the actor's profile picture and fallback avatar color.
                                const avatarUrl = log.user_id ? avatarUrls[log.user_id] : undefined;
                                const backgroundColor =
                                    (log.user_id ? avatarColors[log.user_id] : undefined) ??
                                    '#808080';

                                // Identify actions that do not need the normal field-change display.
                                const isSpecialAction = [
                                    'deleted',
                                    'archived',
                                    'restored',
                                ].includes(log.action);

                                // Hide internal metadata fields from the activity history.
                                const visibleChanges = Object.entries(log.changes ?? {}).filter(
                                    ([field]) =>
                                        field !== 'entity_name' &&
                                        field !== 'task_context' &&
                                        field !== 'tags_added' &&
                                        field !== 'tags_removed',
                                );

                                // Retrieve tag names separately so they can be displayed as readable changes.
                                const addedTagNames = getAddedTagNames(
                                    log.changes?.tags_added?.new,
                                );
                                const removedTagNames = getRemovedTagNames(
                                    log.changes?.tags_removed?.old,
                                );

                                return (
                                    <article key={log.id} className="audit-panel-entry">
                                        <div className="audit-panel-entry-header">
                                            {/* Display the user's profile picture, or initials when no picture is available. */}
                                            <div
                                                className="audit-history-avatar"
                                                style={{
                                                    backgroundColor: avatarUrl
                                                        ? 'transparent'
                                                        : backgroundColor,
                                                    color: getAvatarTextColor(backgroundColor),
                                                }}
                                            >
                                                {avatarUrl ? (
                                                    <img
                                                        src={avatarUrl}
                                                        alt={`${name}'s profile`}
                                                    />
                                                ) : (
                                                    getInitials(name)
                                                )}
                                            </div>

                                            <div className="audit-panel-entry-info">
                                                <p className="audit-panel-description">
                                                    <strong>{name}</strong>{' '}
                                                    {entity === 'task' ? (
                                                        getActivityDescription(
                                                            log,
                                                            entityId,
                                                            tasks,
                                                            checklistItems,
                                                            logs,
                                                        )
                                                    ) : (
                                                        <>
                                                            {/* Generate a readable description for project and other entity activities. */}
                                                            {capitalize(log.action)}{' '}
                                                            {capitalize(log.entity)}
                                                            {(isSpecialAction ||
                                                                log.action === 'created') &&
                                                                log.changes?.title && (
                                                                    <>
                                                                        {/* Include the entity title for creation, deletion, archive and restore activities. */}
                                                                        :{' '}
                                                                        {formatAuditValue(
                                                                            'title',
                                                                            log.action === 'deleted'
                                                                                ? log.changes.title
                                                                                      .old
                                                                                : log.changes.title
                                                                                      .new,
                                                                            users,
                                                                            [
                                                                                ...projects,
                                                                                ...archivedProjects,
                                                                            ],
                                                                            sections,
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
                                            addedTagNames.length > 0 ||
                                            removedTagNames.length > 0) &&
                                            !isSpecialAction &&
                                            log.action !== 'created' &&
                                            !visibleChanges.some(([field]) =>
                                                field.startsWith('checklist_item_'),
                                            ) && (
                                                <div className="audit-panel-changes">
                                                    {/* Show the previous and updated values for each changed field. */}
                                                    {visibleChanges.map(([field, change]) => (
                                                        <div
                                                            key={field}
                                                            className="audit-panel-change"
                                                        >
                                                            <span className="audit-panel-field">
                                                                {getFieldLabel(field, log.entity)}
                                                            </span>

                                                            <div className="audit-panel-values">
                                                                <span className="audit-panel-old-value">
                                                                    {formatAuditValue(
                                                                        field,
                                                                        change.old,
                                                                        users,
                                                                        [
                                                                            ...projects,
                                                                            ...archivedProjects,
                                                                        ],
                                                                        sections,
                                                                    )}
                                                                </span>

                                                                <span
                                                                    className="audit-panel-arrow"
                                                                    aria-label="changed to"
                                                                >
                                                                    →
                                                                </span>

                                                                <span className="audit-panel-new-value">
                                                                    {formatAuditValue(
                                                                        field,
                                                                        change.new,
                                                                        users,
                                                                        [
                                                                            ...projects,
                                                                            ...archivedProjects,
                                                                        ],
                                                                        sections,
                                                                    )}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    ))}

                                                    {/* Display removed tag names separately from other field changes. */}
                                                    {removedTagNames.length > 0 && (
                                                        <div className="audit-panel-change">
                                                            <span className="audit-panel-field">
                                                                {removedTagNames.length === 1
                                                                    ? 'Removed tag'
                                                                    : 'Removed tags'}
                                                            </span>

                                                            <div className="audit-panel-values">
                                                                <span className="audit-panel-new-value">
                                                                    {removedTagNames.join(', ')}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    )}

                                                    {/* Display newly added tag names separately from other field changes. */}
                                                    {addedTagNames.length > 0 && (
                                                        <div className="audit-panel-change">
                                                            <span className="audit-panel-field">
                                                                {addedTagNames.length === 1
                                                                    ? 'Added tag'
                                                                    : 'Added tags'}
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
                                );
                            })}
                        </div>
                    )}
                </div>
            )}
        </section>
    );
}
