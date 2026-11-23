// Matches the columns in public.projects
export interface Project {
    id: string;
    name: string;
    description: string | null;
    color: string | null;
    start_date: string | null;
    end_date: string | null;    
    owner_id: string | null;
    team_id: string | null;
    archived_at: string | null;
}