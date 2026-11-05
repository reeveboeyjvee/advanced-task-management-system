import { supabase } from "./supabase";
import type { Project } from "../types/project";

// Fields that can be supplied when creating a project.
// Pick selects only the specified fields from your existing `Project` interface.
// When creating a project, the database generates its ID automatically, where users aren't required to provide
// it.
export type CreateProjectInput = Pick<Project, "name" | "description" | "color" | "start_date" | "end_date">

// Fields that can be changed when updating a project.
// Partial makes the selected fields optional.
export type UpdateProjectInput = Partial<CreateProjectInput>

// Create a new project in Supabase.
export async function createProject(project: CreateProjectInput): Promise<Project> {
    const { data, error } = await supabase
        .from("projects")
        .insert(project) // saves a new project record.
        .select("*") // returns the inserted project record.
        .single(); // expects one returned project record.
    // Handle database errors
    if (error) throw error;
    // Return the newly created project.
    return data as Project;
}

// Update an existing project using its ID.
export async function updateProject(projectId: string, updates: UpdateProjectInput): Promise<Project> {
    const { data, error } = await supabase
        .from("projects")
        .update(updates)
        .eq("id", projectId) // ensures to update the project matching the supplied ID.
        .select("*")
        .single();
    // Handle database errors.
    if (error) throw error;
    // Return the updated project information.
    return data as Project;
}

// Archive an existing project using its ID.
export async function archiveProject(projectId: string): Promise<Project> {
    const { data, error } = await supabase
        .from("projects")
        .update({ archived_at: new Date().toISOString() })
        .eq("id", projectId)
        .is("archived_at", null)
        .select("*")
        .single();

    // Handle database errors.
    if (error) throw error;
    return data as Project;
}

// Restore an archived project using its ID.
export async function restoreProject(projectId: string): Promise<Project> {
    const { data, error } = await supabase
        .from("projects")
        .update({ archived_at: null })
        .eq("id", projectId)
        .not("archived_at", "is", null)
        .select("*")
        .single();

    // Handle database errors.
    if (error) throw error;
    return data as Project;
}