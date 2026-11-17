import { useEffect, useState } from 'react';
import { getAllAuditLogs } from '../api/auditApi';
import { getUsers } from '../api/userApi';
import type { Audit } from '../types/audit';
import type { UserProfile } from '../types/user';
import '../styles/AuditHistory.css';

// Avatar colours (white initials stay readable on all of them).
const AVATAR_COLORS = ['#3b7a96', '#c2562a', '#8e44ad', '#2e7d5b', '#b8860b', '#5b5fc7'];

// Get initials such as "Reeve Boey" -> "RB".
function getInitials(name: string) {
    return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join('');
}

// Pick a stable colour for each user based on their name.
function getAvatarColor(name: string) {
    let hash = 0;
    for (const char of name) {
        hash = (hash * 31 + char.charCodeAt(0)) % AVATAR_COLORS.length;
    }
    return AVATAR_COLORS[hash];
}

// Format the date like "17 Nov 2026, 12:30".
function formatDate(value: string) {
    return new Date(value).toLocaleString('en-GB', {
        timeZone: 'Asia/Kuala_Lumpur',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
    });
}

// Turn an audit record into a readable sentence.
function describeLog(log: Audit) {
    const entity = log.entity.charAt(0).toUpperCase() + log.entity.slice(1);

    if (log.entity === 'task' && (
        log.action === 'deleted' ||
        log.action === 'archived' ||
        log.action === 'restored'
    )) {
        const title = log.action === 'deleted' ? log.changes?.title?.old : log.changes?.title?.new;
        return `${entity} was ${log.action}: ${String(title ?? 'Untitled task')}`;
    }

    return `${entity} was ${log.action}`;
}

export default function AuditHistoryPage() {
    const [logs, setLogs] = useState<Audit[]>([]);
    const [users, setUsers] = useState<UserProfile[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Store the selected filters.
    const [selectedUser, setSelectedUser] = useState('Everyone');
    const [selectedAction, setSelectedAction] = useState('All Changes');
    const [selectedEntity, setSelectedEntity] = useState('All Entities');

    // Store the audit history search text.
    const [searchQuery, setSearchQuery] = useState('');

    // Load all audit records and user information when the page opens.
    useEffect(() => {
        let isActive = true;

        async function loadAuditHistory() {
            try {
                setIsLoading(true);
                setError(null);

                const [auditData, userData] = await Promise.all([
                    getAllAuditLogs(),
                    getUsers()
                ]);

                if (isActive) {
                    setLogs(auditData);
                    setUsers(userData);
                }
            } catch (error) {
                if (isActive) {
                    setError(error instanceof Error ? error.message : 'Unable to load audit history.');
                }
            } finally {
                if (isActive) {
                    setIsLoading(false);
                }
            }
        }

        loadAuditHistory();

        // Prevent state updates if the page is closed before loading finishes.
        return () => {
            isActive = false;
        };
    }, []);

    // Filter audit records based on the selected filters and search text.
    const filteredLogs = logs.filter((log) => {
        const matchesUser = selectedUser === 'Everyone' || log.user_id === selectedUser;
        const matchesAction = selectedAction === 'All Changes' || log.action === selectedAction;
        const matchesEntity = selectedEntity === 'All Entities' || log.entity === selectedEntity;

        // Search through the action, entity, user name, and entity ID.
        const user = users.find((item) => item.id === log.user_id);
        const searchText = searchQuery.toLowerCase();

        const matchesSearch =
            `${user?.name ?? 'Unknown user'} ${log.action} ${log.entity} ${log.entity_id}`
                .toLowerCase()
                .includes(searchText);

        return matchesUser && matchesAction && matchesEntity && matchesSearch;
    });

    // Reset all filters and the search text.
    function handleClear() {
        setSelectedUser('Everyone');
        setSelectedAction('All Changes');
        setSelectedEntity('All Entities');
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
                    <option value="created">Created</option>
                    <option value="updated">Updated</option>
                    <option value="deleted">Deleted</option>
                    <option value="archived">Archived</option>
                    <option value="restored">Restored</option>
                    <option value="duplicated">Duplicated</option>
                </select>

                {/* Filter audit records by entity */}
                <select
                    className="audit-history-filter"
                    aria-label="Filter by type"
                    value={selectedEntity}
                    onChange={(e) => setSelectedEntity(e.target.value)}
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
                            {filteredLogs.map((log) => {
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
                                                    style={{ background: getAvatarColor(name) }}
                                                    aria-hidden="true"
                                                >
                                                    {getInitials(name)}
                                                </span>
                                                <span className="audit-history-user-name">{name}</span>
                                            </div>
                                        </td>

                                        <td className="audit-history-col-what">
                                            {describeLog(log)}

                                            {log.changes && !(log.entity === 'task' && (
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
            <p className="audit-history-count">Showing {filteredLogs.length} of {logs.length} entries</p>
        </div>
    )
}