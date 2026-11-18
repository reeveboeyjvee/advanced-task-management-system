import { useEffect, useState } from 'react';
import { getAuditLogs } from '../../api/auditApi';
import { getUsers } from '../../api/userApi';
import type { Audit } from '../../types/audit';
import type { UserListItem } from '../../types/user';
import { useAppState } from '../../state/StateContext';

interface AuditHistoryPanelProps {
    entity: Audit['entity'];
    entityId: string;
    refreshKey?: number;
}

export default function AuditHistoryPanel({ entity, entityId, refreshKey = 0 }: AuditHistoryPanelProps) {
    const [logs, setLogs] = useState<Audit[]>([]);
    const [users, setUsers] = useState<UserListItem[]>([]);
    const [isExpanded, setIsExpanded] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const { avatarColors } = useAppState();

    // Load activity only when requested, not for every project as the page opens.
    useEffect(() => {
        if (!isExpanded) return;

        let isActive = true;

        async function loadHistory() {
            try {
                setIsLoading(true);
                setError(null);

                const [auditData, userData] = await Promise.all([
                    getAuditLogs(entity, entityId),
                    getUsers()
                ]);

                if (isActive) {
                    setLogs(auditData);
                    setUsers(userData);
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
        <section>
            <button
                type="button"
                aria-expanded={isExpanded}
                onClick={() => setIsExpanded((expanded) => !expanded)}
            >
                {isExpanded ? 'Hide Activity History' : 'Show Activity History'}
            </button>
            {isExpanded && (
                <div>
                    <h3>Activity History</h3>
                    {isLoading ? (
                        <p>Loading activity history...</p>
                    ) : error ? (
                        <p role="alert">{error}</p>
                    ) : logs.length === 0 ? (
                        <p>No activity recorded yet.</p>
                    ) : (
                        logs.map((log) => {
                            const user = users.find((item) => item.id === log.user_id);

                            return (
                                <article key={log.id}>
                                    <div className="audit-history-entry-user">
                                        <div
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
                                        >
                                            {(user?.name ?? 'Unknown user')
                                                .split(' ')
                                                .map((part) => part[0])
                                                .join('')
                                                .slice(0, 2)
                                                .toUpperCase()}
                                        </div>

                                        <p>
                                            <strong>{user?.name ?? 'Unknown user'}</strong> {log.action}{' '}
                                            {log.entity}
                                            {(log.action === 'deleted' || log.action === 'archived' || log.action === 'restored') && log.changes?.title && (
                                                <>: {String(
                                                    log.action === 'deleted'
                                                        ? log.changes.title.old ?? 'Untitled task'
                                                        : log.changes.title.new ?? 'Untitled task'
                                                )}</>
                                            )}
                                        </p>
                                    </div>

                                    <small>{new Date(log.changed_at).toLocaleString()}</small>

                                    {log.changes && !(log.action === 'deleted' || log.action === 'archived' || log.action === 'restored') && (
                                        <ul>
                                            {Object.entries(log.changes).map(([field, change]) => (
                                                <li key={field}>
                                                    {field}: {String(change.old ?? 'None')}
                                                    {' → '}
                                                    {String(change.new ?? 'None')}
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </article>
                            )
                        })
                    )}
                </div>
            )}
        </section>
    )
}