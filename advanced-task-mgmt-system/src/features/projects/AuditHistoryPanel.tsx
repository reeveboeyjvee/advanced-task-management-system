import { useEffect, useState } from 'react';
import { getAuditLogs } from '../../api/auditApi';
import { getUsers } from '../../api/userApi';
import type { Audit } from '../../types/audit';
import type { UserProfile } from '../../types/user';

interface AuditHistoryPanelProps {
    entity: Audit['entity'];
    entityId: string;
    refreshKey?: number;
}

export default function AuditHistoryPanel({
    entity,
    entityId,
    refreshKey = 0,
}: AuditHistoryPanelProps) {
    const [logs, setLogs] = useState<Audit[]>([]);
    const [users, setUsers] = useState<UserProfile[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Retrieve activity records and user profiles.
    useEffect(() => {
        let isActive = true;

        async function loadHistory() {
            try {
                setIsLoading(true);
                setError(null);

                const [auditData, userData] = await Promise.all([
                    getAuditLogs(entity, entityId),
                    getUsers(),
                ]);

                if (isActive) {
                    setLogs(auditData);
                    setUsers(userData);
                }
            } catch (err) {
                if (isActive) {
                    setError(
                        err instanceof Error ? err.message : 'Unable to load activity history.',
                    );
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
    }, [entity, entityId, refreshKey]);

    if (isLoading) {
        return <p>Loading activity history...</p>;
    }

    if (error) {
        return <p role="alert">{error}</p>;
    }

    if (logs.length === 0) {
        return <p>No activity recorded yet.</p>;
    }

    return (
        <section>
            <h3>Activity History</h3>
            {logs.map((log) => {
                const user = users.find((item) => item.id === log.user_id);

                return (
                    <article key={log.id}>
                        <p>
                            <strong>{user?.name ?? 'Unknown user'}</strong> {log.action}{' '}
                            {log.entity}
                        </p>

                        <small>{new Date(log.changed_at).toLocaleString()}</small>

                        {log.changes && (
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
                );
            })}
        </section>
    );
}
