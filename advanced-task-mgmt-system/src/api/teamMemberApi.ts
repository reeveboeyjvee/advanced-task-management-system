import { supabase } from './supabase';
import type { UserListItem } from '../types/user';
import { addAuditLog } from './auditApi';
import type { AuditChange } from '../types/audit';

// Retrieve all users who belong to a specific team, including the team creator.
export async function getTeamMembers(teamId: string): Promise<UserListItem[]> {
    const { data: team, error: teamError } = await supabase
        .from('teams')
        .select('created_by')
        .eq('id', teamId)
        .is('deleted_at', null)
        .single();

    if (teamError) throw teamError;

    const { data, error } = await supabase
        .from('team_members')
        .select('users (id, name, email)')
        .eq('team_id', teamId);

    if (error) throw error;

    const members = data.map((member) => member.users as unknown as UserListItem);

    // Include the team creator if they are not already in the member list.
    if (team.created_by && !members.some((member) => member.id === team.created_by)) {
        const { data: creator, error: creatorError } = await supabase
            .from('users')
            .select('id, name, email')
            .eq('id', team.created_by)
            .single();

        if (creatorError) throw creatorError;

        members.push(creator as UserListItem);
    }

    return members;
}

// Add an existing user to a team.
export async function addTeamMember(teamId: string, userId: string): Promise<void> {
    const { error } = await supabase.from('team_members').insert({
        team_id: teamId,
        user_id: userId,
    });

    if (error) throw error;

    // Record the member added to the team.
    const changes: Record<string, AuditChange> = {
        member: {
            old: null,
            new: userId,
        },
    };

    await addAuditLog({
        entity: 'team',
        entityId: teamId,
        action: 'updated',
        changes,
    });
}

// Add multiple users to a team and record them in one audit entry.
export async function addTeamMembers(
    teamId: string,
    members: UserListItem[],
    teamName: string,
    recordAudit: boolean = true,
): Promise<void> {
    if (members.length === 0) return;

    const { error } = await supabase.from('team_members').insert(
        members.map((member) => ({
            team_id: teamId,
            user_id: member.id,
        })),
    );

    if (error) throw error;

    if (recordAudit) {
        // Keep your existing addAuditLog() call here.
        // Record all added member names together.
        await addAuditLog({
            entity: 'team',
            entityId: teamId,
            action: 'updated',
            changes: {
                members_added: {
                    old: null,
                    new: {
                        names: members.map((member) => member.name),
                        team_name: teamName,
                    },
                },
            },
        });
    }
}

// Remove a user from a team.
export async function removeTeamMember(teamId: string, userId: string): Promise<void> {
    const { data, error } = await supabase
        .from('team_members')
        .delete()
        .eq('team_id', teamId)
        .eq('user_id', userId)
        .select('user_id');

    if (error) throw error;

    // Record the removal only if a membership was actually deleted.
    if (data && data.length > 0) {
        const changes: Record<string, AuditChange> = {
            member: {
                old: userId,
                new: null,
            },
        };

        await addAuditLog({
            entity: 'team',
            entityId: teamId,
            action: 'updated',
            changes,
        });
    }
}

// Remove multiple users from a team and record them in one audit entry.
export async function removeTeamMembers(
    teamId: string,
    members: UserListItem[],
    teamName: string,
): Promise<void> {
    if (members.length === 0) return;

    const { data, error } = await supabase
        .from('team_members')
        .delete()
        .eq('team_id', teamId)
        .in(
            'user_id',
            members.map((member) => member.id),
        )
        .select('user_id');

    if (error) throw error;

    // Record only the members who were actually removed.
    if (data && data.length > 0) {
        const removedIds = data.map((member) => member.user_id);

        const removedNames = members
            .filter((member) => removedIds.includes(member.id))
            .map((member) => member.name);

        await addAuditLog({
            entity: 'team',
            entityId: teamId,
            action: 'updated',
            changes: {
                members_removed: {
                    old: null,
                    new: {
                        names: removedNames,
                        team_name: teamName,
                    },
                },
            },
        });
    }
}
