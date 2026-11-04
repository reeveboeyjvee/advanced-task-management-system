import { supabase } from "./supabase"
import type { Section } from '../types/section'

// Fields required when creating a section
export type CreateSectionInput = Pick<Section, "project_id" | "name"> & Partial<Pick<Section,"position">>

// Fields that can be updated after a section is created
export type UpdateSectionInput = Partial<Pick<Section, "name" | "position">>

// Retrieve all sections and sort them by project and display position
export async function getSections(): Promise<Section[]> {
    const { data, error } = await supabase
        .from("sections")
        .select("*")
        .order("project_id", { ascending: true })
        .order("position", { ascending: true });

    if (error) throw error;
    return (data ?? []) as Section[];
}

// Create a section under the selected project
export async function createSection(section: CreateSectionInput): Promise<Section> {
    const { data, error } = await supabase
        .from("sections")
        .insert(section)
        .select("*")
        .single();

    if (error) throw error;
    return data as Section;
}

// Update a section using its ID
export async function updateSection(sectionId: string, updates: UpdateSectionInput): Promise<Section> {
    const { data, error } = await supabase
        .from("sections")
        .update(updates)
        .eq("id", sectionId)
        .select("*")
        .single();
    
    if (error) throw error;
    return data as Section;
}

// Delete a section using its ID
export async function deleteSection(sectionId: string): Promise<void> {
    const { error } = await supabase
        .from("sections")
        .delete()
        .eq("id", sectionId);

    if (error) throw error;
}