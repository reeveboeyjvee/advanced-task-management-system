import { formatDateOnly } from '../../utils/dateUtils';
import type { Task } from '../../types/task';
import type { Project } from '../../types/project';
import type { Tag } from '../../types/tag';
import type { UserListItem } from '../../types/user';
import { useDraggable } from '@dnd-kit/react';
import { useAppState } from '../../state/StateContext';

// Define the information that the Kanban TaskCard receives from its parent component.
interface TaskCardProps {
    task: Task;
    project: Project | null;
    tags: Tag[];
    assignee: UserListItem | null;
    completedSubtasks: number;
    totalSubtasks: number;
    waitingOn: string[];
    onClick: () => void;
}

// Display an individual task with its related information on the Kanban Board.
export default function TaskCard({ task, project, tags, assignee, completedSubtasks, totalSubtasks,
    waitingOn, onClick
}: TaskCardProps) {
    const { avatarColors } = useAppState();

    // Calculate the percentage of completed subtasks.
    // Math.round() converts the result into a whole-number percentage.
    const progressPercentage = totalSubtasks > 0 ? Math.round((completedSubtasks / totalSubtasks) * 100) : 0;

    // Convert the assignee's name into initials for the avatar.
    // For example, "John Smith" becomes "JS".
    const assigneeInitials = assignee
        ? assignee.name
              .trim()
              .split(/\s+/)
              .map((namePart) => namePart.charAt(0).toUpperCase())
              .slice(0, 2)
              .join('')
        : '';

    // Retrieve the assignee's shared avatar colour.
    const assigneeAvatarColor = assignee ? avatarColors[assignee.id] ?? '#808080' : '#808080';

    // Calculate the avatar text colour for sufficient contrast.
    const hex = assigneeAvatarColor.replace('#', '');
    const red = parseInt(hex.substring(0, 2), 16);
    const green = parseInt(hex.substring(2, 4), 16);
    const blue = parseInt(hex.substring(4, 6), 16);

    const brightness = (red * 299 + green * 587 + blue * 114) / 1000;
    const assigneeTextColor = brightness >= 150 ? '#000000' : '#FFFFFF';

    // Format the task due date using the application's consistent date display format.
    // The original UTC timestamp remains unchanged for scheduling and dependency calculations.
    const formattedDueDate = formatDateOnly(task.due_date);

    // Register the task card as a draggable element.
    // The task ID uniquely identifies the card within the drag-and-drop context.
    // The separate handleRef ensures only the drag handle initiates dragging.
    const { ref, handleRef, isDragging } = useDraggable({ id: task.id });

    return (
        // data-task-id lets the board measure each card while a card is being dragged.
        <div ref={ref} className="kanban-task-wrapper" data-task-id={task.id}>
            {/*
                A native button allows users to open the TaskDialog
                using either a mouse click, Enter or Space.
                
                Dragging is handled separately by the dedicated drag handle.
            */}
            <button
                type="button"
                className={`kanban-task-card${isDragging ? ' kanban-task-card-dragging' : ''}`}
                onClick={onClick}
            >
                {/* Display the task title. */}
                <h3 className="kanban-task-title">{task.title}</h3>

                {/* Display the project name and its assigned colour. */}
                {project && (
                    <div className="kanban-task-project">
                        <span
                            className="kanban-project-dot"
                            style={{ backgroundColor: project.color ?? '#808080' }}
                        />
                        <span>{project.name}</span>
                    </div>
                )}

                {/* Display the tags assigned to this task. */}
                {tags.length > 0 && (
                    <div className="kanban-task-tags">
                        {tags.map((tag) => (
                            <span
                                className="kanban-task-tag"
                                key={tag.id}
                                style={{ backgroundColor: tag.color ?? '#808080' }}
                            >
                                {tag.name}
                            </span>
                        ))}
                    </div>
                )}

                {/* Display subtask completion progress when subtasks exist. */}
                {totalSubtasks > 0 && (
                    <div className="kanban-task-progress">
                        <div className="kanban-progress-track">
                            <div
                                className="kanban-progress-fill"
                                style={{ width: `${progressPercentage}%` }}
                            />
                        </div>
                        <span>
                            {completedSubtasks}/{totalSubtasks}
                        </span>
                    </div>
                )}

                {/* Display priority, due date and assignee information. */}
                <div className="kanban-task-details">
                    <span
                        className={`kanban-task-priority priority-${task.priority.toLowerCase()}`}
                    >
                        <span className="kanban-priority-dot" />
                        {task.priority}
                    </span>

                    <span className="kanban-task-due-date">{formattedDueDate}</span>

                    {assignee ? (
                        <span
                            className="kanban-task-assignee"
                            title={assignee.name}
                            style={{
                                backgroundColor: assigneeAvatarColor,
                                color: assigneeTextColor
                            }}
                        >
                            {assigneeInitials}
                        </span>
                    ) : (
                        <span className="kanban-task-unassigned">Unassigned</span>
                    )}
                </div>

                {/* Display unresolved prerequisite tasks, if any exist. */}
                {waitingOn.length > 0 && (
                    <div className="kanban-task-dependency">
                        <span aria-hidden="true">⛔</span>
                        <span>Waiting on: {waitingOn.join(', ')}</span>
                    </div>
                )}
            </button>

            {/* Provide a separate keyboard-accessible control for dragging the task. */}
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
    )
}