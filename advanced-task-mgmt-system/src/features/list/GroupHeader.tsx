interface GroupHeaderProps {
    label: string;
    taskCount: number;
    isCollapsed: boolean;
    onToggle: () => void;
}

// Clickable heading that collapses or expands one group of tasks.
export default function GroupHeader({ label, taskCount, isCollapsed, onToggle }: GroupHeaderProps) {
    return (
        <h2 className="task-section-header">
            <button type="button" aria-expanded={!isCollapsed} onClick={onToggle}>
                {isCollapsed ? '▶' : '▼'}{' '}
                {label} ({taskCount})
            </button>
        </h2>
    )
}