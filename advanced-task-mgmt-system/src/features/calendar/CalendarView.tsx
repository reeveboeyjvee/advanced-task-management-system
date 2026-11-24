import { useMemo, useState } from 'react';
import FullCalendar, {
    useCalendarController,
    type EventClickInfo,
    type EventDropInfo,
} from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/react/daygrid'; // Provides the month-style calendar layout.
import '@fullcalendar/react/skeleton.css';
import interactionPlugin from '@fullcalendar/react/interaction';
import { useTaskState, useProjectState, useAppStatus } from '../../state/StateContext';
import { parseDateOnly, parseUtcDateTime, dateInputToUtcTimestamp } from '../../utils/dateUtils';
import { updateTask } from '../../api/taskApi';
import { addDays, isBefore, startOfDay, format } from 'date-fns';
import '../../styles/CalendarView.css';
import type { Task } from '../../types/task';
import TaskDialog from '../../components/tasks/TaskDialog';
import CalendarTaskEvents from './CalendarTaskEvents';
import { useToast } from '../../state/ToastContext';

// Keep the FullCalendar plugin configuration stable between renders.
const calendarPlugins = [interactionPlugin, dayGridPlugin];

export default function CalendarView() {
    // show toast message to notify users.
    const { showToast } = useToast();

    // Use calendar controller.
    const controller = useCalendarController();

    // Retrieve tasks, projects and their loading/error states from the shared application state.
    const { tasks, dispatch } = useTaskState();
    const { projects } = useProjectState();
    const { isLoading, error } = useAppStatus();

    // Store the task selected by the user on the calendar.
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);

    // Track whether the task dialog is open.
    const [isDialogOpen, setIsDialogOpen] = useState(false);

    // Find and store the task when the user clicks a calendar event.
    function handleEventClick(info: EventClickInfo) {
        const clickedTask = tasks.find((task) => task.id === info.event.id);
        if (clickedTask && selectedTask?.id !== clickedTask.id) {
            setSelectedTask(clickedTask);
            setIsDialogOpen(true);
        }
    }

    // Save the new due date when a calendar task is dragged to another day.
    async function handleEventDrop(info: EventDropInfo) {
        const taskId = info.event.id;
        const newDueDate = info.event.start;
        const originalDueDate = info.oldEvent.start;

        // Restore the original date if the event has no valid start date.
        if (!newDueDate) {
            info.revert();
            return;
        }

        // Find the task so its existing start date can be validated.
        const task = tasks.find((item) => item.id === taskId);

        if (!task) {
            info.revert();
            showToast('Unable to find the selected task.', 'error');
            return;
        }

        // Convert the dragged calendar date into an 11:59 PM UTC timestamp.
        // This keeps the database value consistent with the application's UTC date convention.
        const newDueDateTimestamp = dateInputToUtcTimestamp(format(newDueDate, 'yyyy-MM-dd'), true);

        if (!newDueDateTimestamp) {
            info.revert();
            showToast('Please select a valid due date.', 'error');
            return;
        }

        // Validate the proposed due date against the task's existing start date.
        if (task.start_date) {
            const taskStartDate = parseUtcDateTime(task.start_date);
            const proposedDueDate = parseUtcDateTime(newDueDateTimestamp);

            // Reject invalid timestamps or a due date earlier than the start date.
            if (!taskStartDate || !proposedDueDate || isBefore(proposedDueDate, taskStartDate)) {
                info.revert();
                showToast('Due date cannot be earlier than the task start date.', 'error');
                return;
            }
        }

        try {
            // Save the validated UTC timestamp to Supabase.
            const updatedTask = await updateTask(taskId, { due_date: newDueDateTimestamp });

            // Update the shared task state after saving successfully.
            dispatch({ type: 'UPDATE_TASK', payload: updatedTask });

            showToast(
                `${updatedTask.title} due date has been rescheduled from ${format(
                    originalDueDate!,
                    'dd/MM/yyyy',
                )} to ${format(newDueDate, 'dd/MM/yyyy')}.`,
                'success',
            );
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
        } catch (error) {
            info.revert(); // Restore the original calendar position if saving fails.
            showToast(
                `Unable to reschedule ${task.title}. Its original due date has been restored.`,
                'error',
            );
        }
    }

    // Close the dialog and clear the selected data.
    function handleClose() {
        setIsDialogOpen(false);
        setSelectedTask(null);
    }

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

            const project = projects.find((item) => item.id === task.project_id);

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
                        isUpcoming,
                        projectColor: project?.color || null,
                    },
                },
            ];
        });
    }, [tasks, projects]);

    if (isLoading) {
        return <p>Loading calendar tasks...</p>;
    }

    if (error) {
        return <p>Unable to load calendar tasks.</p>;
    }

    return (
        <div className="calendar-page">
            {/* Custom toolbar outside the calendar card. */}
            <div className="calendar-page-toolbar">
                <div className="calendar-toolbar-section">
                    <button onClick={() => controller.prev()}>&lt;</button>
                    <h2 className="calendar-toolbar-title">
                        {controller.view?.title ?? 'Calendar'}
                    </h2>
                    <button onClick={() => controller.next()}>&gt;</button>
                    <button onClick={() => controller.today()}>Today</button>
                </div>

                <div className="calendar-toolbar-section">
                    <button onClick={() => controller.changeView('dayGridMonth')}>Month</button>
                    <button onClick={() => controller.changeView('dayGridWeek')}>Week</button>
                </div>
            </div>
            {/* Calendar Grid View */}
            <div className="calendar-container">
                <FullCalendar
                    plugins={calendarPlugins}
                    initialView="dayGridMonth"
                    fixedWeekCount={false}
                    editable={true}
                    dayCellFormat={{ day: 'numeric' }}
                    events={calendarEvents}
                    eventContent={(info) => (
                        <CalendarTaskEvents
                            title={info.event.title}
                            projectColor={info.event.extendedProps.projectColor ?? null}
                            isOverdue={info.event.extendedProps.isOverdue}
                            isUpcoming={info.event.extendedProps.isUpcoming}
                        />
                    )}
                    eventClick={handleEventClick}
                    eventDrop={handleEventDrop}
                    height="auto"
                    tableHeaderSticky={false}
                    dayHeaderClass="calendar-day-header"
                    dayRowClass="calendar-week-row"
                    dayCellClass={(info) =>
                        `calendar-day-cell${info.isOther ? ' calendar-day-other' : ''}`
                    }
                    dayCellTopClass="calendar-day-top"
                    dayCellTopInnerClass={(info) =>
                        `calendar-day-number${info.isToday ? ' calendar-day-number-today' : ''}`
                    }
                    dayCellInnerClass="calendar-day-inner"
                    rowEventClass="calendar-row-event"
                    rowEventInnerClass="calendar-row-event-inner"
                    controller={controller}
                />
            </div>
            <p>
                Red highlighted tasks are overdue tasks, amber highlighted tasks are upcoming tasks
                due within 7 days. Drag a task onto another day to reschedule the due date, or to
                click on the task to change it's due date.
            </p>
            <p>
                Note: On mobile phones, rotate your device to landscape mode and minimize the side
                bar (for small screens only) to view the day numbers clearly in Calendar Week View.
            </p>
            {isDialogOpen && selectedTask && (
                <TaskDialog task={selectedTask} onClose={handleClose} />
            )}
        </div>
    );
}
