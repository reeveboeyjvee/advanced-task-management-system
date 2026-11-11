// Define the structure of an individual checklist item.
export interface ChecklistItem {
    id: string;
    task_id: string;
    parent_item_id: string | null;
    text: string;
    is_completed: boolean;
    position: number;
}
