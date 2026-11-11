import { useMemo } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/react/daygrid'; // Provides the month-style calendar layout.
import '@fullcalendar/react/skeleton.css';
import { useAppState } from '../../state/StateContext';
import { parseDateOnly } from '../../utils/dateUtils';
import { addDays, isBefore, startOfDay } from 'date-fns';
import '../../styles/CalendarView.css';

export default function CalendarView() {
    // Retrieve tasks and their loading/error states from the shared application state.
    const { tasks, isLoading, error } = useAppState();

    // Convert application tasks into the event format required by FullCalendar.
    // useMemo avoids rebuilding the event list unless the shared tasks change.
    const calendarEvents = useMemo(() => {
        // Get today's date at midnight to compare calendar dates consistently.
        const today = startOfDay(new Date());

        // Set the end of the upcoming deadline window to seven days from today.
        const upcomingDeadline = addDays(today, 7);

        return tasks.flatMap((task) => {
            // Archived tasks are kept in the database but hidden from the active calendar.
            if (task.archived_at !== null) {
                return [];
            }

            // Convert the database date-only string into a local JavaScript Date.
            const dueDate = parseDateOnly(task.due_date);

            // Tasks without valid due dates cannot be displayed on the calendar.
            if (!dueDate) {
                return [];
            }

            // A task is overdue if its due date is before today and it is not completed.
            const isOverdue = task.status !== 'Done' && isBefore(dueDate, today);

            // A task is upcoming if its due date is within the next seven days and it is not completed.
            const isUpcoming =
                task.status !== 'Done' &&
                !isBefore(dueDate, today) &&
                !isBefore(upcomingDeadline, dueDate);

            // Each task becomes one all-day calendar event.
            return [
                {
                    id: task.id,
                    title: task.title,
                    start: dueDate,
                    allDay: true,

                    // Assign a CSS class based on the task's deadline.
                    className: isOverdue
                        ? 'overdue-task'
                        : isUpcoming
                            ? 'upcoming-task'
                            : undefined, // Keep FullCalendar's default colour.

                    // Store the overdue result for later calendar styling.
                    extendedProps: {
                        isOverdue,
                        isUpcoming
                    }
                }
            ]
        });
    }, [tasks]);

    if (isLoading) {
        return <p>Loading calendar tasks...</p>
    }

    if (error) {
        return <p>Unable to load calendar tasks: {error}</p>
    }

    return (
        <div>
            <FullCalendar
                // Register the plugin that provides month and week calendar layouts.
                plugins={[dayGridPlugin]}

                initialView="dayGridMonth"

                // Allow users to switch between month and week layouts.
                headerToolbar={{
                    start: 'prev,next today',
                    center: 'title',
                    end: 'dayGridMonth,dayGridWeek'
                }}

                events={calendarEvents}
                height="auto"
            />
        </div>
    )
}