import type { TaskDateField, TaskDatePreset } from '../logic/taskFilters';
import type { TaskSortField, SortDirection } from '../logic/taskSorting';
import type { TaskGroupBy } from '../logic/taskGrouping';

// Stores the current filters, sorting and grouping preferences.
export interface SavedViewConfiguration {
    filters: {
        searchText: string;
        selectedProjectId: string;
        selectedStatus: string;
        selectedPriority: string;
        selectedAssigneeId: string;
        selectedTagId: string;
        selectedDateField: TaskDateField;
        selectedDatePreset: TaskDatePreset;
        dateFrom: string;
        dateTo: string;
    };

    sorting: {
        sortField: TaskSortField;
        sortDirection: SortDirection;
    };

    grouping: {
        groupBy: TaskGroupBy;
    };

    layout: {
        viewType: 'list' | 'board' | 'calendar' | 'timeline';
    };
}

// Represents one saved view from Supabase.
export interface SavedView {
    id: string;
    user_id: string;
    project_id: string | null;
    name: string;
    view_type: string;
    configuration: SavedViewConfiguration;
    created_at: string;
    updated_at: string;
}
