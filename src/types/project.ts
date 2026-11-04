// Matches the columns in public.projects.
export interface Project {
    id: string;
    name: string;
    description: string | null;
    color: string | null;
    start_date: string | null;
    end_date: string | null;
    archived_at: string | null;
}