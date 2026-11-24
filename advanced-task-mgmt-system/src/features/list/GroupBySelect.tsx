import type { TaskGroupBy } from '../../logic/taskGrouping';

interface GroupBySelectProps {
    value: TaskGroupBy;
    onChange: (value: TaskGroupBy) => void;
}

export default function GroupBySelect({ value, onChange }: GroupBySelectProps) {
    return (
        <select
            className="filter-select"
            id="filter-group-by"
            name="filter-group-by"
            aria-label="Group tasks by"
            value={value}
            onChange={(e) => onChange(e.target.value as TaskGroupBy)}
        >
            <option value="none">No grouping</option>
            <option value="section">Group by section</option>
            <option value="status">Group by status</option>
            <option value="priority">Group by priority</option>
            <option value="project">Group by project</option>
            <option value="assignee">Group by assignee</option>
        </select>
    );
}
