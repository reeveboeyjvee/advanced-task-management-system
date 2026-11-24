// Define the types of records that can have activity history.
export type AuditEntity = 'task' | 'project' | 'section' | 'tag' | 'team' | 'import' | 'export';

// Define the actions recorded in the activity history.
export type AuditAction =
    'created' | 'updated' | 'deleted' | 'archived' | 'restored' | 'duplicated';

// Describe the previous and new values of a changed field.
export interface AuditChange {
    old: unknown;
    new: unknown;
}

// Define the structure of an audit log record.
export interface Audit {
    id: string;
    user_id: string | null;
    entity: AuditEntity;
    entity_id: string;
    action: AuditAction;
    changes: Record<string, AuditChange> | null;
    changed_at: string;
}

// Define the information needed to create an audit log.
export interface CreateAuditInput {
    entity: AuditEntity;
    entityId: string;
    action: AuditAction;
    changes?: Record<string, AuditChange> | null;
}
