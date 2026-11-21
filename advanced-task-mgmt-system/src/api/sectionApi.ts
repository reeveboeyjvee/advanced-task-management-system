import { supabase } from './supabase';
import { addAuditLog } from './auditApi';
import type { Section } from '../types/section';

// Fields required when creating a section
export type CreateSectionInput = Pick<Section, 'project_id' | 'name'> & Partial<Pick<Section, 'position'>>;

// Fields that can be updated after a section is created
export type UpdateSectionInput = Partial<Pick<Section, 'name' | 'position'>>;

// Retrieve the project name for section activity history.
async function getProjectName(projectId: string): Promise<string> {
    const { data, error } = await supabase
        .from('projects')
        .select('name')
        .eq('id', projectId)
        .single();

    if (error) throw error;

    return data.name;
}

// Retrieve all sections and sort them by project and display position
export async function getSections(): Promise<Section[]> {
    const { data, error } = await supabase
        .from('sections')
        .select('*')
        .order('project_id', { ascending: true })
        .order('position', { ascending: true });

    if (error) throw error;
    return (data ?? []) as Section[];
}


// Create a section and record it as a project update.
export async function createSection(
    section: CreateSectionInput,
    options: { recordAudit?: boolean } = {}
): Promise<Section> {
    const { data, error } = await supabase
        .from('sections')
        .insert(section)
        .select('*')
        .single();

    if (error) throw error;

    const createdSection = data as Section;

    if (options.recordAudit !== false) {
        const projectName = await getProjectName(createdSection.project_id);

        await addAuditLog({
            entity: 'project',
            entityId: createdSection.project_id,
            action: 'updated',
            changes: {
                entity_name: {
                    old: projectName,
                    new: projectName
                },
                section_added: {
                    old: null,
                    new: createdSection.name
                }
            }
        });
    }

    return createdSection;
}

// Update a section and record its name change as a project update.
export async function updateSection(sectionId: string, updates: UpdateSectionInput): Promise<Section> {
    const { data: previousData, error: previousError } = await supabase
        .from('sections')
        .select('*')
        .eq('id', sectionId)
        .single();

    if (previousError) throw previousError;

    const previousSection = previousData as Section;

    const { data, error } = await supabase
        .from('sections')
        .update(updates)
        .eq('id', sectionId)
        .select('*')
        .single();

    if (error) throw error;

    const updatedSection = data as Section;

    // Only record an audit entry when the section name changes.
    if (previousSection.name !== updatedSection.name) {
        const projectName = await getProjectName(previousSection.project_id);

        await addAuditLog({
            entity: 'project',
            entityId: previousSection.project_id,
            action: 'updated',
            changes: {
                entity_name: {
                    old: projectName,
                    new: projectName
                },
                section_name: {
                    old: previousSection.name,
                    new: updatedSection.name
                }
            }
        });
    }

    return updatedSection;
}

// Delete a section and record its removal as a project update.
export async function deleteSection(sectionId: string): Promise<void> {
    const { data: previousData, error: previousError } = await supabase
        .from('sections')
        .select('*')
        .eq('id', sectionId)
        .single();

    if (previousError) throw previousError;

    const previousSection = previousData as Section;
    const projectName = await getProjectName(previousSection.project_id);

    const { error } = await supabase
        .from('sections')
        .delete()
        .eq('id', sectionId);

    if (error) throw error;

    await addAuditLog({
        entity: 'project',
        entityId: previousSection.project_id,
        action: 'updated',
        changes: {
            entity_name: {
                old: projectName,
                new: projectName
            },
            section_removed: {
                old: previousSection.name,
                new: null
            }
        }
    });
}