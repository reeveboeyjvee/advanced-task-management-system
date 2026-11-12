type CalendarTaskEventsProps = {
    event: {
        title: string;
    }
    isOverdue: boolean;
    isUpcoming: boolean;
}

export default function CalendarTaskEvents({ event, isOverdue, isUpcoming }: CalendarTaskEventsProps) {

    return (
        <div className={`calendar-task-event ${
            isOverdue ? 'overdue-task' : isUpcoming ? 'upcoming-task' : ''
        }`}>
            <span>{event.title}</span>
        </div>
    ) 
}