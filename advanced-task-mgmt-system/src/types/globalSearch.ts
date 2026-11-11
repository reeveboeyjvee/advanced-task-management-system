export type GlobalSearchCategory =
    | 'Project'
    | 'Task'
    | 'Subtask'
    | 'Section'
    | 'Tag'
    | 'Comment'
    | 'Checklist'
    | 'User'
    | 'Dependency'
    | 'Notification'
    | 'Activity'
    | 'Page';

export interface GlobalSearchResult {
    id: string;
    category: GlobalSearchCategory;
    title: string;
    description: string | null;
    path: string;
}
