import { supabase } from './supabase';
import type { Audit, CreateAuditInput } from '../types/audit';

// Retrieve all activity history accessible to the currently logged-in user.
export async function getAllAuditLogs(): Promise<Audit[]> {
    const { data, error } = await supabase
        .from('audit_logs')
        .select('*')
        .order('changed_at', { ascending: false });

    if (error) throw error;

    return (data ?? []) as Audit[];
}


// Retrieve activity history for a specific entity.
export async function getAuditLogs(entity: Audit['entity'], entityId: string): Promise<Audit[]> {
    // Retrieve activity history for the selected task and its subtasks.
    if (entity === 'task') {
        const taskIds = new Set<string>([entityId]);
        let parentIds = [entityId];

        // Retrieve subtasks recursively until no more descendants are found.
        while (parentIds.length > 0) {
            const { data, error } = await supabase
                .from('tasks')
                .select('id, parent_task_id')
                .in('parent_task_id', parentIds);

            if (error) throw error;

            const nextParentIds: string[] = [];

            for (const task of data ?? []) {
                if (!taskIds.has(task.id)) {
                    taskIds.add(task.id);
                    nextParentIds.push(task.id);
                }
            }

            parentIds = nextParentIds;
        }

        // Retrieve activity history belonging to the selected task and its subtasks.
        const { data, error } = await supabase
            .from('audit_logs')
            .select('*')
            .eq('entity', 'task')
            .in('entity_id', [...taskIds])
            .order('changed_at', { ascending: false });

        if (error) throw error;

        return (data ?? []) as Audit[];
    }

    const { data, error } = await supabase
        .from('audit_logs')
        .select('*')
        .eq('entity', entity)
        .eq('entity_id', entityId)
        .order('changed_at', { ascending: false });

    if (error) throw error;

    return (data ?? []) as Audit[];
}

// Record an action performed by the currently logged-in user.
export async function addAuditLog(input: CreateAuditInput): Promise<Audit> {
    const { data: authData, error: authError } = await supabase.auth.getUser();

    if (authError) throw authError;

    const user = authData.user;

    if (!user) {
        throw new Error('You must be logged in to record activity.');
    }

    const { data, error } = await supabase
        .from('audit_logs')
        .insert({
            user_id: user.id,
            entity: input.entity,
            entity_id: input.entityId,
            action: input.action,
            changes: input.changes ?? null
        })
        .select()
        .single();

    if (error) throw error;

    return data as Audit;
}