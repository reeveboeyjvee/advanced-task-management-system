import { memo } from 'react';
import { addDays, isWithinInterval } from 'date-fns';
import { formatDateOnly, parseDateOnly } from '../../utils/dateUtils';
import { isTaskOverdue, getMalaysiaToday } from '../../logic/taskFilters';
import type { Task } from '../../types/task';
import type { Project } from '../../types/project';
import type { Tag } from '../../types/tag';
import type { UserListItem } from '../../types/user';
import { useDraggable } from '@dnd-kit/react';

// Choose dark or white initials so they stay readable on any avatar colour.
function getAvatarTextColor(hex: string): string {
    // Convert the red, green and blue parts of the hexadecimal colour into numbers.
    const red = parseInt(hex.slice(1, 3), 16);
    const green = parseInt(hex.slice(3, 5), 16);
    const blue = parseInt(hex.slice(5, 7), 16);

    // Calculate brightness to decide which text colour provides better contrast.
    const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
    return luminance > 0.55 ? '#17181d' : '#ffffff';
}

// Choose dark or white text so tag names stay readable against their background colour.
function getTagTextColor(hex: string): string {
    // Convert the hexadecimal background colour into its RGB values.
    const red = parseInt(hex.slice(1, 3), 16);
    const green = parseInt(hex.slice(3, 5), 16);
    const blue = parseInt(hex.slice(5, 7), 16);
    const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;

    // Use dark text for lighter backgrounds and white text for darker backgrounds.
    return luminance > 0.55 ? '#17181d' : '#ffffff';
}

// Number of days ahead that count as "due soon". This matches the
// "Upcoming tasks (Due in the next 7 days)" card on the Dashboard.
const DUE_SOON_DAYS = 7;

// Store the possible due-date highlighting states.
// null means that the due date does not need special highlighting.
type DueDateState = 'overdue' | 'upcoming' | null;

// Decide how the due date should be highlighted:
// red for overdue, amber for due within the next 7 days, none otherwise.
// Finished tasks and tasks without a due date are never highlighted.
function getDueDateState(task: Task, today: Date): DueDateState {
    // Completed tasks and tasks without a due date do not need highlighting.
    if (task.status === 'Done' || !task.due_date) return null;

    // Check whether the task's due date has already passed.
    if (isTaskOverdue(task)) return 'overdue';

    // Convert the stored date string into a Date object for comparison.
    const dueDate = parseDateOnly(task.due_date);
    if (!dueDate) return null;

    // Mark the task as upcoming when its due date falls between today and the next seven days.
    return isWithinInterval(dueDate, { start: today, end: addDays(today, DUE_SOON_DAYS) })
        ? 'upcoming'
        : null;
}

// Define the information required by each Kanban task card.
interface TaskCardProps {
    task: Task;
    project: Project | null;
    tags: Tag[];
    assignee: UserListItem | null;
    assigneeAvatarColor: string;
    assigneeAvatarUrl: string | null;
    completedSubtasks: number;
    totalSubtasks: number;
    waitingOn: string;
    onClick: (task: Task) => void;
}

// Display an individual task with its related information on the Kanban Board.
function TaskCard({
    task,
    project,
    tags,
    assignee,
    assigneeAvatarColor,
    assigneeAvatarUrl,
    completedSubtasks,
    totalSubtasks,
    waitingOn,
    onClick,
}: TaskCardProps) {
    // Calculate the percentage of subtasks completed for the progress bar.
    // Return zero when there are no subtasks to avoid dividing by zero.
    const progressPercentage =
        totalSubtasks > 0 ? Math.round((completedSubtasks / totalSubtasks) * 100) : 0;

    // Convert the assignee's name into initials for the avatar.
    const assigneeInitials = assignee
        ? assignee.name
              .trim()
              .split(/\s+/)
              .map((namePart) => namePart.charAt(0).toUpperCase())
              .slice(0, 2)
              .join('')
        : '';

    // Calculate the avatar text colour for sufficient contrast.
    const assigneeTextColor = getAvatarTextColor(assigneeAvatarColor);

    // Format the due date for display and determine whether it needs highlighting.
    const formattedDueDate = formatDateOnly(task.due_date);
    const dueDateState = getDueDateState(task, getMalaysiaToday());

    // Register the task card as a draggable element.
    // The returned refs connect the card and its drag handle to the drag-and-drop library.
    const { ref, handleRef, isDragging } = useDraggable({ id: task.id });

    return (
        <div ref={ref} className="kanban-task-wrapper" data-task-id={task.id}>
            <button
                type="button"
                className={`kanban-task-card${isDragging ? ' kanban-task-card-dragging' : ''}`}
                // Pass the selected task to the parent component to open its details.
                onClick={() => onClick(task)}
            >
                <h3 className="kanban-task-title">{task.title}</h3>

                {/* Display the project name and its colour when the task belongs to a project. */}
                {project && (
                    <div className="kanban-task-project">
                        <span
                            className="kanban-project-dot"
                            style={{ backgroundColor: project.color ?? '#808080' }}
                        />
                        <span>{project.name}</span>
                    </div>
                )}

                {/* Display all tags currently assigned to this task. */}
                {tags.length > 0 && (
                    <div className="kanban-task-tags">
                        {tags.map((tag) => (
                            <span
                                className="kanban-task-tag"
                                key={tag.id}
                                style={{
                                    // Use the tag's saved colour, with grey as the fallback.
                                    backgroundColor: tag.color ?? '#808080',
                                    color: getTagTextColor(tag.color ?? '#808080'),
                                }}
                            >
                                {tag.name}
                            </span>
                        ))}
                    </div>
                )}

                {/* Show the subtask progress bar only when the task has subtasks. */}
                {totalSubtasks > 0 && (
                    <div className="kanban-task-progress">
                        <div className="kanban-progress-track">
                            <div
                                className="kanban-progress-fill"
                                // Set the progress bar width based on the completed subtask percentage.
                                style={{ width: `${progressPercentage}%` }}
                            />
                        </div>
                        <span>
                            {completedSubtasks}/{totalSubtasks}
                        </span>
                    </div>
                )}

                <div className="kanban-task-details">
                    {/* Display the task priority with a matching CSS class for its styling. */}
                    <span
                        className={`kanban-task-priority priority-${task.priority.toLowerCase()}`}
                    >
                        <span className="kanban-priority-dot" />
                        {task.priority}
                    </span>

                    {/* Only the date is coloured. The "Due:" label keeps its normal colour. */}
                    <span className="kanban-task-due-date">
                        Due:{' '}
                        <span
                            className={
                                dueDateState
                                    ? `kanban-due-date-value kanban-due-date-${dueDateState}`
                                    : 'kanban-due-date-value'
                            }
                        >
                            {formattedDueDate}
                        </span>
                        {/* Provide additional due-date information for screen readers. */}
                        {dueDateState === 'overdue' && (
                            <span className="visually-hidden"> (overdue)</span>
                        )}
                        {dueDateState === 'upcoming' && (
                            <span className="visually-hidden"> (due within the next 7 days)</span>
                        )}
                    </span>

                    {/* Display the assignee's initials, or show Unassigned when no user is assigned. */}
                    {assignee ? (
                        <span
                            className="kanban-task-assignee"
                            title={assignee.name}
                            style={{
                                backgroundColor: assigneeAvatarColor,
                                color: assigneeTextColor,
                            }}
                        >
                            {assigneeAvatarUrl ? (
                                <img src={assigneeAvatarUrl} alt="" />
                            ) : (
                                assigneeInitials
                            )}
                        </span>
                    ) : (
                        <span className="kanban-task-unassigned">Unassigned</span>
                    )}
                </div>

                {/* Show the unfinished prerequisite tasks when this task is waiting on dependencies. */}
                {waitingOn.length > 0 && (
                    <div className="kanban-task-dependency">
                        <span aria-hidden="true">⛔</span>
                        <span>Waiting on: {waitingOn}</span>
                    </div>
                )}
            </button>

            {/* Provide a separate drag handle so users can move the card without using its entire area. */}
            <button
                ref={handleRef}
                type="button"
                className="kanban-task-drag-handle"
                aria-label={`Drag task: ${task.title}`}
                title="Drag task"
            >
                ⠿
            </button>
        </div>
    );
}

// Avoid rerendering cards when their task data and related props have not changed.
export default memo(TaskCard);
