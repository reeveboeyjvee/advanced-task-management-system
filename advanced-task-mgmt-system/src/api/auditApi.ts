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

// Retrieve activity history for a specific task or project.
export async function getAuditLogs(entity: Audit['entity'], entityId: string): Promise<Audit[]> {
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
            changes: input.changes ?? null,
        })
        .select()
        .single();

    if (error) throw error;

    return data as Audit;
}
