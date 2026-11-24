import type { TaskDatePreset } from '../../logic/taskFilters';
import type { TaskGroupBy } from '../../logic/taskGrouping';
import type { Tag } from '../../types/tag';
import GroupBySelect from './GroupBySelect';

interface NamedOption {
    id: string;
    name: string;
}

interface FilterBarProps {
    status: string;
    onStatusChange: (value: string) => void;
    priority: string;
    onPriorityChange: (value: string) => void;
    projectId: string;
    onProjectChange: (value: string) => void;
    projects: NamedOption[];
    assigneeId: string;
    onAssigneeChange: (value: string) => void;
    users: NamedOption[];
    isLoadingUsers: boolean;
    tagId: string;
    onTagChange: (value: string) => void;
    tags: Tag[];
    isLoadingTags: boolean;
    tagLoadError: string | null;
    datePreset: TaskDatePreset;
    onDatePresetChange: (value: TaskDatePreset) => void;
    dateFrom: string;
    onDateFromChange: (value: string) => void;
    dateTo: string;
    onDateToChange: (value: string) => void;
    groupBy: TaskGroupBy;
    onGroupByChange: (value: TaskGroupBy) => void;
    onClear: () => void;
}

export default function FilterBar(props: FilterBarProps) {
    return (
        <div className="filter-bar" role="group" aria-label="Task filters">
            <select
                className="filter-select"
                id="filter-status"
                name="filter-status"
                aria-label="Filter tasks by status"
                value={props.status}
                onChange={(e) => props.onStatusChange(e.target.value)}
            >
                <option value="all">All statuses</option>
                <option value="Backlog">Backlog</option>
                <option value="To Do">To Do</option>
                <option value="In Progress">In Progress</option>
                <option value="In Review">In Review</option>
                <option value="Done">Done</option>
            </select>
            <select
                className="filter-select"
                id="filter-priority"
                name="filter-priority"
                aria-label="Filter tasks by priority"
                value={props.priority}
                onChange={(e) => props.onPriorityChange(e.target.value)}
            >
                <option value="all">All priorities</option>
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
            </select>
            <select
                className="filter-select"
                id="filter-project"
                name="filter-project"
                aria-label="Filter tasks by project"
                value={props.projectId}
                onChange={(e) => props.onProjectChange(e.target.value)}
            >
                <option value="all">All projects</option>
                <option value="no-project">No project</option>
                {props.projects.map((project) => (
                    <option key={project.id} value={project.id}>
                        {project.name}
                    </option>
                ))}
            </select>
            <select
                className="filter-select"
                id="filter-assignee"
                name="filter-assignee"
                aria-label="Filter tasks by assignee"
                value={props.assigneeId}
                onChange={(e) => props.onAssigneeChange(e.target.value)}
                disabled={props.isLoadingUsers}
            >
                <option value="all">All assignees</option>
                <option value="unassigned">Unassigned</option>
                {props.users.map((user) => (
                    <option key={user.id} value={user.id}>
                        {user.name}
                    </option>
                ))}
            </select>
            <select
                className="filter-select"
                id="filter-tag"
                name="filter-tag"
                aria-label="Filter tasks by tag"
                value={props.tagId}
                onChange={(e) => props.onTagChange(e.target.value)}
                disabled={props.isLoadingTags}
            >
                {/* An empty value means no tag filter is applied. */}
                <option value="">All tags</option>
                {!props.isLoadingTags && props.tagLoadError && (
                    <option disabled>Tags unavailable</option>
                )}
                {[...props.tags]
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map((tag) => (
                        <option key={tag.id} value={tag.id}>
                            {tag.name}
                        </option>
                    ))}
            </select>
            <select
                className="filter-select"
                id="filter-date-preset"
                name="filter-date-preset"
                aria-label="Filter by due date"
                value={props.datePreset}
                onChange={(e) => props.onDatePresetChange(e.target.value as TaskDatePreset)}
            >
                <option value="all">Any due date</option>
                <option value="overdue">Overdue</option>
                <option value="today">Due today</option>
                <option value="upcoming">Upcoming</option>
                <option value="no-date">No due date</option>
                <option value="custom">Custom range</option>
            </select>
            {/* Custom range inputs stay in the same row. */}
            {props.datePreset === 'custom' && (
                <>
                    <input
                        type="date"
                        className="filter-date-input"
                        id="filter-date-from"
                        name="filter-date-from"
                        aria-label="Due date from"
                        value={props.dateFrom}
                        onChange={(e) => props.onDateFromChange(e.target.value)}
                    />
                    <input
                        type="date"
                        className="filter-date-input"
                        id="filter-date-to"
                        name="filter-date-to"
                        aria-label="Due date to"
                        value={props.dateTo}
                        min={props.dateFrom || undefined}
                        onChange={(e) => props.onDateToChange(e.target.value)}
                    />
                </>
            )}
            <div className="filter-bar-end">
                <GroupBySelect value={props.groupBy} onChange={props.onGroupByChange} />
                <button type="button" className="filter-clear-button" onClick={props.onClear}>
                    Clear filters
                </button>
            </div>
        </div>
    );
}
