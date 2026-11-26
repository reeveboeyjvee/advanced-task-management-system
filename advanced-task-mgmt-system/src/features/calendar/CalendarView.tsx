import { useMemo, useState, useEffect } from 'react';
import FullCalendar, {
    useCalendarController,
    type EventClickInfo,
    type EventDropInfo,
} from '@fullcalendar/react';
import { useSearchParams } from 'react-router';
import dayGridPlugin from '@fullcalendar/react/daygrid'; // Adds the month and week calendar grid layouts.
import '@fullcalendar/react/skeleton.css'; // Applies the basic structural styles required by FullCalendar.
import interactionPlugin from '@fullcalendar/react/interaction'; // Enables user interactions such as clicking and dragging calendar events.
import { useTaskState, useProjectState, useAppStatus } from '../../state/StateContext'; // Retrieves shared task, project and application loading states.
import { parseDateOnly, parseUtcDateTime, dateInputToUtcTimestamp } from '../../utils/dateUtils'; // Provides consistent date parsing and timezone conversion functions.
import { updateTask } from '../../api/taskApi'; // Sends task updates to the database through the task API.
import { addDays, isBefore, startOfDay, format } from 'date-fns'; // Provides date calculations and formatting utilities.
import '../../styles/CalendarView.css'; // Loads the styles specific to the calendar page.
import type { Task } from '../../types/task'; // Defines the TypeScript structure of a task.
import TaskDialog from '../../components/tasks/TaskDialog'; // Displays the task editing dialog when a calendar event is selected.
import CalendarTaskEvents from './CalendarTaskEvents'; // Renders the custom appearance of each calendar task event.
import { useToast } from '../../state/ToastContext'; // Provides feedback messages after calendar actions.

// Keep the plugin array outside the component so React does not recreate it
// on every render. This gives FullCalendar a stable plugin configuration.
const calendarPlugins = [interactionPlugin, dayGridPlugin];

export default function CalendarView() {
    // Retrieve the toast function used to display success and error messages.
    const { showToast } = useToast();

    // Obtain the calendar controller, which provides methods for navigating
    // between dates and changing the current calendar view.
    const controller = useCalendarController();

    // Read and update URL query parameters so the calendar can preserve
    // its selected date and view when the user navigates away and returns.
    const [searchParams, setSearchParams] = useSearchParams();

    // Read the previously selected calendar date from the URL.
    const savedDate = searchParams.get('calendarDate');

    // Use the saved date only if it exists and can be parsed correctly.
    // Otherwise, allow FullCalendar to use its default initial date.
    const initialDate = savedDate && parseDateOnly(savedDate) ? savedDate : undefined;

    // Restore the previously selected calendar view from the URL.
    // Only the supported month and week views are accepted.
    const initialView =
        searchParams.get('calendarView') === 'dayGridWeek'
            ? 'dayGridWeek'
            : 'dayGridMonth';

    // Retrieve the current tasks and dispatch function from shared task state.
    // The dispatch function is used to update the application state after
    // a task has been successfully saved.
    const { tasks, dispatch } = useTaskState();

    // Retrieve the projects so each calendar event can display its project colour.
    const { projects } = useProjectState();

    // Retrieve the loading and error states for the application data.
    // These states determine whether the calendar can be displayed.
    const { isLoading, error } = useAppStatus();

    // Store the task currently selected by the user.
    // A null value means that no task is selected.
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);

    // Track whether the task editing dialog is currently visible.
    const [isDialogOpen, setIsDialogOpen] = useState(false);

    // Store the current calendar date after FullCalendar reports a date change.
    // The value is used by the effect below to update the URL.
    const [calendarDate, setCalendarDate] = useState<string | null>(null);

    // Store the current calendar view type, such as month or week.
    // A null value indicates that the calendar has not reported its view yet.
    const [calendarView, setCalendarView] = useState<string | null>(null);

    // FullCalendar calls this function whenever its displayed date range or view changes.
    function handleDatesSet(info: { view: { type: string }; start: Date }) {
        // Get the date currently selected by the calendar controller.
        // If the controller has no date yet, use the start date supplied by FullCalendar.
        // Format the result as YYYY-MM-DD so it can be safely stored in the URL.
        const currentDate = format(controller.getDate() ?? info.start, 'yyyy-MM-dd');

        // Update the React state with the currently displayed calendar date.
        setCalendarDate(currentDate);

        // Store the current view type, such as dayGridMonth or dayGridWeek.
        setCalendarView(info.view.type);
    }

    // Synchronise the calendar's selected date and view with the URL.
    // This effect runs whenever either stored value changes.
    useEffect(() => {
        // Do not update the URL until FullCalendar has supplied both values.
        if (!calendarDate || !calendarView) {
            return;
        }

        // Update the existing query parameters without removing unrelated parameters.
        // Return the existing parameters when the calendar date and view
        // already match the URL. This avoids unnecessary URL updates.
        setSearchParams(
            (currentParams) => {
                // Create a copy so the existing URLSearchParams object is not modified directly.
                const nextParams = new URLSearchParams(currentParams);

                // Check whether the URL already contains the current calendar state.
                // If both values match, no URL update is required.
                if (
                    nextParams.get('calendarDate') === calendarDate &&
                    nextParams.get('calendarView') === calendarView
                ) {
                    return currentParams;
                }

                // Save the selected calendar date in the URL.
                nextParams.set('calendarDate', calendarDate);

                // Save the selected calendar view in the URL.
                nextParams.set('calendarView', calendarView);

                // Return the updated query parameters to React Router.
                return nextParams;
            },
            // Replace the current history entry instead of creating a new one
            // every time the user navigates through the calendar.
            { replace: true },
        );
    }, [calendarDate, calendarView, setSearchParams]);

    // Handle a user clicking a task event in the calendar.
    function handleEventClick(info: EventClickInfo) {
        // FullCalendar stores the task ID in the event ID.
        // Use that ID to locate the corresponding task in shared state.
        const clickedTask = tasks.find((task) => task.id === info.event.id);

        // Open the dialog only when the task exists and is not already selected.
        // This avoids unnecessarily updating the selected task with the same value.
        if (clickedTask && selectedTask?.id !== clickedTask.id) {
            // Store the clicked task so the dialog can display its information.
            setSelectedTask(clickedTask);

            // Make the task editing dialog visible.
            setIsDialogOpen(true);
        }
    }

    // Handle a task being dragged to a different date in the calendar.
    // This function validates and saves the new due date.
    async function handleEventDrop(info: EventDropInfo) {
        // Retrieve the task ID from the dragged calendar event.
        const taskId = info.event.id;

        // Get the new calendar date after the user finishes dragging the event.
        const newDueDate = info.event.start;

        // Store the original event date so it can be included in the confirmation message.
        const originalDueDate = info.oldEvent.start;

        // A dragged event must have a valid start date.
        // If FullCalendar does not provide one, restore the original position.
        if (!newDueDate) {
            info.revert();
            return;
        }

        // Find the original task in the shared application state.
        // The task's existing start date is needed for validation.
        const task = tasks.find((item) => item.id === taskId);

        // Stop the operation if the task cannot be found.
        // Revert the calendar event so the UI does not display an unsaved date.
        if (!task) {
            info.revert();
            showToast('Unable to find the selected task.', 'error');
            return;
        }

        // Convert the selected calendar date into a database timestamp
        // representing 11:59 PM in Malaysia time.
        // This follows the application's convention for storing due dates.
        const newDueDateTimestamp = dateInputToUtcTimestamp(
            format(newDueDate, 'yyyy-MM-dd'),
            true,
        );

        // Validate the converted timestamp before attempting to save it.
        // Invalid dates must not be sent to the database.
        if (!newDueDateTimestamp) {
            info.revert();
            showToast('Please select a valid due date.', 'error');
            return;
        }

        // If the task has a start date, ensure the new due date
        // does not occur before that start date.
        if (task.start_date) {
            // Convert the stored start date into a JavaScript Date
            // so it can be compared with the proposed due date.
            const taskStartDate = parseUtcDateTime(task.start_date);

            // Convert the proposed database timestamp into a Date
            // for the same date comparison.
            const proposedDueDate = parseUtcDateTime(newDueDateTimestamp);

            // Reject the change if either date is invalid or
            // the proposed due date is earlier than the start date.
            if (!taskStartDate || !proposedDueDate || isBefore(proposedDueDate, taskStartDate)) {
                // Restore the event to its original calendar position.
                info.revert();

                // Explain why the requested date change was rejected.
                showToast('Due date cannot be earlier than the task start date.', 'error');
                return;
            }
        }

        // Attempt to save the validated due date to the database.
        try {
            // Update only the due_date field of the selected task.
            // The API returns the updated task after the database operation.
            const updatedTask = await updateTask(taskId, {
                due_date: newDueDateTimestamp,
            });

            // Update the shared task state with the saved database result.
            // This keeps the calendar and other task views synchronised.
            dispatch({ type: 'UPDATE_TASK', payload: updatedTask });

            // Inform the user that the task's due date was successfully changed.
            // Include both the original and new dates for clarity.
            showToast(
                `${updatedTask.title} due date has been rescheduled from ${format(
                    originalDueDate!,
                    'dd/MM/yyyy',
                )} to ${format(parseDateOnly(format(newDueDate, 'yyyy-MM-dd'))!, 'dd/MM/yyyy')}.`,
                'success',
            );
        } catch {
            // If the database update fails, restore the event to its original date.
            // This prevents the calendar from displaying a change that was not saved.
            info.revert();

            // Notify the user that the task could not be rescheduled.
            showToast(
                `Unable to reschedule ${task.title}. Its original due date has been restored.`,
                'error',
            );
        }
    }

    // Close the task dialog and clear the selected task.
    function handleClose() {
        // Hide the dialog from the page.
        setIsDialogOpen(false);

        // Clear the selected task so the next dialog opens with fresh task data.
        setSelectedTask(null);
    }

    // Convert the application's task data into FullCalendar event objects.
    // useMemo prevents the event list from being recalculated
    // unless the tasks or projects actually change.
    const calendarEvents = useMemo(() => {
        // Get the current date with the time set to midnight.
        // This allows deadline comparisons to focus on calendar dates.
        const today = startOfDay(new Date());

        // Calculate the date seven days from today.
        // Tasks due between today and this date are considered upcoming.
        const upcomingDeadline = addDays(today, 7);

        // Convert each task into a calendar event.
        // flatMap allows tasks that should not appear on the calendar
        // to return an empty array and be excluded from the final result.
        return tasks.flatMap((task) => {
            // Archived tasks are retained in the database but excluded
            // from the active calendar view.
            if (task.archived_at !== null) {
                return [];
            }

            // Convert the task's stored due date into a JavaScript Date.
            // Invalid or missing due dates cannot be displayed as calendar events.
            const dueTimestamp = parseUtcDateTime(task.due_date);

            // Skip the task if its due date cannot be parsed.
            if (!dueTimestamp) {
                return [];
            }

            // Extract the date in Malaysia's timezone.
            // This prevents the calendar date from shifting because
            // the stored database timestamp is represented in UTC.
            const malaysiaDate = new Intl.DateTimeFormat('en-CA', {
                // Use Malaysia's timezone when extracting the date.
                timeZone: 'Asia/Kuala_Lumpur',

                // Format the year as four digits.
                year: 'numeric',

                // Format the month as two digits.
                month: '2-digit',

                // Format the day as two digits.
                day: '2-digit',
            }).format(dueTimestamp);

            // Convert the Malaysia date string into a local date-only value.
            // This allows the calendar to display the correct due date.
            const dueDate = parseDateOnly(malaysiaDate);

            // Exclude tasks whose due dates cannot be parsed successfully.
            if (!dueDate) {
                return [];
            }

            // A task is overdue when its due date is before today
            // and its status is not Done.
            const isOverdue = task.status !== 'Done' && isBefore(dueDate, today);

            // A task is upcoming when it is not completed,
            // is due today or later, and falls within the next seven days.
            const isUpcoming =
                task.status !== 'Done' &&
                !isBefore(dueDate, today) &&
                !isBefore(upcomingDeadline, dueDate);

            // Find the project associated with the task.
            // The project's colour is used to customise the calendar event.
            const project = projects.find((item) => item.id === task.project_id);

            // Return a FullCalendar event object for the current task.
            // Each task is displayed as an all-day event on its due date.
            return [
                {
                    // Use the task ID as the event ID.
                    // This allows calendar events to be matched with application tasks.
                    id: task.id,

                    // Display the task title as the calendar event title.
                    title: task.title,

                    // Set the event date to the task's due date.
                    start: dueDate,

                    // Treat the task as an all-day event rather than a timed event.
                    allDay: true,

                    // Apply a CSS class according to the task's deadline status.
                    // Overdue tasks take priority over upcoming tasks.
                    className: isOverdue
                        ? 'overdue-task'
                        : isUpcoming
                          ? 'upcoming-task'
                          : undefined, // Use the default styling when neither condition applies.

                    // Store additional task information that is not part
                    // of FullCalendar's standard event properties.
                    extendedProps: {
                        // Used by the custom event component to identify overdue tasks.
                        isOverdue,

                        // Used by the custom event component to identify upcoming tasks.
                        isUpcoming,

                        // Pass the project's colour to the custom event component.
                        // Use null when the task has no matching project colour.
                        projectColor: project?.color || null,
                    },
                },
            ];
        });
    }, [tasks, projects]); // Recalculate events when task or project data changes.

    // Display a loading message while application data is being retrieved.
    if (isLoading) {
        return <p>Loading calendar tasks...</p>;
    }

    // Display an error message when the application cannot load its data.
    // The calendar is not rendered because its required data is unavailable.
    if (error) {
        return <p>Unable to load calendar tasks.</p>;
    }

    // Render the calendar page after the application data has loaded successfully.
    return (
        <div className="calendar-page">
            {/* Custom toolbar placed above the calendar grid. */}
            <div className="calendar-page-toolbar">
                {/* Group the date navigation controls together. */}
                <div className="calendar-toolbar-section">
                    {/* Move the calendar to the previous month or week. */}
                    <button
                        type="button"
                        aria-label="Previous month or week"
                        onClick={() => controller.prev()}
                    >
                        &lt;
                    </button>

                    {/* Display the title of the currently selected calendar view. */}
                    <h2 className="calendar-toolbar-title">
                        {controller.view?.title ?? 'Calendar'}
                    </h2>

                    {/* Move the calendar to the next month or week. */}
                    <button
                        type="button"
                        aria-label="Next month or week"
                        onClick={() => controller.next()}
                    >
                        &gt;
                    </button>

                    {/* Return the calendar to the current date. */}
                    <button type="button" onClick={() => controller.today()}>
                        Today
                    </button>
                </div>

                {/* Group the month and week view selection buttons together. */}
                <div className="calendar-toolbar-section">
                    {/* Switch the calendar to its month layout. */}
                    <button
                        type="button"
                        aria-pressed={controller.view?.type === 'dayGridMonth'}
                        onClick={() => controller.changeView('dayGridMonth')}
                    >
                        Month
                    </button>

                    {/* Switch the calendar to its week layout. */}
                    <button
                        type="button"
                        aria-pressed={controller.view?.type === 'dayGridWeek'}
                        onClick={() => controller.changeView('dayGridWeek')}
                    >
                        Week
                    </button>
                </div>
            </div>

            {/* Container used to apply the calendar's layout and responsive styles. */}
            <div className="calendar-container">
                <FullCalendar
                    // Register the plugins that provide calendar layouts and interactions.
                    plugins={calendarPlugins}

                    // Restore the saved calendar view when the component first loads.
                    initialView={initialView}

                    // Restore the saved date when a valid date exists in the URL.
                    initialDate={initialDate}

                    // Update the stored calendar date and view when FullCalendar changes.
                    datesSet={handleDatesSet}

                    // Allow month rows to adjust based on the dates displayed.
                    // This avoids forcing a fixed number of calendar weeks.
                    fixedWeekCount={false}

                    // Enable dragging calendar events to different dates.
                    editable={true}

                    // Display day numbers without additional date formatting.
                    dayCellFormat={{ day: 'numeric' }}

                    // Supply the task events generated from the application's task data.
                    events={calendarEvents}

                    // Customise the content displayed inside each calendar event.
                    // The custom component receives the task title, project colour
                    // and deadline status information.
                    eventContent={(info) => (
                        <CalendarTaskEvents
                            title={info.event.title}
                            projectColor={info.event.extendedProps.projectColor ?? null}
                            isOverdue={info.event.extendedProps.isOverdue}
                            isUpcoming={info.event.extendedProps.isUpcoming}
                        />
                    )}

                    // Open the task editing dialog when a calendar event is clicked.
                    eventClick={handleEventClick}

                    // Save the task's new due date when an event is dragged.
                    eventDrop={handleEventDrop}

                    // Allow the calendar height to adjust to its content.
                    height="auto"

                    // Disable sticky table headers in the calendar grid.
                    tableHeaderSticky={false}

                    // Apply a custom CSS class to the calendar's day headers.
                    dayHeaderClass="calendar-day-header"

                    // Apply a custom CSS class to each calendar week row.
                    dayRowClass="calendar-week-row"

                    // Add styling to each day cell.
                    // Dates outside the current month receive an additional class.
                    dayCellClass={(info) =>
                        `calendar-day-cell${info.isOther ? ' calendar-day-other' : ''}`
                    }

                    // Apply a custom class to the area containing the day number.
                    dayCellTopClass="calendar-day-top"

                    // Apply a special class to today's date number.
                    dayCellTopInnerClass={(info) =>
                        `calendar-day-number${info.isToday ? ' calendar-day-number-today' : ''}`
                    }

                    // Apply a custom class to the inner content of each calendar day.
                    dayCellInnerClass="calendar-day-inner"

                    // Apply a custom class to the calendar event row.
                    rowEventClass="calendar-row-event"

                    // Apply a custom class to the inner content of each event row.
                    rowEventInnerClass="calendar-row-event-inner"

                    // Connect FullCalendar to the controller used by the custom toolbar.
                    // This allows the external buttons to control the calendar.
                    controller={controller}
                />
            </div>

            {/* Explain the meaning of the calendar's deadline colours to users. */}
            <p>
                Red highlighted tasks are overdue tasks, amber highlighted tasks are upcoming tasks
                due within 7 days. Drag a task onto another day to reschedule the due date, or click
                on the task to change its due date.
            </p>

            {/* Provide a practical viewing instruction for smaller mobile screens. */}
            <p>
                Note: On mobile phones, rotate your device to landscape mode and minimize the side
                bar (for small screens only) to view the day numbers clearly in Calendar Week View.
            </p>

            {/* Render the task dialog only when it is open and a task is selected.
                Passing the selected task allows the dialog to edit the correct record. */}
            {isDialogOpen && selectedTask && (
                <TaskDialog task={selectedTask} onClose={handleClose} />
            )}
        </div>
    );
}
