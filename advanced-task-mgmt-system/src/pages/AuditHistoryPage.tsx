import { useEffect, useMemo, useRef, useState } from 'react';
import { getAllAuditLogs } from '../api/auditApi';
import type { Audit } from '../types/audit';
import type { UserListItem } from '../types/user';
import type { Project } from '../types/project';
import { usePeopleState, useProjectState } from '../state/StateContext';
import { getTasksByIds } from '../api/taskApi';
import type { Task } from '../types/task';
import { getTeamsByIds } from '../api/teamApi';
import type { Team } from '../types/team';
import type { Section } from '../types/section';
import '../styles/AuditHistory.css';

// Get the first letter of up to two words in a name to create initials.
function getInitials(name: string) {
    return (
        name
            // Split the name into individual words using spaces.
            .split(' ')

            // Remove empty strings caused by extra spaces between words.
            .filter(Boolean)

            // Keep only the first two words.
            .slice(0, 2)

            // Get the first character of each word and convert it to uppercase.
            .map((part) => part[0].toUpperCase())

            // Combine the initials into one string.
            .join('')
    );
}

// Format a date and time using Malaysia's timezone (UTC+8).
function formatDate(value: string) {
    // Convert the input string into a JavaScript Date object.
    // Date stores a point in time, which can then be displayed in a chosen timezone.
    const date = new Date(value);

    // Check whether the input string represents a valid date.
    // getTime() returns NaN when the date is invalid.
    if (Number.isNaN(date.getTime())) {
        return 'Invalid date';
    }

    // Convert the date into a readable string using Malaysia's timezone.
    // Specifying timeZone ensures the displayed time does not depend on the browser's timezone.
    return date.toLocaleString('en-GB', {
        timeZone: 'Asia/Kuala_Lumpur',

        // Display the day using two digits (e.g. 05).
        day: '2-digit',

        // Display the month using its short name (e.g. Nov).
        month: 'short',

        // Display the year using four digits (e.g. 2026).
        year: 'numeric',

        // Display the hour and minute.
        hour: '2-digit',
        minute: '2-digit',

        // Use the 24-hour clock instead of AM/PM.
        hour12: false,
    });
}

// Format database date values into D/M/YYYY format.
function formatAuditDate(value: unknown) {
    // Return None if the date value is missing.
    if (value === null || value === undefined) {
        return 'None';
    }

    // Convert non-string values into strings before displaying them.
    if (typeof value !== 'string') {
        return String(value);
    }

    // Extract the year, month and day from the beginning of the date string.
    // This ignores the time and timezone information because only the calendar date is needed.
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);

    // Return the original value if it does not match the expected date format.
    if (!match) {
        return value;
    }

    // Get the year, month and day from the matched date.
    const [, year, month, day] = match;

    // Convert the month and day into numbers to remove leading zeros.
    // Return the date in D/M/YYYY format.
    return `${Number(day)}/${Number(month)}/${year}`;
}

// Store the previous titles of renamed tasks.
// This allows older audit entries to show the task name that was valid at that time.
type TitleHistory = Map<string, { time: number; oldTitle: string }[]>;

// Build a history of task title changes using the audit records.
function buildTitleHistory(logs: Audit[]): TitleHistory {
    // A Map stores each task ID as a key and its rename history as the value.
    const history: TitleHistory = new Map();

    logs.forEach((log) => {
        // Only task update records can contain task title changes.
        if (log.entity !== 'task' || log.action !== 'updated') return;

        const titleChange = log.changes?.title;

        // Skip records that do not contain an original title.
        if (!titleChange || titleChange.old === null || titleChange.old === undefined) return;

        // Retrieve the existing rename history or start with an empty array.
        const renames = history.get(log.entity_id) ?? [];

        // Store the time of the rename and the title before that change.
        renames.push({
            time: new Date(log.changed_at).getTime(),
            oldTitle: String(titleChange.old),
        });

        // Save the updated rename history under the task ID.
        history.set(log.entity_id, renames);
    });

    // Sort each task's rename history from oldest to newest.
    // This makes it possible to find the first rename that happened after an audit entry.
    history.forEach((renames) => renames.sort((a, b) => a.time - b.time));

    return history;
}

// Convert an audit record into a readable description.
function describeLog(
    log: Audit,
    users: UserListItem[],
    projects: Project[],
    archivedProjects: Project[],
    tasks: Task[],
    teams: Team[],
    titleHistory: TitleHistory,
    sections: Section[],
) {
    // Convert project and section IDs into readable names.
    // Audit records store database IDs, but displaying names is easier for users to understand.
    const getFieldDisplayValue = (field: string, value: unknown): string => {
        if (value === null || value === undefined || value === '') {
            return 'None';
        }

        const id = String(value);

        if (field === 'project_id') {
            // Search both active and archived projects because an audit record may refer to either.
            const project = [...projects, ...archivedProjects].find((item) => item.id === id);
            return project?.name ?? 'Unknown project';
        }

        if (field === 'section_id') {
            const section = sections.find((item) => item.id === id);
            return section?.name ?? 'Unknown section';
        }

        return String(value);
    };

    // Capitalise the first letter of the entity name.
    // For example, task becomes Task and project becomes Project.
    const entity = log.entity.charAt(0).toUpperCase() + log.entity.slice(1);

    // Convert the audit timestamp into milliseconds for date comparisons.
    const logTime = new Date(log.changed_at).getTime();

    // Find the task title that was valid when this audit record was created.
    function getTitleAtLogTime(task: Task): string {
        // Find the first rename that happened after this audit entry.
        // Its old title is the title that the task had at the time of this entry.
        const laterRename = titleHistory.get(task.id)?.find((rename) => rename.time > logTime);

        // If there was no later rename, the current task title is still suitable.
        return laterRename?.oldTitle ?? task.title;
    }

    // Retrieve the parent hierarchy using audit metadata first.
    // This helps identify subtasks and checklist items in the activity description.
    function getTaskContext(task: Task | undefined, auditLog: Audit): string {
        // Read the hierarchy saved in the audit record.
        // This also works when the viewer cannot retrieve the related task through task RLS.
        const context = auditLog.changes?.task_context?.new as
            | {
                  task_title?: unknown;
                  parent_task_title?: unknown;
                  main_task_title?: unknown;
              }
            | undefined;

        // Only use hierarchy titles when they are stored as strings.
        const parentTitle =
            typeof context?.parent_task_title === 'string' ? context.parent_task_title : null;
        const mainTitle =
            typeof context?.main_task_title === 'string' ? context.main_task_title : null;

        // Display the hierarchy using the information stored in the audit record.
        if (parentTitle) {
            // A checklist item belongs to a subtask inside a main task.
            if (mainTitle && mainTitle !== parentTitle) {
                return ` (checklist in subtask "${parentTitle}" in task "${mainTitle}")`;
            }

            // A subtask belongs directly to a main task.
            return ` (subtask in task "${parentTitle}")`;
        }

        // Fall back to existing task records for older audit entries without hierarchy metadata.
        if (!task?.parent_task_id) return '';

        const parentTask = tasks.find((item) => item.id === task.parent_task_id);

        // No hierarchy description can be created if the parent task is unavailable.
        if (!parentTask) return '';

        // A parent task with its own parent is a subtask.
        // The current task is therefore a checklist item inside that subtask.
        if (parentTask.parent_task_id) {
            const mainTask = tasks.find((item) => item.id === parentTask.parent_task_id);
            const mainTitle = mainTask ? getTitleAtLogTime(mainTask) : 'Unknown task';

            return ` (checklist in subtask "${getTitleAtLogTime(parentTask)}" in task "${mainTitle}")`;
        }

        // Otherwise, the current task is a subtask directly under the main task.
        return ` (subtask in task "${getTitleAtLogTime(parentTask)}")`;
    }

    // Display import and export records with their filenames.
    if ((log.entity === 'import' || log.entity === 'export') && log.action === 'created') {
        // Get the imported or exported filename.
        // Use Unknown file if the filename is missing.
        const fileName = log.changes?.fileName?.new ?? 'Unknown file';

        // Return the entity name and filename as a readable description.
        return `${entity} was created:\n${String(fileName)}`;
    }

    // Display task creation with its title and parent hierarchy.
    if (log.entity === 'task' && log.action === 'created') {
        const createdTask = tasks.find((task) => task.id === log.entity_id);

        // Prefer the title saved in the audit record, then fall back to the retrieved task.
        const title = String(log.changes?.title?.new ?? createdTask?.title ?? 'Untitled task');

        return `Task created: ${title}${getTaskContext(createdTask, log)}`;
    }

    // Display the original and duplicated task titles with their hierarchy.
    if (log.entity === 'task' && log.action === 'duplicated') {
        const duplicatedTask = tasks.find((task) => task.id === log.entity_id);

        const oldTitle = log.changes?.title?.old ?? 'Unknown task';
        const newTitle = log.changes?.title?.new ?? duplicatedTask?.title ?? 'Unknown task';

        return `Task "${String(oldTitle)}" duplicated${getTaskContext(duplicatedTask, log)}:\nTitle: ${String(oldTitle)} → ${String(newTitle)}`;
    }

    // Display task deletion, archiving and restoration with its hierarchy.
    if (
        log.entity === 'task' &&
        (log.action === 'deleted' || log.action === 'archived' || log.action === 'restored')
    ) {
        const affectedTask = tasks.find((task) => task.id === log.entity_id);

        // Use the previous title for deletion and the new title for other actions.
        const title =
            log.action === 'deleted'
                ? (log.changes?.title?.old ?? affectedTask?.title)
                : (log.changes?.title?.new ?? affectedTask?.title);

        const taskTitle = String(title ?? 'Untitled task');

        return `${entity} ${log.action}: ${taskTitle}${getTaskContext(affectedTask, log)}`;
    }

    // Display team creation and deletion with its name.
    if (log.entity === 'team' && (log.action === 'created' || log.action === 'deleted')) {
        const name = log.action === 'created' ? log.changes?.name?.new : log.changes?.name?.old;

        return `Team ${log.action}: ${String(name ?? 'Unknown team')}`;
    }

    // Display individual team membership changes with the affected user's name.
    if (log.entity === 'team' && log.changes?.member) {
        const memberChange = log.changes.member;
        const memberId = String(memberChange.new ?? memberChange.old ?? '');

        // Convert the user ID into a readable name.
        const memberName = users.find((user) => user.id === memberId)?.name ?? 'Unknown user';

        // Retrieve the team name using the team ID stored in the audit record.
        const teamName = teams.find((team) => team.id === log.entity_id)?.name ?? 'Unknown team';

        // A null new value means the member was removed; otherwise, the member was added.
        const membershipAction = memberChange.new === null ? 'removed from' : 'added to';

        return `Team member ${membershipAction}: ${memberName} ${teamName}`;
    }

    // Display tag creation and deletion with its name.
    if (log.entity === 'tag' && (log.action === 'created' || log.action === 'deleted')) {
        const name = log.action === 'created' ? log.changes?.name?.new : log.changes?.name?.old;

        return `Tag ${log.action}: ${String(name ?? 'Unknown tag')}`;
    }

    // Display section changes under the affected project's update entry.
    if (log.entity === 'project' && log.action === 'updated') {
        // Use the project name saved in the audit record.
        const projectName = String(
            log.changes?.entity_name?.old ??
                log.changes?.entity_name?.new ??
                log.changes?.name?.old ??
                log.changes?.name?.new ??
                'Unnamed project',
        );

        // Check which type of section change was recorded.
        if (log.changes?.section_added) {
            const sectionName = String(log.changes.section_added.new ?? 'Unknown section');
            return `Project "${projectName}" updated:\nSection "${sectionName}" added in Project "${projectName}"`;
        }

        if (log.changes?.section_removed) {
            const sectionName = String(log.changes.section_removed.old ?? 'Unknown section');
            return `Project "${projectName}" updated:\nSection "${sectionName}" removed in Project "${projectName}"`;
        }

        if (log.changes?.section_name) {
            const oldName = String(log.changes.section_name.old ?? 'None');
            const newName = String(log.changes.section_name.new ?? 'None');
            return `Project "${projectName}" updated:\nSection: ${oldName} → ${newName}`;
        }
    }

    // Display updates using readable field names and the affected entity's name.
    if (
        log.action === 'updated' &&
        !log.changes?.member &&
        !log.changes?.members_added &&
        !log.changes?.members_removed
    ) {
        // Map database field names to labels that make sense to users.
        // This keeps technical column names out of the audit history display.
        const fieldLabelsByEntity: Record<string, Record<string, string>> = {
            task: {
                status: 'Status',
                priority: 'Priority',
                project_id: 'Project',
                section_id: 'Section',
                assignee_id: 'Assignee',
                title: 'Name',
                description: 'Description',
                due_date: 'Due Date',
                start_date: 'Start Date',
                recurrence: 'Recurrence',
            },
            project: {
                name: 'Name',
                description: 'Description',
                color: 'Color',
                start_date: 'Start Date',
                end_date: 'End Date',
            },
            tag: {
                name: 'Name',
                color: 'Color',
            },
            team: {
                name: 'Name',
                description: 'Description',
            },
        };

        // Find the entity's original name from its audit record or current data.
        // The fallback values prevent the description from being empty when a record is unavailable.
        const entityNames: Record<string, string> = {
            task: String(
                log.changes?.entity_name?.old ??
                    log.changes?.title?.old ??
                    log.changes?.title?.new ??
                    tasks.find((task) => task.id === log.entity_id)?.title ??
                    'Untitled task',
            ),
            project: String(
                log.changes?.entity_name?.old ??
                    log.changes?.name?.old ??
                    log.changes?.name?.new ??
                    [...projects, ...archivedProjects].find(
                        (project) => project.id === log.entity_id,
                    )?.name ??
                    'Unnamed project',
            ),
            tag: String(
                log.changes?.entity_name?.old ??
                    log.changes?.name?.old ??
                    log.changes?.name?.new ??
                    'Unnamed tag',
            ),
            team: String(
                log.changes?.entity_name?.old ??
                    log.changes?.name?.old ??
                    log.changes?.name?.new ??
                    teams.find((team) => team.id === log.entity_id)?.name ??
                    'Unnamed team',
            ),
        };

        // Select the field labels and entity name for the current audit record.
        const fieldLabels = fieldLabelsByEntity[log.entity];
        const name = entityNames[log.entity];

        if (fieldLabels && name) {
            // Go through the recorded changes and keep only fields with a defined display label.
            // Object.entries() converts the changes object into field-and-value pairs.
            const descriptions = Object.entries(log.changes ?? {})
                .filter(([field]) => fieldLabels[field])
                .map(([field, change]) => {
                    let oldValue = change.old;
                    let newValue = change.new;

                    // Display recurrence values with readable labels.
                    if (field === 'recurrence') {
                        const formatRecurrence = (value: unknown) => {
                            // Display "No Repeat" for an unset recurrence.
                            if (value === null || value === undefined || value === '') {
                                return 'No Repeat';
                            }

                            const recurrence = String(value);
                            return recurrence.charAt(0).toUpperCase() + recurrence.slice(1);
                        };

                        oldValue = formatRecurrence(oldValue);
                        newValue = formatRecurrence(newValue);
                    }

                    // Display the assignee's name instead of their database ID.
                    if (field === 'assignee_id') {
                        const formatAssignee = (value: unknown) => {
                            if (value === null || value === undefined || value === '') {
                                return 'Unassigned';
                            }

                            const assignedUser = users.find((user) => user.id === String(value));

                            return assignedUser?.name ?? 'Unknown user';
                        };

                        oldValue = formatAssignee(oldValue);
                        newValue = formatAssignee(newValue);
                    }

                    // Display project and section names instead of their database IDs.
                    if (field === 'project_id' || field === 'section_id') {
                        oldValue = getFieldDisplayValue(field, oldValue);
                        newValue = getFieldDisplayValue(field, newValue);
                    }

                    // Format task and project dates consistently.
                    if (field === 'start_date' || field === 'due_date' || field === 'end_date') {
                        oldValue = formatAuditDate(oldValue);
                        newValue = formatAuditDate(newValue);
                    }

                    // Build a readable old-value-to-new-value description for this field.
                    return `${fieldLabels[field]}: ${String(oldValue ?? 'None')} → ${String(newValue ?? 'None')}`;
                });

            // Include removed and newly added tags in the task update description.
            if (log.entity === 'task') {
                const removedTagsValue = log.changes?.tags_removed?.old;
                const addedTagsValue = log.changes?.tags_added?.new;

                // Only include tag names that are strings before joining them for display.
                if (Array.isArray(removedTagsValue)) {
                    const tagNames = removedTagsValue.filter(
                        (name): name is string => typeof name === 'string',
                    );

                    if (tagNames.length > 0) {
                        const label = tagNames.length === 1 ? 'Removed tag' : 'Removed tags';
                        descriptions.push(`${label}: ${tagNames.join(', ')}`);
                    }
                }

                if (Array.isArray(addedTagsValue)) {
                    const tagNames = addedTagsValue.filter(
                        (name): name is string => typeof name === 'string',
                    );

                    if (tagNames.length > 0) {
                        const label = tagNames.length === 1 ? 'Added tag' : 'Added tags';
                        descriptions.push(`${label}: ${tagNames.join(', ')}`);
                    }
                }
            }

            // Include dependency changes in the task update description.
            if (log.entity === 'task') {
                // Describe the expected shape of dependency information stored in the audit record.
                type DependencyAudit = {
                    title?: unknown;
                };

                const addedDependencies = log.changes?.dependency_added?.new as
                    | DependencyAudit
                    | DependencyAudit[]
                    | null
                    | undefined;

                const removedDependencies = log.changes?.dependency_removed?.old as
                    | DependencyAudit
                    | DependencyAudit[]
                    | null
                    | undefined;

                // Normalise a single dependency or an array of dependencies into an array.
                // This allows the same mapping logic to handle both possible data shapes.
                const addedTitles = (Array.isArray(addedDependencies)
                    ? addedDependencies
                    : addedDependencies
                    ? [addedDependencies]
                    : []
                )
                    .map((dependency) => dependency.title)
                    .filter((title): title is string => typeof title === 'string');

                const removedTitles = (Array.isArray(removedDependencies)
                    ? removedDependencies
                    : removedDependencies
                    ? [removedDependencies]
                    : []
                )
                    .map((dependency) => dependency.title)
                    .filter((title): title is string => typeof title === 'string');

                // Add dependency descriptions only when there are valid titles to display.
                if (addedTitles.length > 0) {
                    descriptions.push(`Added Dependency: ${addedTitles.join(', ')}`);
                }

                if (removedTitles.length > 0) {
                    descriptions.push(`Removed Dependency: ${removedTitles.join(', ')}`);
                }
            }

            // Return the entity name and all recognised changes in one audit description.
            if (descriptions.length > 0) {
                const affectedTask =
                    log.entity === 'task'
                        ? tasks.find((task) => task.id === log.entity_id)
                        : undefined;

                return `${entity} "${name}" updated${getTaskContext(affectedTask, log)}:\n${descriptions.join('\n')}`;
            }
        }
    }

    // Display project creation, archiving and restoration with its name.
    if (
        log.entity === 'project' &&
        (log.action === 'created' || log.action === 'archived' || log.action === 'restored')
    ) {
        // Use the new project name for creation and restoration.
        // Use the old project name for archiving.
        const name =
            log.action === 'created' || log.action === 'restored'
                ? log.changes?.name?.new
                : log.changes?.name?.old;

        // Return the project action and its name.
        return `${entity} ${log.action}: ${String(name ?? 'Unnamed project')}`;
    }

    // Display multiple added team members together in one audit entry.
    if (log.entity === 'team' && log.changes?.members_added) {
        // Read the membership details stored in the audit record.
        const addedMembers = log.changes.members_added?.new as
            | {
                  names?: string[];
                  team_name?: string;
              }
            | undefined;

        // Join all member names into one string.
        // Use Unknown members if the names are unavailable.
        const names = Array.isArray(addedMembers?.names)
            ? addedMembers.names.join(', ')
            : 'Unknown members';

        // Get the team name or use a fallback value.
        const teamName = addedMembers?.team_name ?? 'Unknown team';

        // Display the added member names and the team they joined.
        return `${entity} updated: ${names} added in "${teamName}" team`;
    }

    // Display multiple removed team members together in one audit entry.
    if (log.entity === 'team' && log.changes?.members_removed) {
        // Read the membership details stored in the audit record.
        const removedMembers = log.changes.members_removed?.new as
            | {
                  names?: string[];
                  team_name?: string;
              }
            | undefined;

        // Join all removed member names into one string.
        // Use Unknown members if the names are unavailable.
        const names = Array.isArray(removedMembers?.names)
            ? removedMembers.names.join(', ')
            : 'Unknown members';

        // Get the team name or use a fallback value.
        const teamName = removedMembers?.team_name ?? 'Unknown team';

        // Display the removed member names and the team they left.
        return `${entity} updated: ${names} removed from "${teamName}" team`;
    }

    // Use a general description for audit actions that do not have a special format.
    return `${entity} ${log.action}`;
}

// Choose a text colour that is readable against the avatar background.
function getAvatarTextColor(hex: string): string {
    // Extract the red, green and blue values from the hexadecimal colour.
    const red = parseInt(hex.slice(1, 3), 16);
    const green = parseInt(hex.slice(3, 5), 16);
    const blue = parseInt(hex.slice(5, 7), 16);

    // Calculate the background brightness using the RGB values.
    // Each colour channel has a different weight based on human visual perception.
    const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;

    // Use dark text on bright backgrounds and white text on dark backgrounds.
    return luminance > 0.55 ? '#17181d' : '#ffffff';
}

export default function AuditHistoryPage() {
    // Get shared user, avatar, project and section information from the application contexts.
    const { users, avatarColors, avatarUrls } = usePeopleState();
    const { projects, archivedProjects, sections } = useProjectState();

    // Store all audit records retrieved from the database.
    const [logs, setLogs] = useState<Audit[]>([]);

    // Store task records used to retrieve names and parent relationships for activity history.
    const [tasks, setTasks] = useState<Task[]>([]);

    // Store team records used to retrieve team names for activity history.
    const [teams, setTeams] = useState<Team[]>([]);

    // Track whether the audit history data is still being loaded.
    const [isLoading, setIsLoading] = useState(true);

    // Store an error message if loading the audit history fails.
    // null means there is currently no error.
    const [error, setError] = useState<string | null>(null);

    // Store the selected filters used to narrow down the audit records.
    const [selectedUser, setSelectedUser] = useState('Everyone');
    const [selectedAction, setSelectedAction] = useState('All Changes');
    const [selectedEntity, setSelectedEntity] = useState('All Entities');

    // Define which actions are available for each audit history type.
    // The entity type is used as the key, and its available actions are stored in an array.
    const actionOptions: Record<string, string[]> = {
        'All Entities': ['created', 'updated', 'deleted', 'archived', 'restored', 'duplicated'],
        task: ['created', 'updated', 'deleted', 'archived', 'restored', 'duplicated'],
        project: ['created', 'updated', 'archived', 'restored'],
        tag: ['created', 'updated', 'deleted'],
        team: ['created', 'updated', 'deleted'],
        import: ['created'],
        export: ['created'],
    };

    // Store the text entered by the user in the audit history search field.
    const [searchQuery, setSearchQuery] = useState('');

    // Keep a reference to the search input so keyboard focus can return to it when needed.
    const searchInputRef = useRef<HTMLInputElement | null>(null);

    // Keep a reference to the scrolling box around the table.
    // It becomes a keyboard focus target only when horizontal scrolling is needed.
    const tableWrapRef = useRef<HTMLDivElement | null>(null);
    const [isTableScrollable, setIsTableScrollable] = useState(false);

    // Store the current pagination page.
    // The first page is selected by default.
    const [currentPage, setCurrentPage] = useState(1);

    // Store the page number as text so the user can clear and edit the input freely.
    const [pageInput, setPageInput] = useState('1');

    // Set the maximum number of audit records displayed on each page.
    const pageSize = 10;

    // Return to the first page whenever a filter or search query changes.
    // This prevents the user from staying on a page that may no longer exist after filtering.
    useEffect(() => {
        // Reset the current page to 1.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setCurrentPage(1);
    }, [selectedUser, selectedAction, selectedEntity, searchQuery]);

    // Keep the page number input synchronised with the current pagination page.
    useEffect(() => {
        // Convert the current page number into a string because the input stores text.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setPageInput(String(currentPage));
    }, [currentPage]);

    // Load audit records and the related task and team information when the page opens.
    useEffect(() => {
        // Track whether this component is still active.
        // This prevents state updates after the page has been closed.
        let isActive = true;

        // Create an asynchronous function to retrieve the required data.
        async function loadAuditHistory() {
            try {
                // Show the loading state and clear any previous error.
                setIsLoading(true);
                setError(null);

                // Retrieve all audit records from the database.
                const auditData = await getAllAuditLogs();

                // Collect the unique task IDs referenced by task audit records.
                // Set removes duplicate IDs so each task only needs to be retrieved once.
                const taskIds = [
                    ...new Set(
                        auditData
                            .filter((log) => log.entity === 'task')
                            .map((log) => log.entity_id),
                    ),
                ];

                // Retrieve the related task records for names and parent-task information.
                const taskData = await getTasksByIds(taskIds);

                // Collect the unique team IDs referenced by team audit records.
                const teamIds = [
                    ...new Set(
                        auditData
                            .filter((log) => log.entity === 'team')
                            .map((log) => log.entity_id),
                    ),
                ];

                // Retrieve the related team records so the audit descriptions can show team names.
                const teamData = await getTeamsByIds(teamIds);

                // Only update the state if the page is still active.
                if (isActive) {
                    setLogs(auditData);
                    setTasks(taskData);
                    setTeams(teamData);
                }
            } catch (error) {
                // Only update the error state if the page is still active.
                if (isActive) {
                    // Display the actual error message if available.
                    // Otherwise, use a default error message.
                    setError(
                        error instanceof Error ? error.message : 'Unable to load audit history.',
                    );
                }
            } finally {
                // Stop displaying the loading state after the requests finish.
                if (isActive) {
                    setIsLoading(false);
                }
            }
        }

        // Start loading the audit history data.
        loadAuditHistory();

        // Run this cleanup function when the component is removed.
        return () => {
            // Mark the component as inactive so unfinished requests cannot update its state.
            isActive = false;
        };

        // An empty dependency array means this effect runs when the component first mounts.
    }, []);

    // Rebuild the rename history only when the audit records change.
    // useMemo caches the result so the history is not rebuilt during unrelated renders.
    const titleHistory = useMemo(() => buildTitleHistory(logs), [logs]);

    // Filter audit records according to the selected filters and search text.
    // useMemo avoids repeating the filtering and search work when its dependencies have not changed.
    const filteredLogs = useMemo(() => {
        // Convert the search text to lowercase so the search is not case-sensitive.
        const searchText = searchQuery.toLowerCase();

        return logs.filter((log) => {
            // Check whether the audit record belongs to the selected user.
            // Everyone means records from all users are included.
            const matchesUser = selectedUser === 'Everyone' || log.user_id === selectedUser;

            // Check whether the audit record matches the selected action.
            // All Changes means every action is included.
            const matchesAction = selectedAction === 'All Changes' || log.action === selectedAction;

            // Check whether the audit record belongs to the selected entity type.
            // All Entities means every entity type is included.
            const matchesEntity =
                selectedEntity === 'All Entities' || log.entity === selectedEntity;

            // Skip the text search when the record already failed one of the selected filters.
            if (!matchesUser || !matchesAction || !matchesEntity) {
                return false;
            }

            // An empty search matches every record that passed the selected filters.
            if (!searchText) {
                return true;
            }

            // Find the user who performed the action using their user ID.
            const user = users.find((item) => item.id === log.user_id);

            // Combine relevant audit information into one searchable string.
            const searchableText = [
                // Include the user's name, or use Unknown user if no matching user is found.
                user?.name ?? 'Unknown user',

                // Include the action performed.
                log.action,

                // Include the type of entity affected.
                log.entity,

                // Include the ID of the affected entity.
                log.entity_id,

                // Include the formatted date and time of the audit record.
                formatDate(log.changed_at),

                // Include the readable audit description.
                describeLog(
                    log,
                    users,
                    projects,
                    archivedProjects,
                    tasks,
                    teams,
                    titleHistory,
                    sections,
                ),

                // Convert the changes object into text so its contents can also be searched.
                JSON.stringify(log.changes ?? {}),
            ]
                .join(' ')
                .toLowerCase();

            // Check whether the combined audit information contains the search text.
            return searchableText.includes(searchText);
        });
    }, [
        logs,
        selectedUser,
        selectedAction,
        selectedEntity,
        searchQuery,
        users,
        projects,
        archivedProjects,
        tasks,
        teams,
        titleHistory,
        sections,
    ]);

    // Calculate how many pages are needed to display all filtered audit records.
    // Math.ceil rounds up so any remaining records get their own page.
    const totalPages = Math.ceil(filteredLogs.length / pageSize);

    // Calculate the starting position of the records for the current page.
    // For example, page 2 starts at index 10 when each page displays 10 records.
    const startIndex = (currentPage - 1) * pageSize;

    // Get only the audit records that belong to the current page.
    // slice() returns a new array without changing the original filteredLogs array.
    const paginatedLogs = filteredLogs.slice(startIndex, startIndex + pageSize);

    // Check whether there are any records to display.
    // This is also used to decide whether the table wrapper needs accessibility settings.
    const hasRows = filteredLogs.length > 0;

    // Observe the table size to determine whether its wrapper needs horizontal scrolling.
    useEffect(() => {
        const wrap = tableWrapRef.current;

        // ResizeObserver is used to detect changes to an element's dimensions.
        // Skip this effect if the element or browser feature is unavailable.
        if (!wrap || typeof ResizeObserver === 'undefined') return;

        const observer = new ResizeObserver(() => {
            // Compare the table content width with the visible wrapper width.
            // A larger scrollWidth means the content extends beyond the visible area.
            setIsTableScrollable(wrap.scrollWidth > wrap.clientWidth + 1);
        });

        // Watch the box itself and the table inside it.
        observer.observe(wrap);
        const table = wrap.querySelector('table');
        if (table) observer.observe(table);

        // Stop observing when the effect is cleaned up.
        return () => observer.disconnect();
    }, [isLoading, error, hasRows, currentPage]);

    // Update the selected entity and reset the action filter.
    // This is necessary because different entity types have different available actions.
    function handleEntityChange(value: string) {
        // Update the selected entity type.
        setSelectedEntity(value);

        // Reset the action filter so an action from the previous entity is not retained.
        setSelectedAction('All Changes');
    }

    // Reset all filters and clear the search text.
    function handleClear() {
        // Show audit records from everyone.
        setSelectedUser('Everyone');

        // Include all available actions.
        setSelectedAction('All Changes');

        // Include all entity types.
        setSelectedEntity('All Entities');

        // Clear the search field.
        setSearchQuery('');

        // The Clear button disables itself now, so move keyboard focus to the search
        // field instead of letting it fall back to the top of the page.
        searchInputRef.current?.focus();
    }

    // The Clear button is only useful when at least one filter or search is active.
    const hasActiveFilters =
        selectedUser !== 'Everyone' ||
        selectedAction !== 'All Changes' ||
        selectedEntity !== 'All Entities' ||
        searchQuery !== '';

    // Show a loading message while the audit records and related data are being retrieved.
    if (isLoading) {
        return (
            <div className="audit-history-page" aria-busy="true">
                <h1>Audit history</h1>
                <p>Who changed what and when.</p>
                <p className="audit-history-message" role="status">
                    Loading audit history...
                </p>
            </div>
        );
    }

    // Show an error message instead of the audit history if loading failed.
    if (error) {
        return (
            <div className="audit-history-page">
                <h1>Audit history</h1>
                <p>Who changed what and when.</p>
                <p className="audit-history-error" role="alert">
                    {error}
                </p>
            </div>
        );
    }

    return (
        <div className="audit-history-page">
            <h1>Audit history</h1>
            <p>Who changed what and when.</p>

            {/* Filter and search controls. role="search" makes this a landmark that
                screen reader users can jump to. */}
            <div className="audit-history-toolbar" role="search" aria-label="Filter audit history">
                {/* Filter audit records by user */}
                <select
                    className="filter-select audit-history-filter"
                    name="audit-filter-user"
                    aria-label="Filter by user"
                    value={selectedUser}
                    onChange={(e) => setSelectedUser(e.target.value)}
                >
                    <option value="Everyone">Everyone</option>
                    {users.map((user) => (
                        <option key={user.id} value={user.id}>
                            {user.name}
                        </option>
                    ))}
                </select>

                {/* Filter audit records by action */}
                <select
                    className="filter-select audit-history-filter"
                    name="audit-filter-action"
                    aria-label="Filter by action"
                    value={selectedAction}
                    onChange={(e) => setSelectedAction(e.target.value)}
                >
                    <option value="All Changes">All changes</option>
                    {actionOptions[selectedEntity].map((action) => (
                        <option key={action} value={action}>
                            {action.charAt(0).toUpperCase() + action.slice(1)}
                        </option>
                    ))}
                </select>

                {/* Filter audit records by entity */}
                <select
                    className="filter-select audit-history-filter"
                    name="audit-filter-type"
                    aria-label="Filter by type"
                    value={selectedEntity}
                    onChange={(e) => handleEntityChange(e.target.value)}
                >
                    <option value="All Entities">All types</option>
                    <option value="task">Tasks</option>
                    <option value="project">Projects</option>
                    <option value="tag">Tags</option>
                    <option value="team">Teams</option>
                    <option value="import">Imports</option>
                    <option value="export">Exports</option>
                </select>

                {/* Search audit history */}
                <input
                    ref={searchInputRef}
                    className="audit-history-search"
                    type="search"
                    name="audit-search"
                    placeholder="Search history..."
                    aria-label="Search audit history"
                    autoComplete="off"
                    spellCheck={false}
                    enterKeyHint="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                />

                {/* Clear all filters */}
                <button
                    className="audit-history-clear"
                    type="button"
                    onClick={handleClear}
                    disabled={!hasActiveFilters}
                >
                    Clear
                </button>
            </div>

            {/* Display audit records. When the table is wider than the box it scrolls
                sideways, and only then it is a labelled region that keyboard users can
                focus (so they can scroll it with the arrow keys). */}
            <div
                ref={tableWrapRef}
                className="audit-history-table-wrap"
                {...(hasRows && isTableScrollable
                    ? { role: 'region', 'aria-label': 'Audit history entries', tabIndex: 0 }
                    : {})}
            >
                {filteredLogs.length === 0 ? (
                    <p className="audit-history-empty" role="status">
                        No audit records found. Try clearing the filters.
                    </p>
                ) : (
                    <table className="audit-history-table">
                        <caption className="visually-hidden">
                            Audit history: who changed what and when
                        </caption>
                        <thead>
                            <tr>
                                <th scope="col" className="audit-history-col-when">
                                    When
                                </th>
                                <th scope="col" className="audit-history-col-who">
                                    Who
                                </th>
                                <th scope="col" className="audit-history-col-what">
                                    What changed
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {paginatedLogs.map((log) => {
                                // Find the user who performed this action.
                                const user = users.find((item) => item.id === log.user_id);
                                const name = user?.name ?? 'Unknown user';

                                // Retrieve the actor's profile picture and fallback avatar colour.
                                const avatarUrl = log.user_id ? avatarUrls[log.user_id] : undefined;
                                const backgroundColor =
                                    (log.user_id ? avatarColors[log.user_id] : undefined) ??
                                    '#808080';

                                return (
                                    <tr key={log.id}>
                                        <td className="audit-history-col-when">
                                            {/* The time element provides a machine-readable date
                                                through dateTime while showing a formatted date to users. */}
                                            <time dateTime={log.changed_at}>
                                                {formatDate(log.changed_at)}
                                            </time>
                                        </td>

                                        <td className="audit-history-col-who">
                                            <div className="audit-history-user">
                                                <span
                                                    className="audit-history-avatar"
                                                    style={{
                                                        // Use a transparent background when a profile 
                                                        // picture is available.
                                                        backgroundColor: avatarUrl
                                                            ? 'transparent'
                                                            : backgroundColor,
                                                        color: getAvatarTextColor(backgroundColor),
                                                    }}
                                                    aria-hidden="true"
                                                >
                                                    {avatarUrl ? (
                                                        // Show the user's uploaded profile picture when 
                                                        // available.
                                                        <img src={avatarUrl} alt="" />
                                                    ) : (
                                                        // Otherwise, display initials as the avatar 
                                                        // fallback.
                                                        getInitials(name)
                                                    )}
                                                </span>
                                                <span className="audit-history-user-name">
                                                    {name}
                                                </span>
                                            </div>
                                        </td>

                                        <td className="audit-history-col-what">
                                            <span className="audit-history-description">
                                                {/* Convert the audit record into a readable activity 
                                                    description. */}
                                                {describeLog(
                                                    log,
                                                    users,
                                                    projects,
                                                    archivedProjects,
                                                    tasks,
                                                    teams,
                                                    titleHistory,
                                                    sections,
                                                )}
                                            </span>

                                            {/* Show the raw field changes only for records that do not
                                                already have a dedicated readable description above. */}
                                            {log.changes &&
                                                !(
                                                    log.entity === 'task' &&
                                                    (log.action === 'created' ||
                                                        log.action === 'deleted' ||
                                                        log.action === 'archived' ||
                                                        log.action === 'restored' ||
                                                        log.action === 'updated' ||
                                                        log.action === 'duplicated')
                                                ) &&
                                                !(
                                                    log.entity === 'project' &&
                                                    (log.action === 'created' ||
                                                        log.action === 'archived' ||
                                                        log.action === 'restored' ||
                                                        log.action === 'updated')
                                                ) &&
                                                !(
                                                    log.entity === 'tag' &&
                                                    (log.action === 'created' ||
                                                        log.action === 'deleted' ||
                                                        log.action === 'updated')
                                                ) &&
                                                !(
                                                    log.entity === 'team' &&
                                                    (log.action === 'created' ||
                                                        log.action === 'deleted' ||
                                                        log.action === 'updated' ||
                                                        log.changes.member)
                                                ) &&
                                                !(
                                                    log.entity === 'import' &&
                                                    log.action === 'created'
                                                ) &&
                                                !(
                                                    log.entity === 'export' &&
                                                    log.action === 'created'
                                                ) &&
                                                !(
                                                    log.entity === 'task' &&
                                                    (log.action === 'deleted' ||
                                                        log.action === 'archived' ||
                                                        log.action === 'restored')
                                                ) && (
                                                    <small className="audit-history-changes">
                                                        {Object.entries(log.changes)
                                                            .map(
                                                                ([field, change]) =>
                                                                    `${field}: ${String(change.old ?? 'None')} → ${String(change.new ?? 'None')}`,
                                                            )
                                                            .join(', ')}
                                                    </small>
                                                )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                )}
            </div>

            {/* Pagination controls allow users to move through the filtered audit records
                without displaying every matching record on the page at once. */}
            <nav className="audit-history-pagination" aria-label="Audit history pages">
                <p
                    className="audit-history-count"
                    role="status"
                    aria-live="polite"
                    aria-atomic="true"
                >
                    Showing {filteredLogs.length === 0 ? 0 : startIndex + 1}–
                    {Math.min(startIndex + pageSize, filteredLogs.length)} of {filteredLogs.length}{' '}
                    entries
                </p>
                <div className="audit-history-pagination-buttons">
                    <button
                        type="button"
                        aria-label="Previous page"
                        disabled={currentPage === 1}
                        onClick={() => setCurrentPage((page) => page - 1)}
                    >
                        Previous
                    </button>
                    <label>
                        Page
                        <input
                            className="audit-history-page-input"
                            type="text"
                            id="audit-history-page"
                            name="audit-history-page"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            autoComplete="off"
                            aria-label={`Go to page, 1 to ${Math.max(totalPages, 1)}`}
                            value={pageInput}
                            onChange={(e) => {
                                const value = e.target.value;

                                // Allow only numbers or an empty value while typing.
                                if (/^\d*$/.test(value)) {
                                    setPageInput(value);
                                }
                            }}
                            onBlur={() => {
                                const page = Number(pageInput);

                                // Restore the current page if the input is empty or invalid.
                                if (!pageInput || !Number.isInteger(page)) {
                                    setPageInput(String(currentPage));
                                    return;
                                }

                                // Keep the page number within the available page range.
                                const nextPage = Math.min(
                                    Math.max(page, 1),
                                    Math.max(totalPages, 1),
                                );

                                setCurrentPage(nextPage);
                            }}
                            onKeyDown={(e) => {
                                // Pressing Enter moves focus away from the input,
                                // which triggers onBlur and applies the entered page number.
                                if (e.key === 'Enter') {
                                    e.currentTarget.blur();
                                }
                            }}
                        />
                        of {Math.max(totalPages, 1)}
                    </label>
                    <button
                        type="button"
                        aria-label="Next page"
                        disabled={currentPage >= totalPages}
                        onClick={() => setCurrentPage((page) => page + 1)}
                    >
                        Next
                    </button>
                </div>
            </nav>
        </div>
    );
}
