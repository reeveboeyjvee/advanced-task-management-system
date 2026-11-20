import { useEffect, useState } from 'react';
import { getAuditLogs } from '../../api/auditApi';
import { usePeopleState } from '../../state/StateContext';
import type { Audit } from '../../types/audit';

interface AuditHistoryPanelProps {
    entity: Audit['entity'];
    entityId: string;
    refreshKey?: number;
}

export default function AuditHistoryPanel({ entity, entityId, refreshKey = 0 }: AuditHistoryPanelProps) {
    // Store the activity history retrieved from the database.
    const [logs, setLogs] = useState<Audit[]>([]);

    // Track whether the activity history panel is currently expanded.
    const [isExpanded, setIsExpanded] = useState(false);

    // Track whether the activity history is currently being loaded.
    const [isLoading, setIsLoading] = useState(false);

    // Store an error message if loading the activity history fails.
    const [error, setError] = useState<string | null>(null);

    // Retrieve user profiles and avatar colours for displaying activity details.
    const { users, avatarColors } = usePeopleState();

    // Load activity history only when the panel is expanded.
    // This avoids making unnecessary database requests when the panel is not being viewed.
    useEffect(() => {
        // Skip the database request while the activity history panel is closed.
        if (!isExpanded) return;

        // Track whether this effect is still active to prevent state updates
        // after the component has been closed or its dependencies have changed.
        let isActive = true;

        // Retrieve the activity history for the selected entity.
        async function loadHistory() {
            try {
                // Show the loading state and clear any previous error message.
                setIsLoading(true);
                setError(null);

                // Retrieve the activity records for the selected entity from the database.
                const auditData = await getAuditLogs(entity, entityId);

                // Update the activity history only if this effect is still active.
                if (isActive) {
                    setLogs(auditData);
                }
            } catch (error) {
                // Display the error message only if this effect is still active.
                if (isActive) {
                    setError(error instanceof Error ? error.message : 'Unable to load activity history.');
                }
            } finally {
                // Stop the loading indicator when the request finishes.
                if (isActive) {
                    setIsLoading(false);
                }
            }
        }

        // Start loading the activity history.
        loadHistory();

        // Mark this effect as inactive when the component is closed
        // or when one of its dependencies changes.
        return () => {
            isActive = false;
        };
    }, [entity, entityId, refreshKey, isExpanded]);

    return (
        <section>
            <button
                type="button"
                aria-expanded={isExpanded}
                // Toggle the activity history panel between expanded and collapsed states.
                onClick={() => setIsExpanded((expanded) => !expanded)}
            >
                {isExpanded ? 'Hide Activity History' : 'Show Activity History'}
            </button>

            {isExpanded && (
                <div>
                    <h3>Activity History</h3>

                    {/* Display the appropriate content based on the current loading and data states. */}
                    {isLoading ? (
                        <p>Loading activity history...</p>
                    ) : error ? (
                        <p role="alert">{error}</p>
                    ) : logs.length === 0 ? (
                        <p>No activity recorded yet.</p>
                    ) : (
                        // Display each activity record with the user and changes involved.
                        logs.map((log) => {
                            // Find the user who performed the activity using their user ID.
                            const user = users.find((item) => item.id === log.user_id);

                            return (
                                <article key={log.id}>
                                    <div className="audit-history-entry-user">
                                        <div
                                            className="audit-history-avatar"
                                            style={{
                                                // Use the user's assigned avatar colour, or grey if no colour is available.
                                                backgroundColor: (log.user_id ? avatarColors[log.user_id] : undefined) ?? '#808080',

                                                // Calculate the avatar text colour based on the background brightness
                                                // to keep the initials readable.
                                                color: (() => {
                                                    // Remove the '#' character before converting the hexadecimal colour.
                                                    const hex = ((log.user_id ? avatarColors[log.user_id] : undefined) ?? '#808080').replace('#', '');

                                                    // Extract the red, green, and blue values from the hexadecimal colour.
                                                    const red = parseInt(hex.substring(0, 2), 16);
                                                    const green = parseInt(hex.substring(2, 4), 16);
                                                    const blue = parseInt(hex.substring(4, 6), 16);

                                                    // Calculate the perceived brightness using the RGB values.
                                                    // Green contributes more to perceived brightness than red and blue.
                                                    const brightness = (red * 299 + green * 587 + blue * 114) / 1000;

                                                    // Use black text on bright backgrounds and white text on dark backgrounds.
                                                    return brightness >= 150 ? '#000000' : '#FFFFFF';
                                                })()
                                            }}
                                        >
                                            {/* Generate up to two initials from the user's name for the avatar. */}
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

                                            {/* Display the task title for delete, archive, and restore activities. */}
                                            {(log.action === 'deleted' || log.action === 'archived' || log.action === 'restored') && log.changes?.title && (
                                                <>: {String(
                                                    log.action === 'deleted'
                                                        ? log.changes.title.old ?? 'Untitled task'
                                                        : log.changes.title.new ?? 'Untitled task'
                                                )}</>
                                            )}
                                        </p>
                                    </div>

                                    {/* Display when the activity was recorded. */}
                                    <small>{new Date(log.changed_at).toLocaleString()}</small>

                                    {/* Display the field changes for activities other than delete, archive, and restore. */}
                                    {log.changes && !(log.action === 'deleted' || log.action === 'archived' || log.action === 'restored') && (
                                        <ul>
                                            {/* List each changed field with its previous and updated values. */}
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