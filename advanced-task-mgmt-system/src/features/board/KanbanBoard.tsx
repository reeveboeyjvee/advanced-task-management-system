import { useEffect, useRef, useState } from 'react';
import { DragDropProvider } from '@dnd-kit/react';
import { TASK_STATUSES } from '../../types/task';
import type { Task, TaskDependency, TaskStatus } from '../../types/task';
import type { Tag } from '../../types/tag';
import type { UserListItem } from '../../types/user';
import { useAppState } from '../../state/StateContext';
import { getTags, getTaskTagAssignments } from '../../api/tagApi';
import { getUsers } from '../../api/userApi';
import { getTaskDependencies } from '../../api/taskDependencyApi';
import TaskCard from './TaskCard';
import TaskDialog from '../../components/tasks/TaskDialog';
import KanbanColumn from './KanbanColumn';
import { useTasks } from '../../hooks/useTasks';
import { useToast } from '../../state/ToastContext';
import { calculateDropPosition, sortTasksByPosition } from '../../logic/taskOrdering';
import { getDropSlot, isSameDropSlot, type DropSlot } from './KanbanDropSlot';
import '../../styles/Board.css';

// Event types used by the drag handlers below.
type DragDropProps = React.ComponentProps<typeof DragDropProvider>;
type DragMoveEvent = Parameters<NonNullable<DragDropProps['onDragMove']>>[0];
type DragEndEvent = Parameters<NonNullable<DragDropProps['onDragEnd']>>[0];

// Define the information returned by the task_tags relationship table.
interface TaskTagAssignment {
    task_id: string;
    tag_id: string;
}

// Display the five Kanban columns and their corresponding active tasks.
export default function KanbanBoard() {
    // Access the shared task and project collections through React Context.
    // dispatch lets the board move a card on screen straight away (before the save finishes).
    const { tasks, projects, dispatch } = useAppState();

    // Reuse the existing task update operation for Kanban status changes.
    const { editTask } = useTasks();

    // Used to report a failed reorder (a failed status change already shows its own message).
    const { showToast } = useToast();

    // The spot where the dragged card would land right now, shown as a line in that column.
    // The ref keeps the latest value so the drop handler always saves what the user saw.
    const [dropSlot, setDropSlot] = useState<DropSlot | null>(null);
    const dropSlotRef = useRef<DropSlot | null>(null);

    // Store the task currently selected by the user.
    // A selected Task object means its TaskDialog should be displayed.
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);

    // Store the additional information required by the Kanban task cards.
    const [tags, setTags] = useState<Tag[]>([]);
    const [users, setUsers] = useState<UserListItem[]>([]);
    const [taskTagAssignments, setTaskTagAssignments] = useState<TaskTagAssignment[]>([]);
    const [taskDependencies, setTaskDependencies] = useState<TaskDependency[]>([]);

    // Store whether the additional task information is still being retrieved.
    const [isLoading, setIsLoading] = useState(true);

    // Store an error message if retrieving the additional information fails.
    const [loadError, setLoadError] = useState<string | null>(null);

    // Retrieve the information needed to display the richer Kanban cards.
    useEffect(() => {
        // Prevent state updates if the component is unmounted before
        // the asynchronous database requests finish.
        let isMounted = true;

        async function loadBoardData() {
            try {
                setIsLoading(true);
                setLoadError(null);

                // Retrieve the tags, tag assignments, users and dependencies
                // together instead of waiting for each database request separately.
                const [retrievedTags, retrievedAssignments, retrievedUsers, retrievedDependencies] =
                    await Promise.all([
                        getTags(),
                        getTaskTagAssignments(tasks.map((task) => task.id)),
                        getUsers(),
                        getTaskDependencies()
                    ]);

                if (!isMounted) return;

                setTags(retrievedTags);
                setTaskTagAssignments(retrievedAssignments);
                setUsers(retrievedUsers);
                setTaskDependencies(retrievedDependencies);
            } catch (error) {
                if (!isMounted) return;

                // Convert the error into a readable message for the board.
                setLoadError(error instanceof Error ? error.message : 'Unable to load Kanban task details.');
            } finally {
                if (isMounted) {
                    setIsLoading(false);
                }
            }
        }

        loadBoardData();

        // Clean up the effect when the Kanban Board is unmounted.
        return () => {
            isMounted = false;
        };
    }, [tasks]);

    // Exclude archived, deleted and nested tasks from the main board.
    const activeTasks = tasks.filter((task) => {
        return (task.archived_at === null && task.deleted_at === null && task.parent_task_id === null);
    });

    // Remember the drop spot and update the indicator line only when it actually changes.
    function updateDropSlot(nextSlot: DropSlot | null) {
        dropSlotRef.current = nextSlot;
        setDropSlot((previousSlot) =>
            isSameDropSlot(previousSlot, nextSlot) ? previousSlot : nextSlot,
        );
    }

    // A task is blocked from "Done" while any task it depends on is not finished.
    function hasUnresolvedDependencies(taskId: string): boolean {
        return taskDependencies.some((dependency) => {
            if (dependency.task_id !== taskId) return false;

            const requiredTask = tasks.find((item) => item.id === dependency.depends_on_task_id);

            // Treat a missing prerequisite as unresolved.
            return !requiredTask || requiredTask.status !== 'Done';
        });
    }

    // A new drag starts: make sure no old indicator is left over.
    function handleDragStart() {
        updateDropSlot(null);
    }

    // The pointer moved while dragging: work out which column and position it is over.
    function handleDragMove(event: DragMoveEvent) {
        const { source, target, position } = event.operation;

        // Hide the line when the card is not over one of the five columns.
        if (!source || !target || typeof source.id !== 'string' || typeof target.id !== 'string' ||
            !TASK_STATUSES.includes(target.id as TaskStatus) || !target.element
        ) {
            updateDropSlot(null);
            return;
        }

        const { index, lineTop } = getDropSlot(target.element, source.id, position.current.y);

        updateDropSlot({ status: target.id as TaskStatus, index, lineTop });
    }

    // Handle a task after it has been dropped onto a Kanban column.
    async function handleDragEnd(event: DragEndEvent) {
        // Take the last spot shown by the indicator, then hide the indicator.
        const slot = dropSlotRef.current;
        updateDropSlot(null);

        // Ignore cancelled drag operations.
        if (event.canceled) return;

        const { source, target } = event.operation;

        // A valid drop must have both a dragged task and a destination column.
        if (!source || !target) return;

        // Task IDs and column IDs are strings in this application.
        if (typeof source.id !== 'string' || typeof target.id !== 'string') return;

        // Only accept destinations matching one of the five supported statuses.
        if (!TASK_STATUSES.includes(target.id as TaskStatus)) return;

        const task = tasks.find((item) => item.id === source.id);
        if (!task) return;

        const newStatus = target.id as TaskStatus;
        const statusChanged = task.status !== newStatus;

        // The tasks in the destination column, top to bottom, as the board shows them now.
        const columnTasks = sortTasksByPosition(activeTasks.filter((item) => item.status === newStatus));
        const otherTasks = columnTasks.filter((item) => item.id !== task.id);

        // Use the spot the indicator showed. Without one, a card moved to a new column goes
        // to the top, and a card dropped in its own column stays where it is.
        const slotIndex = slot && slot.status === newStatus ? slot.index : undefined;
        if (slotIndex === undefined && !statusChanged) return;
        const dropIndex = slotIndex ?? 0;

        // Dropped back where it already was: nothing to save.
        if (!statusChanged && dropIndex === columnTasks.findIndex((item) => item.id === task.id)) {
            return;
        }

        const updates = {
            status: newStatus,
            position: calculateDropPosition(otherTasks, dropIndex)
        };

        // Move the card on screen straight away so it stays in its new place instead of
        // sliding back while the database request is still running.
        // A task that cannot be completed yet is left alone: editTask explains why.
        const moveNow = !(newStatus === 'Done' && hasUnresolvedDependencies(task.id));
        if (moveNow) {
            dispatch({ type: 'UPDATE_TASK', payload: { ...task, ...updates } });
        }

        // Reuse the existing task update operation to validate and save the change.
        // The full data refresh is skipped because the card is already updated above.
        const isSaved = await editTask(task.id, updates, {
            refresh: false,
            showToast: statusChanged,
        });

        if (!isSaved) {
            // Saving failed: put the card back where it came from.
            if (moveNow) dispatch({ type: 'UPDATE_TASK', payload: task });
            if (!statusChanged) showToast(`Failed to move "${task.title}".`, 'error');
        }
    }

    return (
        <div>
            {/*
                Drag and Drop Provider manages drag-and-drop interactions
                within the Kanban Board.

                The configured sensors determine how users can initiate
                drag operations using a pointer or keyboard.

                Draggable cards and droppable columns are connected
                through this provider.
            */}
            <DragDropProvider
                onDragStart={handleDragStart}
                onDragMove={handleDragMove}
                onDragEnd={handleDragEnd}
            >
                <div className="kanban-board">
                    {/*
                        TASK_STATUSES contains the five supported task statuses.

                        Mapping through this array creates one Kanban column
                        for each status without repeating the same JSX structure.
                    */}
                    {TASK_STATUSES.map((status) => {
                        // Retrieve only the active tasks belonging to this column.
                        // They are ordered by their saved position, top to bottom.
                        const statusTasks = sortTasksByPosition(
                            activeTasks.filter((task) => task.status === status)
                        );

                        return (
                            <KanbanColumn
                                status={status}
                                key={status}
                                dropLineTop={dropSlot?.status === status ? dropSlot.lineTop : null}
                            >
                                {/*
                                    Each task is displayed using the reusable TaskCard.

                                    The related project, tags, assignee, subtask progress
                                    and unresolved dependencies are matched here and
                                    passed into the card through component props.
                                */}
                                {statusTasks.map((task) => {
                                    // Find the project associated with this task.
                                    const project =
                                        projects.find((item) => item.id === task.project_id) ??
                                        null;

                                    // Find the tag IDs assigned to this task.
                                    const assignedTagIds = taskTagAssignments
                                        .filter((assignment) => assignment.task_id === task.id)
                                        .map((assignment) => assignment.tag_id);

                                    // Retrieve the actual tag records using their IDs.
                                    const assignedTags = tags.filter((tag) => assignedTagIds.includes(tag.id));

                                    // Find the user assigned to this task.
                                    const assignee =
                                        users.find((user) => user.id === task.assignee_id) ?? null;

                                    // Retrieve the direct subtasks belonging to this task.
                                    // Only active subtasks are included in the progress count.
                                    const subtasks = tasks.filter(
                                        (subtask) =>
                                            subtask.parent_task_id === task.id &&
                                            subtask.archived_at === null &&
                                            subtask.deleted_at === null,
                                    );

                                    // Count how many of the subtasks have been completed.
                                    const completedSubtasks = subtasks.filter(
                                        (subtask) => subtask.status === 'Done'
                                    ).length;

                                    // Find prerequisite tasks that have not been completed.
                                    const waitingOn = taskDependencies
                                        .filter((dependency) => dependency.task_id === task.id)
                                        .map((dependency) => {
                                            const requiredTask = tasks.find(
                                                (item) => item.id === dependency.depends_on_task_id
                                            );

                                            // Treat a missing prerequisite as unresolved.
                                            if (!requiredTask || requiredTask.status !== 'Done') {
                                                return requiredTask?.title ?? 'Unavailable task';
                                            }

                                            return null;
                                        })
                                        .filter((title): title is string => title !== null);

                                    return (
                                        <TaskCard
                                            key={task.id}
                                            task={task}
                                            project={project}
                                            tags={assignedTags}
                                            assignee={assignee}
                                            completedSubtasks={completedSubtasks}
                                            totalSubtasks={subtasks.length}
                                            waitingOn={waitingOn}
                                            onClick={() => setSelectedTask(task)}
                                        />
                                    )
                                })}
                            </KanbanColumn>
                        )
                    })}
                </div>
            </DragDropProvider>

            {/* Display additional information loading or retrieval errors. */}
            {isLoading && <p className="kanban-loading">Loading task details...</p>}

            {loadError && (
                <p className="kanban-error">Unable to load some task details: {loadError}</p>
            )}

            {/* Reuse the existing TaskDialog when a task card is selected. */}
            {selectedTask && (
                <TaskDialog task={selectedTask} onClose={() => setSelectedTask(null)} />
            )}
        </div>
    )
}