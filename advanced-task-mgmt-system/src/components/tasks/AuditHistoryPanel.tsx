import { formatDateOnly } from '../../utils/dateUtils';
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
    // The type of record whose activity history should be displayed.
    entity: Audit['entity'];

    // The ID identifies the specific task, project or other record.
    entityId: string;

    // Changes when the parent requests the panel to reload its activity history.
    refreshKey?: number;
}

// Capitalise the first letter of an action for readable activity descriptions.
function capitalize(value: string) {
    return value.charAt(0).toUpperCase() + value.slice(1);
}

// Extract newly added tag names from the audit change data.
function getAddedTagNames(value: unknown): string[] {
    // Audit data may contain different value types, so validate it before using array methods.
    if (!Array.isArray(value)) return [];

    // A type predicate confirms that each returned value is a string.
    return value.filter((name): name is string => typeof name === 'string');
}

// Extract removed tag names from the audit change data.
function getRemovedTagNames(value: unknown): string[] {
    // Return an empty list when the stored value is not an array.
    if (!Array.isArray(value)) return [];

    // Keep only valid tag names so the UI does not display unexpected value types.
    return value.filter((name): name is string => typeof name === 'string');
}

// Retrieve the prerequisite task's title from a dependency audit change.
function getDependencyTaskTitle(value: unknown): string {
    // Check the object's structure before accessing its title property.
    if (
        typeof value === 'object' &&
        value !== null &&
        'title' in value &&
        typeof value.title === 'string'
    ) {
        return value.title;
    }

    // Provide a fallback when the dependency title is missing from the audit record.
    return 'Unavailable task';
}

// Convert database field names into labels that are easier to understand.
function getFieldLabel(field: string, entity: Audit['entity']) {
    const fieldLabels: Record<string, string> = {
        // Use a more specific label for task titles.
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

    // Use a custom label when available; otherwise, convert snake_case into readable text.
    return (
        fieldLabels[field] ??
        field.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
    );
}

// Format date values as DD/MM/YYYY using the shared date utility.
function formatAuditDate(value: unknown): string {
    // Display None when the field has no date value.
    if (value === null || value === undefined || value === '') {
        return 'None';
    }

    // Audit values may already be JavaScript Date objects.
    if (value instanceof Date) {
        // Invalid Date objects cannot be formatted reliably.
        if (Number.isNaN(value.getTime())) return 'Invalid date';

        // Convert the Date to ISO format before using the shared date formatter.
        return formatDateOnly(value.toISOString());
    }

    // Keep non-string values as text instead of treating them as dates.
    if (typeof value !== 'string') {
        return String(value);
    }

    // Use the project's common date formatting to keep date displays consistent.
    return formatDateOnly(value);
}

// Format recurrence values into readable labels.
function formatRecurrence(value: unknown): string {
    // Treat an unset or disabled recurrence as having no repeat schedule.
    if (value === null || value === undefined || value === '' || value === 'none') {
        return 'No Repeat';
    }

    // Standardise the capitalisation of recurrence names.
    if (typeof value === 'string') {
        return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
    }

    // Convert unexpected structured values into text rather than displaying an object directly.
    return JSON.stringify(value);
}

// Convert raw audit values into readable text before rendering them in React.
function formatAuditValue(
    field: string,
    value: unknown,
    users: { id: string; name: string }[],
    projects: { id: string; name: string }[],
    sections: { id: string; name: string }[] = [],
): string {
    // Replace the stored user ID with the person's name.
    if (field === 'assignee_id') {
        if (!value) return 'Unassigned';

        // Match the audit value against the user records available in shared state.
        const user = users.find((item) => item.id === String(value));

        return user?.name ?? 'Unknown user';
    }

    // Replace the project ID with its display name.
    if (field === 'project_id') {
        if (!value) return 'None';

        const project = projects.find((item) => item.id === String(value));

        return project?.name ?? 'Unknown project';
    }

    // Replace the section ID with its display name.
    if (field === 'section_id') {
        if (!value) return 'None';

        const section = sections.find((item) => item.id === String(value));

        return section?.name ?? 'Unknown section';
    }

    // Recurrence values need their own formatting rules.
    if (field === 'recurrence') {
        return formatRecurrence(value);
    }

    // Use the common date formatter for date-related fields.
    if (field === 'due_date' || field === 'start_date' || field === 'end_date') {
        return formatAuditDate(value);
    }

    // Represent missing values consistently throughout the activity history.
    if (value === null || value === undefined || value === '') {
        return 'None';
    }

    // Convert valid Date objects into readable date and time text.
    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? 'Invalid date' : value.toLocaleString();
    }

    // JSON.stringify converts object values into text that can be displayed by React.
    if (typeof value === 'object') {
        return JSON.stringify(value);
    }

    // Convert primitive values such as strings, numbers and booleans into display text.
    return String(value);
}

// Format an activity timestamp in Malaysia's timezone.
function formatTimestamp(value: string | Date): string {
    // Convert the stored timestamp into a Date object for formatting.
    const date = new Date(value);

    // Avoid displaying an incorrect date when the timestamp is invalid.
    if (Number.isNaN(date.getTime())) {
        return 'Unknown date';
    }

    // Explicitly use Asia/Kuala_Lumpur so the displayed activity time is Malaysia time.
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

// Generate up to two initials for the user's fallback avatar.
function getInitials(name: string) {
    return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join('');
}

// Choose a readable text colour based on the avatar's background colour.
function getAvatarTextColor(backgroundColor: string) {
    // Remove the hexadecimal prefix before validating the colour.
    const hex = backgroundColor.replace('#', '');

    // Use white as a fallback when the background is not a valid six-digit hex colour.
    if (!/^[0-9a-fA-F]{6}$/.test(hex)) {
        return '#FFFFFF';
    }

    // Convert each hexadecimal colour channel into a number between 0 and 255.
    const red = parseInt(hex.slice(1, 3), 16);
    const green = parseInt(hex.slice(3, 5), 16);
    const blue = parseInt(hex.slice(5, 7), 16);

    // Estimate brightness using the relative contribution of each RGB channel.
    const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;

    // Use dark text on brighter backgrounds and white text on darker backgrounds.
    return luminance > 0.55 ? '#17181d' : '#ffffff';
}

// Build a readable description for task, subtask and checklist activity.
function getActivityDescription(
    log: Audit,
    selectedTaskId: string,
    tasks: Task[],
    checklistItems: ChecklistItem[],
    historyLogs: Audit[],
): string {
    // Find the task record associated with this audit entry.
    const task = tasks.find((item) => item.id === log.entity_id);

    // A task with a parent_task_id is a subtask or nested checklist item.
    const parentTask = tasks.find((item) => item.id === task?.parent_task_id);

    // Find the most recent parent-title change that happened before this activity.
    // This helps preserve the correct task name when its title has changed over time.
    const parentTitleLog = historyLogs
        .filter(
            (entry) =>
                entry.entity_id === parentTask?.id &&
                entry.changes?.title &&
                new Date(entry.changed_at).getTime() <= new Date(log.changed_at).getTime(),
        )
        // Sort title changes from newest to oldest so the first entry is the relevant one.
        .sort((a, b) => new Date(b.changed_at).getTime() - new Date(a.changed_at).getTime())[0];

    // Prefer the historical title; fall back to the current title when no history is available.
    const parentTaskTitle = String(
        parentTitleLog?.changes?.title?.new ??
            parentTitleLog?.changes?.title?.old ??
            parentTask?.title ??
            'Untitled task',
    );

    // Deleted records may no longer have a current title, so use the old audit value.
    const taskTitle = String(
        log.action === 'deleted'
            ? (log.changes?.title?.old ?? task?.title ?? 'Untitled task')
            : (log.changes?.title?.new ?? task?.title ?? 'Untitled task'),
    );

    // Determine the task's position in the hierarchy relative to the selected task.
    const isSubtask = task?.parent_task_id === selectedTaskId;
    const isNestedItem = parentTask?.parent_task_id === selectedTaskId;

    // Checklist item changes are stored using a field name that includes the item ID.
    const checklistChange = Object.entries(log.changes ?? {}).find(([field]) =>
        /^checklist_item_(created|deleted|text|completed):/.test(field),
    );

    if (checklistChange) {
        // Separate the audit field name from the old and new values recorded for the change.
        const [field, change] = checklistChange;
        const [, action, itemId] =
            field.match(/^checklist_item_(created|deleted|text|completed):(.+)$/) ?? [];

        // Use the checklist record when available to obtain its current text.
        const checklistItem = checklistItems.find((item) => item.id === itemId);

        // For deleted items, the old text is needed because the record may no longer exist.
        const itemTitle =
            checklistItem?.text ??
            String(
                action === 'deleted'
                    ? change.old
                    : action === 'created' || action === 'text'
                      ? change.new
                      : 'Checklist',
            );

        // Start with a general description, then replace it for recognised actions.
        let description = 'Updated checklist';

        if (action === 'created') {
            description = 'Added checklist';
        } else if (action === 'deleted') {
            description = 'Deleted checklist';
        } else if (action === 'completed') {
            // Compare the previous and current values to identify checking or unchecking.
            if (change.new === true) {
                description = 'Completed checklist';
            } else if (change.old === true && change.new === false) {
                description = 'Unchecked checklist';
            }
        }

        // Include the task and checklist item names to show where the change occurred.
        return `${description} (at ${taskTitle}): ${itemTitle}`;
    }

    // Describe checklist records that are represented as nested tasks.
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

    // Give direct subtasks their own activity descriptions instead of treating them as parent tasks.
    if (isSubtask) {
        if (log.action === 'created') return `Added subtask: ${taskTitle}`;
        if (log.action === 'deleted') return `Deleted subtask: ${taskTitle}`;
        if (log.changes?.status?.new === 'Done') return `Completed subtask: ${taskTitle}`;
        if (log.changes?.status?.old === 'Done' && log.changes?.status?.new !== 'Done')
            return `Unchecked subtask: ${taskTitle}`;
        if (log.action === 'updated') return `Updated subtask: ${taskTitle}`;
    }

    // Tag changes are part of the task update, so keep them under one activity description.
    if (log.changes?.tags_added || log.changes?.tags_removed) {
        return 'Updated Task';
    }

    // Use a general task description for other activity types.
    return `${capitalize(log.action)} Task`;
}

export default function AuditHistoryPanel({
    entity,
    entityId,
    refreshKey = 0,
}: AuditHistoryPanelProps) {
    // React state stores the data and UI status needed by this panel.
    const [logs, setLogs] = useState<Audit[]>([]);

    // Task records provide titles and parent relationships for activity descriptions.
    const [tasks, setTasks] = useState<Task[]>([]);

    // Checklist records provide readable item names for checklist-related activities.
    const [checklistItems, setChecklistItems] = useState<ChecklistItem[]>([]);

    // Controls whether the activity history section is visible.
    const [isExpanded, setIsExpanded] = useState(false);

    // Tracks the loading state so the UI can show progress while requests are running.
    const [isLoading, setIsLoading] = useState(false);

    // Stores a readable error message if the history cannot be retrieved.
    const [error, setError] = useState<string | null>(null);

    // Read user details and avatar information from the shared application state.
    const { users, avatarColors, avatarUrls } = usePeopleState();

    // Read project and section records so audit IDs can be displayed as names.
    const { projects, archivedProjects, sections } = useProjectState();

    // Load the history when the panel is expanded or when its target needs refreshing.
    useEffect(() => {
        // Avoid unnecessary database requests while the panel is hidden.
        if (!isExpanded) return;

        // This flag prevents an outdated asynchronous request from updating the component.
        let isActive = true;

        async function loadHistory() {
            try {
                // Start the loading state and remove any previous error message.
                setIsLoading(true);
                setError(null);

                // Retrieve the audit records for the selected entity.
                const auditData = await getAuditLogs(entity, entityId);

                if (entity === 'task') {
                    // Collect unique task IDs from the selected task and its audit records.
                    // Set removes duplicates before the IDs are sent to the API.
                    const taskIds = [
                        ...new Set([entityId, ...auditData.map((log) => log.entity_id)]),
                    ];

                    // Retrieve task records referenced by the activity history.
                    const initialTasks = await getTasksByIds(taskIds);

                    // Collect parent IDs so nested activity descriptions can include their parent names.
                    const parentTaskIds = initialTasks
                        .map((task) => task.parent_task_id)
                        .filter((id): id is string => Boolean(id));

                    // Fetch the task records and their parents without requesting duplicate IDs.
                    const taskData = await getTasksByIds([
                        ...new Set([...taskIds, ...parentTaskIds]),
                    ]);

                    // Load checklist records related to the selected task and its subtasks.
                    const checklistData = await getChecklistItemsByTaskIds(taskIds);

                    // Update state only if this request still belongs to the active effect.
                    if (isActive) {
                        setLogs(auditData);
                        setTasks(taskData);
                        setChecklistItems(checklistData);
                    }
                } else if (isActive) {
                    // Other entity types only need their audit records for this panel.
                    setLogs(auditData);
                }
            } catch (error) {
                // Ignore errors from requests that are no longer active.
                if (isActive) {
                    setError(
                        error instanceof Error ? error.message : 'Unable to load activity history.',
                    );
                }
            } finally {
                // Clear the loading state after the request sequence finishes.
                if (isActive) {
                    setIsLoading(false);
                }
            }
        }

        // Run the asynchronous data-loading function.
        loadHistory();

        // Cleanup runs when the panel closes or the effect is restarted.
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
                // Update the expanded state when the user opens or closes the panel.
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

                {/* The CSS class changes when expanded so the chevron can indicate the panel state. */}
                <span className={`audit-panel-chevron ${isExpanded ? 'expanded' : ''}`}>▼</span>
            </button>

            {isExpanded && (
                <div className="audit-panel-content">
                    <div className="audit-panel-heading">
                        <h3>Activity History</h3>
                        <p>Track changes made to this {entity}.</p>
                    </div>

                    {/* Render one of the loading, error, empty or populated states. */}
                    {isLoading ? (
                        <p className="audit-panel-message">Loading activity history...</p>
                    ) : error ? (
                        // role="alert" helps assistive technology announce the error.
                        <p className="audit-panel-error" role="alert">
                            {error}
                        </p>
                    ) : logs.length === 0 ? (
                        // An empty state explains that the request succeeded but found no records.
                        <p className="audit-panel-empty">No activity recorded yet.</p>
                    ) : (
                        <div className="audit-panel-list">
                            {logs.map((log) => {
                                // Match the audit user ID with the user profile for this activity.
                                const user = users.find((item) => item.id === log.user_id);
                                const name = user?.name ?? 'Unknown user';

                                // Use the user's uploaded avatar when available, otherwise use a coloured initials avatar.
                                const avatarUrl = log.user_id ? avatarUrls[log.user_id] : undefined;
                                const backgroundColor =
                                    (log.user_id ? avatarColors[log.user_id] : undefined) ??
                                    '#808080';

                                // These actions are described separately and do not need normal field comparisons.
                                const isSpecialAction = [
                                    'deleted',
                                    'archived',
                                    'restored',
                                ].includes(log.action);

                                // Remove internal audit metadata because it is not a user-facing field change.
                                const visibleChanges = Object.entries(log.changes ?? {}).filter(
                                    ([field]) =>
                                        field !== 'entity_name' &&
                                        field !== 'task_context' &&
                                        field !== 'tags_added' &&
                                        field !== 'tags_removed' &&
                                        field !== 'dependency_added' &&
                                        field !== 'dependency_removed',
                                );

                                // Tag and dependency changes are displayed separately using their own labels.
                                const addedTagNames = getAddedTagNames(
                                    log.changes?.tags_added?.new,
                                );
                                const removedTagNames = getRemovedTagNames(
                                    log.changes?.tags_removed?.old,
                                );

                                // Read the related task title from the dependency change metadata.
                                const dependencyTitle = log.changes?.dependency_added
                                    ? getDependencyTaskTitle(log.changes.dependency_added.new)
                                    : log.changes?.dependency_removed
                                        ? getDependencyTaskTitle(log.changes.dependency_removed.old)
                                        : null;

                                return (
                                    <article key={log.id} className="audit-panel-entry">
                                        <div className="audit-panel-entry-header">
                                            {/* Show the profile image when available, with initials as a fallback. */}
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
                                                        // Task activities use custom descriptions for subtasks and checklist items.
                                                        getActivityDescription(
                                                            log,
                                                            entityId,
                                                            tasks,
                                                            checklistItems,
                                                            logs,
                                                        )
                                                    ) : (
                                                        <>
                                                            {/* Other entity types use a general action and entity description. */}
                                                            {capitalize(log.action)}{' '}
                                                            {capitalize(log.entity)}
                                                            {(isSpecialAction ||
                                                                log.action === 'created') &&
                                                                log.changes?.title && (
                                                                    <>
                                                                        {/* Include the record's title for important lifecycle actions. */}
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
                                        {/* Show field changes and related metadata when the action supports them. */}
                                        {(visibleChanges.length > 0 ||
                                            addedTagNames.length > 0 ||
                                            removedTagNames.length > 0 ||
                                            dependencyTitle !== null) &&
                                            !isSpecialAction &&
                                            log.action !== 'created' &&
                                            !visibleChanges.some(([field]) =>
                                                field.startsWith('checklist_item_'),
                                            ) && (
                                                <div className="audit-panel-changes">
                                                    {/* Each field shows its previous value and the value it changed to. */}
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

                                                    {/* Show removed tags as a separate activity detail. */}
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

                                                    {/* Show added tags separately so they are easy to identify. */}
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

                                                    {/* Display the dependency change without exposing its internal audit structure. */}
                                                    {dependencyTitle !== null && (
                                                        <div className="audit-panel-change">
                                                            <span className="audit-panel-field">
                                                                {log.changes?.dependency_added
                                                                    ? 'Added Dependency'
                                                                    : 'Removed Dependency'}
                                                            </span>

                                                            <div className="audit-panel-values">
                                                                <span className="audit-panel-new-value">
                                                                    {dependencyTitle}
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