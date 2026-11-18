import { useEffect, useState } from 'react';
import { getAllAuditLogs } from '../api/auditApi';
import { getUsers } from '../api/userApi';
import type { Audit } from '../types/audit';
import type { UserListItem } from '../types/user';
import { useAppState } from '../state/StateContext';
import '../styles/AuditHistory.css';

// Get the first letter of up to two words in a name to create initials.
function getInitials(name: string) {
    return name
        // Split the name into individual words using spaces.
        .split(' ')

        // Remove empty strings caused by extra spaces between words.
        .filter(Boolean)

        // Keep only the first two words.
        .slice(0, 2)

        // Get the first character of each word and convert it to uppercase.
        .map((part) => part[0].toUpperCase())

        // Combine the initials into one string.
        .join('');
}

// Format a date and time into a readable format.
function formatDate(value: string) {
    // Convert the date string into a JavaScript Date object.
    return new Date(value).toLocaleString('en-GB', {
        // Display the date and time using Malaysia's timezone.
        timeZone: 'Asia/Kuala_Lumpur',

        // Display the day using two digits.
        day: '2-digit',

        // Display the month using its short name, such as Nov.
        month: 'short',

        // Display the full year.
        year: 'numeric',

        // Display the hour and minute using two digits.
        hour: '2-digit',
        minute: '2-digit',

        // Use the 24-hour time format instead of AM/PM.
        hour12: false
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
    // This ignores the time and timezone information.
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

// Convert an audit record into a readable description.
function describeLog(log: Audit, users: UserListItem[]) {

    // Capitalise the first letter of the entity name.
    // For example, task becomes Task and project becomes Project.
    const entity = log.entity.charAt(0).toUpperCase() + log.entity.slice(1);

    // Display import and export records with their filenames.
    if ((log.entity === 'import' || log.entity === 'export') && log.action === 'created') {

        // Get the imported or exported filename.
        // Use Unknown file if the filename is missing.
        const fileName = log.changes?.fileName?.new ?? 'Unknown file';

        // Return the entity name and filename as a readable description.
        return `${entity} was created:\n${String(fileName)}`;
    }

    // Display task creation with its title.
    if (log.entity === 'task' && log.action === 'created') {

        // Get the new task title or use Untitled task if it is missing.
        return `${entity} was created: ${String(log.changes?.title?.new ?? 'Untitled task')}`;
    }

    // Display the original and duplicated task titles.
    if (log.entity === 'task' && log.action === 'duplicated') {

        // Get the original task title.
        const oldTitle = log.changes?.title?.old ?? 'Unknown task';

        // Get the new duplicated task title.
        const newTitle = log.changes?.title?.new ?? 'Unknown task';

        // Display both titles to show which task was duplicated.
        return `Task was duplicated:\nTitle: ${String(oldTitle)} → ${String(newTitle)}`;
    }

    // Display task deletion, archiving and restoration with its title.
    if (log.entity === 'task' && (
        log.action === 'deleted' ||
        log.action === 'archived' ||
        log.action === 'restored'
    )) {

        // For deleted tasks, get the old title because the task is being removed.
        // For archived or restored tasks, get the new title.
        const title = log.action === 'deleted' ? log.changes?.title?.old : log.changes?.title?.new;

        // Return the task action and its title.
        return `${entity} was ${log.action}: ${String(title ?? 'Untitled task')}`;
    }

    // Display task updates using readable field names.
    if (log.entity === 'task' && log.action === 'updated') {

        // Convert database field names into labels that are easier to understand.
        const fieldLabels: Record<string, string> = {
            status: 'Status',
            priority: 'Priority',
            assignee_id: 'Assignee',
            title: 'Name',
            description: 'Description',
            due_date: 'Due Date',
            start_date: 'Start Date'
        };

        // Get all changed fields, remove fields without a display label,
        // and create a readable description for each remaining change.
        const descriptions = Object.entries(log.changes ?? {})
            .filter(([field]) => fieldLabels[field])
            .map(([field, change]) => {

                // Store the previous and updated values of the field.
                let oldValue = change.old;
                let newValue = change.new;

                // Display the assignee's name instead of their database ID.
                if (field === 'assignee_id') {

                    // Convert an assignee ID into the corresponding user's name.
                    const formatAssignee = (value: unknown) => {

                        // Display Unassigned if no user is assigned.
                        if (!value) {
                            return 'Unassigned';
                        }

                        // Find the user whose ID matches the assignee ID.
                        const assignedUser = users.find((user) => user.id === String(value));

                        // Return the user's name or Unknown user if no match is found.
                        return assignedUser?.name ?? 'Unknown user';
                    };

                    // Convert both the previous and updated assignee IDs into names.
                    oldValue = formatAssignee(oldValue);
                    newValue = formatAssignee(newValue);
                }

                // Format task start and due dates consistently.
                if (field === 'start_date' || field === 'due_date') {
                    oldValue = formatAuditDate(oldValue);
                    newValue = formatAuditDate(newValue);
                }

                // Display the field label together with its previous and updated values.
                return `${fieldLabels[field]}: ${String(oldValue ?? 'None')} → ${String(newValue ?? 'None')}`;
            });

        // Only return the update description if there are recognised field changes.
        if (descriptions.length > 0) {
            return `${entity} was updated:\n${descriptions.join('\n')}`;
        }
    }

    // Display project creation, archiving and restoration with its name.
    if (log.entity === 'project' && (
        log.action === 'created' ||
        log.action === 'archived' ||
        log.action === 'restored'
    )) {

        // Use the new project name for creation and restoration.
        // Use the old project name for archiving.
        const name = log.action === 'created' || log.action === 'restored'
            ? log.changes?.name?.new
            : log.changes?.name?.old;

        // Return the project action and its name.
        return `${entity} was ${log.action}: ${String(name ?? 'Unnamed project')}`;
    }

    // Display project updates using readable field names.
    if (log.entity === 'project' && log.action === 'updated') {

        // Convert database field names into readable labels.
        const fieldLabels: Record<string, string> = {
            name: 'Name',
            description: 'Description',
            color: 'Color',
            start_date: 'Start Date',
            end_date: 'End Date'
        };

        // Find recognised changed fields and create their descriptions.
        const descriptions = Object.entries(log.changes ?? {})
            .filter(([field]) => fieldLabels[field])
            .map(([field, change]) => {

                // Store the previous and updated values.
                let oldValue = change.old;
                let newValue = change.new;

                // Format project dates consistently.
                if (field === 'start_date' || field === 'end_date') {
                    oldValue = formatAuditDate(oldValue);
                    newValue = formatAuditDate(newValue);
                }

                // Display the field label and its previous and updated values.
                return `${fieldLabels[field]}: ${String(oldValue ?? 'None')} → ${String(newValue ?? 'None')}`;
            });

        // Return the description if there are recognised changes.
        if (descriptions.length > 0) {
            return `${entity} was updated:\n${descriptions.join('\n')}`;
        }
    }

    // Display tag creation and deletion with its name.
    if (log.entity === 'tag' && (log.action === 'created' || log.action === 'deleted')) {

        // Use the new tag name when created and the old name when deleted.
        const name = log.action === 'created' ? log.changes?.name?.new : log.changes?.name?.old;

        // Return the tag action and its name.
        return `${entity} was ${log.action}: ${String(name ?? 'Unnamed tag')}`;
    }

    // Display tag updates using readable field names.
    if (log.entity === 'tag' && log.action === 'updated') {

        // Convert database field names into readable labels.
        const fieldLabels: Record<string, string> = {
            name: 'Name',
            color: 'Color'
        };

        // Find recognised changed fields and create their descriptions.
        const descriptions = Object.entries(log.changes ?? {})
            .filter(([field]) => fieldLabels[field])
            .map(([field, change]) => {

                // Display the field label and its previous and updated values.
                return `${fieldLabels[field]}: ${String(change.old ?? 'None')} → ${String(change.new ?? 'None')}`;
            });

        // Return the description if there are recognised changes.
        if (descriptions.length > 0) {
            return `${entity} was updated:\n${descriptions.join('\n')}`;
        }
    }

    // Display team creation and deletion with the team name and member count.
    if (log.entity === 'team' && (log.action === 'created' || log.action === 'deleted')) {

        // Use the new team name when created and the old name when deleted.
        const name = log.action === 'created' ? log.changes?.name?.new : log.changes?.name?.old;

        // Handle team creation separately.
        if (log.action === 'created') {

            // Get the number of members recorded when the team was created.
            const memberCount = log.changes?.member_count?.new ?? 0;

            // Display the team name and member count.
            return `${entity} was created: "${String(name ?? 'Unnamed team')}" with ${String(memberCount)} members`;
        }

        // Get the member count recorded before the team was deleted.
        const memberCount = log.changes?.member_count?.old ?? 0;

        // Explain that the team was deleted but its members' accounts were kept.
        return `${entity} was deleted: "${String(name ?? 'Unnamed team')}" (${String(memberCount)} members kept)`;
    }

    // Display team updates using readable field names.
    // Skip this section for membership changes because they have separate descriptions.
    if (log.entity === 'team' && log.action === 'updated' && !log.changes?.member) {

        // Convert database field names into readable labels.
        const fieldLabels: Record<string, string> = {
            name: 'Name',
            description: 'Description'
        };

        // Find recognised changed fields and create their descriptions.
        const descriptions = Object.entries(log.changes ?? {})
            .filter(([field]) => fieldLabels[field])
            .map(([field, change]) => {

                // Display the field label and its previous and updated values.
                return `${fieldLabels[field]}: ${String(change.old ?? 'None')} → ${String(change.new ?? 'None')}`;
            });

        // Return the description if there are recognised changes.
        if (descriptions.length > 0) {
            return `${entity} was updated:\n${descriptions.join('\n')}`;
        }
    }

    // Display multiple added team members together in one audit entry.
    if (log.entity === 'team' && log.changes?.members_added) {

        // Get the new membership information from the audit record.
        // The type describes the expected names and team name properties.
        const addedMembers = log.changes.members_added?.new as {
            names?: string[];
            team_name?: string;
        } | undefined;

        // Join all member names into one string.
        // Use Unknown members if the names are unavailable.
        const names = Array.isArray(addedMembers?.names) ? addedMembers.names.join(', ') : 'Unknown members';

        // Get the team name or use a fallback value.
        const teamName = addedMembers?.team_name ?? 'Unknown team';

        // Display the added member names and the team they joined.
        return `${entity} was updated: ${names} added in "${teamName}" team`;
    }

    // Display multiple removed team members together in one audit entry.
    if (log.entity === 'team' && log.changes?.members_removed) {

        // Get the removed membership information from the audit record.
        const removedMembers = log.changes.members_removed?.new as {
            names?: string[];
            team_name?: string;
        } | undefined;

        // Join all removed member names into one string.
        // Use Unknown members if the names are unavailable.
        const names = Array.isArray(removedMembers?.names)
            ? removedMembers.names.join(', ')
            : 'Unknown members';

        // Get the team name or use a fallback value.
        const teamName = removedMembers?.team_name ?? 'Unknown team';

        // Display the removed member names and the team they left.
        return `${entity} was updated: ${names} removed from "${teamName}" team`;
    }

    // Use a general description for audit actions that do not have a special format.
    return `${entity} was ${log.action}`;
}

export default function AuditHistoryPage() {
    const { avatarColors } = useAppState();

    // Store all audit records retrieved from the database.
    const [logs, setLogs] = useState<Audit[]>([]);

    // Store user information used to display the names of people in audit records.
    const [users, setUsers] = useState<UserListItem[]>([]);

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
        export: ['created']
    };

    // Store the text entered by the user in the audit history search field.
    const [searchQuery, setSearchQuery] = useState('');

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

    // Load all audit records and user information when the page first opens.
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

                // Retrieve audit records and user information at the same time.
                // Promise.all waits until both requests have finished.
                const [auditData, userData] = await Promise.all([
                    getAllAuditLogs(),
                    getUsers()
                ]);

                // Only update the state if the page is still active.
                if (isActive) {
                    setLogs(auditData);
                    setUsers(userData);
                }
            } catch (error) {
                // Only update the error state if the page is still active.
                if (isActive) {
                    // Display the actual error message if available.
                    // Otherwise, use a default error message.
                    setError(error instanceof Error ? error.message : 'Unable to load audit history.');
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

    // Filter audit records according to the selected filters and search text.
    const filteredLogs = logs.filter((log) => {

        // Check whether the audit record belongs to the selected user.
        // Everyone means records from all users are included.
        const matchesUser = selectedUser === 'Everyone' || log.user_id === selectedUser;

        // Check whether the audit record matches the selected action.
        // All Changes means every action is included.
        const matchesAction = selectedAction === 'All Changes' || log.action === selectedAction;

        // Check whether the audit record belongs to the selected entity type.
        // All Entities means every entity type is included.
        const matchesEntity = selectedEntity === 'All Entities' || log.entity === selectedEntity;

        // Search through all relevant information in each audit record.

        // Find the user who performed the action using their user ID.
        const user = users.find((item) => item.id === log.user_id);

        // Convert the search text to lowercase so the search is not case-sensitive.
        const searchText = searchQuery.toLowerCase();

        // Combine the audit record information into one string for searching.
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
            describeLog(log, users),

            // Convert the changes object into text so its contents can also be searched.
            JSON.stringify(log.changes ?? {})
        ].join(' ').toLowerCase();

        // Check whether the combined audit information contains the search text.
        const matchesSearch = searchableText.includes(searchText);

        // Only include records that match all selected filters and the search text.
        return matchesUser && matchesAction && matchesEntity && matchesSearch;
    });

    // Calculate how many pages are needed to display all filtered audit records.
    // Math.ceil rounds up so any remaining records get their own page.
    const totalPages = Math.ceil(filteredLogs.length / pageSize);

    // Calculate the starting position of the records for the current page.
    // For example, page 2 starts at index 10 when each page displays 10 records.
    const startIndex = (currentPage - 1) * pageSize;

    // Get only the audit records that belong to the current page.
    // slice() returns a new array without changing the original filteredLogs array.
    const paginatedLogs = filteredLogs.slice(startIndex, startIndex + pageSize);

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
    }

    if (isLoading) {
        return (
            <div className="audit-history-page">
                <h1>Audit history</h1>
                <p>Who changed what, and when.</p>
                <p className="audit-history-message">Loading audit history...</p>
            </div>
        )
    }

    if (error) {
        return (
            <div className="audit-history-page">
                <h1>Audit history</h1>
                <p>Who changed what, and when.</p>
                <p className="audit-history-error" role="alert">{error}</p>
            </div>
        )
    }

    return (
        <div className="audit-history-page">
            <h1>Audit history</h1>
            <p>Who changed what, and when.</p>

            {/* Filter and search controls */}
            <div className="audit-history-toolbar">

                {/* Filter audit records by user */}
                <select
                    className="audit-history-filter"
                    aria-label="Filter by user"
                    value={selectedUser}
                    onChange={(e) => setSelectedUser(e.target.value)}
                >
                    <option value="Everyone">Everyone</option>
                    {users.map((user) => (
                        <option key={user.id} value={user.id}>{user.name}</option>
                    ))}
                </select>

                {/* Filter audit records by action */}
                <select
                    className="audit-history-filter"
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
                    className="audit-history-filter"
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
                    className="audit-history-search"
                    type="search"
                    placeholder="Search history..."
                    aria-label="Search audit history"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                />

                {/* Clear all filters */}
                <button className="audit-history-clear" type="button" onClick={handleClear}>Clear</button>
            </div>

            {/* Display audit records */}
            <div className="audit-history-table-wrap">
                {filteredLogs.length === 0 ? (
                    <p className="audit-history-empty">No audit records found. Try clearing the filters.</p>
                ) : (
                    <table className="audit-history-table">
                        <thead>
                            <tr>
                                <th className="audit-history-col-when">When</th>
                                <th className="audit-history-col-who">Who</th>
                                <th className="audit-history-col-what">What changed</th>
                            </tr>
                        </thead>
                        <tbody>
                            {paginatedLogs.map((log) => {
                                // Find the user who performed this action.
                                const user = users.find((item) => item.id === log.user_id);
                                const name = user?.name ?? 'Unknown user';
                                return (
                                    <tr key={log.id}>
                                        <td className="audit-history-col-when">{formatDate(log.changed_at)}</td>

                                        <td className="audit-history-col-who">
                                            <div className="audit-history-user">
                                                <span
                                                    className="audit-history-avatar"
                                                    style={{
                                                        backgroundColor: (log.user_id ? avatarColors[log.user_id] : undefined) ?? '#808080',
                                                        color: (() => {
                                                            const hex = ((log.user_id ? avatarColors[log.user_id] : undefined) ?? '#808080').replace('#', '');
                                                            const red = parseInt(hex.substring(0, 2), 16);
                                                            const green = parseInt(hex.substring(2, 4), 16);
                                                            const blue = parseInt(hex.substring(4, 6), 16);

                                                            const brightness = (red * 299 + green * 587 + blue * 114) / 1000;

                                                            return brightness >= 150 ? '#000000' : '#FFFFFF';
                                                        })()
                                                    }}
                                                    aria-hidden="true"
                                                >
                                                    {getInitials(name)}
                                                </span>
                                                <span className="audit-history-user-name">{name}</span>
                                            </div>
                                        </td>

                                        <td className="audit-history-col-what">
                                            <span style={{ whiteSpace: 'pre-line' }}>
                                                {describeLog(log, users)}
                                            </span>
                                            {log.changes &&
                                                !(log.entity === 'task' && (
                                                    log.action === 'created' ||
                                                    log.action === 'deleted' ||
                                                    log.action === 'archived' ||
                                                    log.action === 'restored' ||
                                                    log.action === 'updated' ||
                                                    log.action === 'duplicated'
                                                )) &&
                                                !(log.entity === 'project' && (
                                                    log.action === 'created' ||
                                                    log.action === 'archived' ||
                                                    log.action === 'restored' ||
                                                    log.action === 'updated'
                                                )) &&
                                                !(log.entity === 'tag' && (
                                                    log.action === 'created' ||
                                                    log.action === 'deleted' ||
                                                    log.action === 'updated'
                                                )) &&
                                                !(log.entity === 'team' && (
                                                    log.action === 'created' ||
                                                    log.action === 'deleted' ||
                                                    log.action === 'updated' ||
                                                    log.changes.member
                                                )) &&
                                                !(log.entity === 'import' && log.action === 'created') &&
                                                !(log.entity === 'export' && log.action === 'created') &&
                                                !(log.entity === 'task' && (
                                                    log.action === 'deleted' ||
                                                    log.action === 'archived' ||
                                                    log.action === 'restored'
                                                )) && (
                                                <small className="audit-history-changes">
                                                    {Object.entries(log.changes)
                                                        .map(([field, change]) =>
                                                            `${field}: ${String(change.old ?? 'None')} → ${String(change.new ?? 'None')}`
                                                        )
                                                        .join(', ')}
                                                </small>
                                            )}
                                        </td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                )}
            </div>
            <div className="audit-history-pagination">
                <p className="audit-history-count">
                    Showing {filteredLogs.length === 0 ? 0 : startIndex + 1}–{Math.min(startIndex + pageSize, filteredLogs.length)} of {filteredLogs.length} entries
                </p>
                <div className="audit-history-pagination-buttons">
                    <button
                        type="button"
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
                            inputMode="numeric"
                            aria-label="Go to page"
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
                                    Math.max(totalPages, 1)
                                );

                                setCurrentPage(nextPage);
                            }}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    e.currentTarget.blur();
                                }
                            }}
                        />
                        of {Math.max(totalPages, 1)}
                    </label>
                    <button
                        type="button"
                        disabled={currentPage >= totalPages}
                        onClick={() => setCurrentPage((page) => page + 1)}
                    >
                        Next
                    </button>
                </div>
            </div>
        </div>
    )
}