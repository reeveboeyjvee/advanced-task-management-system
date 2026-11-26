interface CalendarTaskEventsProps {
    // The task title displayed inside the calendar event.
    title: string;

    // The colour assigned to the task's project.
    // A null value means the task does not have an available project colour.
    projectColor: string | null;

    // Indicates whether the task's due date has already passed
    // and the task has not been completed.
    isOverdue: boolean;

    // Indicates whether the task is due within the upcoming seven-day period.
    isUpcoming: boolean;
}

// Render the custom appearance of a task inside the calendar.
// The component receives its display information through props.
export default function CalendarTaskEvents({
    title,
    projectColor,
    isOverdue,
    isUpcoming,
}: CalendarTaskEventsProps) {
    return (
        <div
            // Apply the base event styling and the appropriate deadline status class.
            // Overdue styling takes priority when both conditions could apply.
            className={`calendar-task-event ${
                isOverdue ? 'overdue-task' : isUpcoming ? 'upcoming-task' : ''
            }`}

            // Pass the project's colour to the CSS custom property.
            // If no project colour is available, use the calendar's default accent colour.
            // The type assertion allows the custom CSS property to be used in React's style object.
            style={
                {
                    '--project-color': projectColor || 'var(--cal-accent)',
                } as React.CSSProperties
            }

            // Set the task title as the element's tooltip text.
            // This allows the full title to be viewed when the user hovers over the event.
            title={title}
        >
            {/* Display the task title inside the calendar event. */}
            <span>{title}</span>
        </div>
    );
}
