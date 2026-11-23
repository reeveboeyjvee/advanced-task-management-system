import { useRef } from 'react';

interface TaskSearchBarProps {
    value: string;
    onChange: (value: string) => void;
}

// Full-width search field for filtering tasks by title or description.
export default function TaskSearchBar({ value, onChange }: TaskSearchBarProps) {
    const inputRef = useRef<HTMLInputElement>(null);

    return (
        <div className="task-search-bar" role="search">
            <input
                ref={inputRef}
                type="search"
                className="task-search-input"
                id="task-search"
                name="task-search"
                placeholder="Search by task title or description"
                aria-label="Search tasks by title or description"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                onKeyDown={(e) => {
                    // Escape clears the search, like most search fields.
                    if (e.key === 'Escape' && value) onChange('');
                }}
            />
        </div>
    );
}
