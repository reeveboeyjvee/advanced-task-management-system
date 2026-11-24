interface CalendarTaskEventsProps {
    title: string;
    projectColor: string | null;
    isOverdue: boolean;
    isUpcoming: boolean;
}

export default function CalendarTaskEvents({
    title,
    projectColor,
    isOverdue,
    isUpcoming,
}: CalendarTaskEventsProps) {
    return (
        <div
            className={`calendar-task-event ${
                isOverdue ? 'overdue-task' : isUpcoming ? 'upcoming-task' : ''
            }`}
            style={
                {
                    '--project-color': projectColor || 'var(--cal-accent)',
                } as React.CSSProperties
            }
            title={title}
        >
            <span>{title}</span>
        </div>
    );
}
