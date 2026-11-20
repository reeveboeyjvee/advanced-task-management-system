import { supabase } from './supabase';
import type { Team } from '../types/team';
import { addAuditLog } from './auditApi';
import type { AuditChange } from '../types/audit';

// Fields that can be supplied when creating a team.
export type CreateTeamInput = Pick<Team, 'name' | 'description'>;

// Fields that can be changed when updating a team.
export type UpdateTeamInput = Partial<CreateTeamInput>;

// Identify which team fields have changed.
function getTeamChanges(
    previous: Pick<Team, 'name' | 'description'>,
    updated: Pick<Team, 'name' | 'description'>
): Record<string, AuditChange> | null {
    const changes: Record<string, AuditChange> = {};

    if (previous.name !== updated.name) {
        changes.name = {
            old: previous.name,
            new: updated.name
        };
    }

    if (previous.description !== updated.description) {
        changes.description = {
            old: previous.description,
            new: updated.description
        };
    }

    return Object.keys(changes).length > 0 ? changes : null;
}

// Retrieve all active teams.
export async function getTeams(): Promise<Team[]> {
    const { data, error } = await supabase
        .from('teams')
        .select('*')
        .is('deleted_at', null)
        .order('created_at', { ascending: false });

    if (error) throw error;

    return (data ?? []) as Team[];
}

// Retrieve specific teams, including soft-deleted records, for activity history.
export async function getTeamsByIds(teamIds: string[]): Promise<Team[]> {
    if (teamIds.length === 0) return [];

    const { data, error } = await supabase
        .from('teams')
        .select('*')
        .in('id', teamIds);

    if (error) throw error;

    return (data ?? []) as Team[];
}

// Create a new team and record the activity.
export async function createTeam(team: CreateTeamInput): Promise<Team> {
    const { data, error } = await supabase
        .from('teams')
        .insert(team)
        .select('*')
        .single();

    if (error) throw error;

    const createdTeam = data as Team;

    return createdTeam;
}

// Update an existing active team and record the changes.
export async function updateTeam(teamId: string, updates: UpdateTeamInput): Promise<Team> {
    // Retrieve the team before making changes.
    const { data: previousData, error: previousError } = await supabase
        .from('teams')
        .select('name, description')
        .eq('id', teamId)
        .is('deleted_at', null)
        .single();

    if (previousError) throw previousError;

    const previousTeam = previousData as Pick<Team, 'name' | 'description'>;

    const { data, error } = await supabase
        .from('teams')
        .update(updates)
        .eq('id', teamId)
        .is('deleted_at', null)
        .select('*')
        .single();

    if (error) throw error;

    const updatedTeam = data as Team;
    const changes = getTeamChanges(previousTeam, updatedTeam);

    // Preserve the team's original name for its activity history.
    if (changes) {
        changes.entity_name = {
            old: previousTeam.name,
            new: previousTeam.name
        };
    }

    // Record the update only when something actually changed.
    if (changes) {
        await addAuditLog({
            entity: 'team',
            entityId: teamId,
            action: 'updated',
            changes: {
                ...changes,
                entity_name: {
                    old: previousTeam.name,
                    new: updatedTeam.name
                }
            }
        });
    }

    return updatedTeam;
}

// Soft-delete a team and record the activity.
export async function deleteTeam(teamId: string): Promise<Team> {
    // Retrieve the team's members before deleting it.
    const { data: members, error: membersError } = await supabase
        .from('team_members')
        .select('user_id')
        .eq('team_id', teamId);

    if (membersError) throw membersError;

    // Exclude the team creator from the member count.
    const memberCount = (members ?? []).length;

    const { data, error } = await supabase
        .from('teams')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', teamId)
        .is('deleted_at', null)
        .select('*')
        .single();

    if (error) throw error;

    const deletedTeam = data as Team;

    // Record the deletion with the team name and member count.
    await addAuditLog({
        entity: 'team',
        entityId: teamId,
        action: 'deleted',
        changes: {
            name: {
                old: deletedTeam.name,
                new: null
            },
            member_count: {
                old: memberCount,
                new: null
            }
        }
    });

    return deletedTeam;
}

// Record team creation after its members have been added.
export async function recordTeamCreatedAudit(team: Team, memberCount: number): Promise<void> {
    await addAuditLog({
        entity: 'team',
        entityId: team.id,
        action: 'created',
        changes: {
            name: {
                old: null,
                new: team.name
            },
            description: {
                old: null,
                new: team.description
            },
            member_count: {
                old: null,
                new: memberCount
            }
        }
    });
}