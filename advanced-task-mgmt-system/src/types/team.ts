// Matches the columns in public.teams
export interface Team {
    id: string;
    name: string;
    description: string | null;
    created_by: string | null;
    created_at: string;
    deleted_at: string | null;
}
