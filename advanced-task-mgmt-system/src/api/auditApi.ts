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

type TaskAuditContextRow = {
    id: string;
    title: string;
    parent_task_id: string | null;
};

// Retrieve minimal task information for global audit history.
async function getTaskAuditContext(taskId: string) {
    try {
        const taskTitles: string[] = [];
        let currentTaskId: string | null = taskId;

        // Retrieve the task and its parent hierarchy.
        while (currentTaskId) {
            const result: {
                data: TaskAuditContextRow | null;
                error: { message: string } | null;
            } = await supabase
                .from('tasks')
                .select('id, title, parent_task_id')
                .eq('id', currentTaskId)
                .returns<TaskAuditContextRow[]>()
                .maybeSingle();

            const data = result.data;
            const error = result.error;

            if (error || !data) break;

            taskTitles.push(data.title);
            currentTaskId = data.parent_task_id;
        }

        if (taskTitles.length === 0) return null;

        return {
            task_title: taskTitles[0],
            parent_task_title: taskTitles[1] ?? null,
            main_task_title: taskTitles.length > 1
                ? taskTitles[taskTitles.length - 1]
                : null
        };
    } catch {
        // Do not interrupt audit logging if metadata retrieval fails.
        return null;
    }
}

// Record an action performed by the currently logged-in user.
export async function addAuditLog(input: CreateAuditInput): Promise<Audit> {
    const { data: authData, error: authError } = await supabase.auth.getUser();

    if (authError) throw authError;

    const user = authData.user;

    if (!user) {
        throw new Error('You must be logged in to record activity.');
    }

    // Preserve the existing audit changes.
    const auditChanges = { ...(input.changes ?? {}) };

    // Retrieve additional display information for task audit records.
    if (input.entity === 'task') {
        const taskContext = await getTaskAuditContext(input.entityId);

        if (taskContext) {
            auditChanges.task_context = {
                old: null,
                new: taskContext
            };
        }
    }

    const { data, error } = await supabase
        .from('audit_logs')
        .insert({
            user_id: user.id,
            entity: input.entity,
            entity_id: input.entityId,
            action: input.action,
            changes: Object.keys(auditChanges).length > 0 ? auditChanges : null
        })
        .select()
        .single();

    if (error) throw error;

    return data as Audit;
}