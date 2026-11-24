import { supabase } from './supabase';
import type { Project } from '../types/project';
import { addAuditLog } from './auditApi';
import type { AuditChange } from '../types/audit';

// Fields that can be supplied when creating a project.
// Pick selects only the specified fields from your existing `Project` interface.
// When creating a project, the database generates its ID automatically, where users aren't required to provide
// it.
export type CreateProjectInput = Pick<
    Project,
    'name' | 'description' | 'color' | 'start_date' | 'end_date'
> & {
    team_id?: string | null;
};

// Fields that can be changed when updating a project.
// Partial makes the selected fields optional.
export type UpdateProjectInput = Partial<CreateProjectInput>;

// Identify which project fields have changed.
function getProjectChanges(
    previous: Project,
    updates: UpdateProjectInput,
): Record<string, AuditChange> | null {
    const changes: Record<string, AuditChange> = {};

    for (const [key, newValue] of Object.entries(updates)) {
        const oldValue = previous[key as keyof Project];

        if (oldValue !== newValue) {
            changes[key] = {
                old: oldValue,
                new: newValue,
            };
        }
    }

    return Object.keys(changes).length > 0 ? changes : null;
}

// Create a project and record its creation.
export async function createProject(project: CreateProjectInput): Promise<Project> {
    // Retrieve the currently authenticated user.
    const {
        data: { user },
        error: userError,
    } = await supabase.auth.getUser();

    if (userError) throw userError;

    if (!user) {
        throw new Error('You must be logged in to create a project.');
    }

    // Set the owner for personal projects.
    // Team projects use team_id and do not have an individual owner.
    const projectData = {
        ...project,
        owner_id: project.team_id ? null : user.id,
        team_id: project.team_id ?? null,
    };

    const { data, error } = await supabase
        .from('projects')
        .insert(projectData)
        .select('*')
        .single();

    if (error) throw error;

    const createdProject = data as Project;

    await addAuditLog({
        entity: 'project',
        entityId: createdProject.id,
        action: 'created',
        changes: {
            name: {
                old: null,
                new: createdProject.name,
            },
        },
    });

    return createdProject;
}

// Update a project and record its changed fields.
export async function updateProject(
    projectId: string,
    updates: UpdateProjectInput,
): Promise<Project> {
    // Retrieve the original project before updating.
    const { data: previousData, error: previousError } = await supabase
        .from('projects')
        .select('*')
        .eq('id', projectId)
        .single();

    if (previousError) throw previousError;

    const previousProject = previousData as Project;

    // Identify the changed fields.
    const changes = getProjectChanges(previousProject, updates);

    // Preserve the project's original name for its activity history.
    if (changes) {
        changes.entity_name = {
            old: previousProject.name,
            new: previousProject.name,
        };
    }

    const { data, error } = await supabase
        .from('projects')
        .update(updates)
        .eq('id', projectId)
        .select('*')
        .single();

    if (error) throw error;

    const updatedProject = data as Project;

    // Record the update only when something changed.
    if (changes) {
        await addAuditLog({
            entity: 'project',
            entityId: projectId,
            action: 'updated',
            changes: {
                ...changes,
                entity_name: {
                    old: previousProject.name,
                    new: updatedProject.name,
                },
            },
        });
    }

    return updatedProject;
}

// Archive a project and record the activity.
export async function archiveProject(projectId: string): Promise<Project> {
    const { data, error } = await supabase
        .from('projects')
        .update({ archived_at: new Date().toISOString() })
        .eq('id', projectId)
        .is('archived_at', null)
        .select('*')
        .single();

    if (error) throw error;

    const archivedProject = data as Project;

    // Record the archived project's name in its activity history.
    await addAuditLog({
        entity: 'project',
        entityId: projectId,
        action: 'archived',
        changes: {
            name: {
                old: archivedProject.name,
                new: null,
            },
        },
    });

    return archivedProject;
}

// Restore an archived project and record the activity.
export async function restoreProject(projectId: string): Promise<Project> {
    const { data, error } = await supabase
        .from('projects')
        .update({ archived_at: null })
        .eq('id', projectId)
        .not('archived_at', 'is', null)
        .select('*')
        .single();

    if (error) throw error;

    const restoredProject = data as Project;

    // Record the restored project's name in its activity history.
    await addAuditLog({
        entity: 'project',
        entityId: projectId,
        action: 'restored',
        changes: {
            name: {
                old: null,
                new: restoredProject.name,
            },
        },
    });

    return restoredProject;
}
