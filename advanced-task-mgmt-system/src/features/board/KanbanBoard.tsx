import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DragDropProvider } from '@dnd-kit/react';
import { TASK_STATUSES } from '../../types/task';
import type { Task, TaskStatus, TaskDependency } from '../../types/task';
import type { Tag } from '../../types/tag';
import {
    useTaskState,
    useProjectState,
    useDependencyState,
    usePeopleState,
} from '../../state/StateContext';
import { getTags, getTaskTagAssignments } from '../../api/tagApi';
import TaskCard from './TaskCard';
import TaskDialog from '../../components/tasks/TaskDialog';
import KanbanColumn from './KanbanColumn';
import { useTasks } from '../../hooks/useTasks';
import { useToast } from '../../state/ToastContext';
import { calculateDropPosition, sortTasksByPosition } from '../../logic/taskOrdering';
import { getDropSlot, isSameDropSlot, type DropSlot } from './KanbanDropSlot';
import '../../styles/Board.css';

// Extract the drag event types from DragDropProvider so the event handlers
// use the same types as the drag-and-drop library.
type DragDropProps = React.ComponentProps<typeof DragDropProvider>;
type DragMoveEvent = Parameters<NonNullable<DragDropProps['onDragMove']>>[0];
type DragEndEvent = Parameters<NonNullable<DragDropProps['onDragEnd']>>[0];

// Define the information needed to connect a task with one of its assigned tags.
interface TaskTagAssignment {
    task_id: string;
    tag_id: string;
}

// Store the total number of subtasks and how many have been completed.
interface SubtaskProgress {
    total: number;
    completed: number;
}

// Reuse empty values instead of creating new arrays and objects during every render.
const EMPTY_TAGS: Tag[] = [];
const EMPTY_DEPENDENCIES: TaskDependency[] = [];
const EMPTY_PROGRESS: SubtaskProgress = { total: 0, completed: 0 };

// Display the five Kanban columns and their corresponding active tasks.
export default function KanbanBoard() {
    // Retrieve tasks and the dispatch function used to update the application state.
    const { tasks, dispatch } = useTaskState();

    // Retrieve projects used to display project information on task cards.
    const { projects } = useProjectState();

    // Retrieve task dependencies and their loading and error states.
    const { dependencies, isLoadingDependencies, dependencyError } = useDependencyState();

    // Retrieve user profiles and assigned avatar colours for task cards.
    const { users, avatarColors, avatarUrls } = usePeopleState();

    // Get the function used to save task updates and the function used to display notifications.
    const { editTask } = useTasks();
    const { showToast } = useToast();

    // Store the current drop position so the board can display where a dragged task will be placed.
    const [dropSlot, setDropSlot] = useState<DropSlot | null>(null);

    // Keep the latest drop position in a ref so the drag-end handler can access it immediately
    // without waiting for a React state update.
    const dropSlotRef = useRef<DropSlot | null>(null);

    // The scrolling board element, used for edge auto-scroll while dragging.
    const boardRef = useRef<HTMLDivElement>(null);

    // Current sideways scroll speed (negative = left, positive = right, 0 = stop).
    const scrollSpeedRef = useRef(0);
    const scrollFrameRef = useRef<number | null>(null);

    // True while a card is being dragged.
    const [isDragging, setIsDragging] = useState(false);

    // Store the task selected by the user so its details can be opened in the task dialog.
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);

    // Store available tags and the relationships between tasks and their assigned tags.
    const [tags, setTags] = useState<Tag[]>([]);
    const [taskTagAssignments, setTaskTagAssignments] = useState<TaskTagAssignment[]>([]);

    // Track whether the initial tag request is loading and store errors from tag-related requests.
    const [isLoading, setIsLoading] = useState(true);
    const [tagsError, setTagsError] = useState<string | null>(null);
    const [assignmentsError, setAssignmentsError] = useState<string | null>(null);

    // Fetch available tags once when the Kanban board is first mounted.
    // This avoids requesting the same tag data again whenever tasks change.
    useEffect(() => {
        // Track whether this effect is still active before updating component state.
        let isActive = true;

        // Retrieve the available tags from the database.
        async function loadTags() {
            try {
                const retrievedTags = await getTags();

                // Update the tag list only if the component is still active.
                if (isActive) {
                    setTags(retrievedTags);
                    setTagsError(null);
                }
            } catch (error) {
                // Store the error so the board can inform the user if tag loading fails.
                if (isActive) {
                    setTagsError(error instanceof Error ? error.message : 'Unable to load tags.');
                }
            } finally {
                // Stop the loading indicator after the request finishes.
                if (isActive) {
                    setIsLoading(false);
                }
            }
        }

        // Start retrieving the available tags.
        loadTags();

        // Mark the effect as inactive when the component unmounts.
        return () => {
            isActive = false;
        };
    }, []);

    // Create a stable key from the current task IDs.
    // Sorting ensures that changes in task order alone do not trigger another request.
    const taskIdsKey = useMemo(
        () =>
            tasks
                .map((task) => task.id)
                .sort()
                .join(','),
        [tasks],
    );

    // Fetch task-tag assignments only when the set of task IDs changes.
    // This avoids reloading assignments when unrelated task properties are updated.
    useEffect(() => {
        // Skip the request when there are no task IDs to retrieve.
        if (!taskIdsKey) return;

        let isActive = true;

        // Retrieve the tag assignments for the current set of tasks.
        async function loadAssignments() {
            try {
                const assignments = await getTaskTagAssignments(taskIdsKey.split(','));

                // Update the assignments only if this effect is still active.
                if (isActive) {
                    setTaskTagAssignments(assignments);
                    setAssignmentsError(null);
                }
            } catch (error) {
                // Store the error so the board can display a message if loading fails.
                if (isActive) {
                    setAssignmentsError(
                        error instanceof Error
                            ? error.message
                            : 'Unable to load task-tag assignments.',
                    );
                }
            }
        }

        // Start retrieving the task-tag assignments.
        loadAssignments();

        // Prevent outdated requests from updating state after the task ID set changes.
        return () => {
            isActive = false;
        };
    }, [taskIdsKey]);

    // Create lookup Maps so records can be found quickly using their IDs.
    // useMemo prevents these Maps from being recreated unless the source data changes.
    const taskById = useMemo(() => new Map(tasks.map((task) => [task.id, task])), [tasks]);

    // Allow project information to be retrieved using a task's project ID.
    const projectById = useMemo(
        () => new Map(projects.map((project) => [project.id, project])),
        [projects],
    );

    // Allow user profiles to be retrieved using the assigned user's ID.
    const userById = useMemo(() => new Map(users.map((user) => [user.id, user])), [users]);

    // Allow tag information to be retrieved using the tag ID from a task-tag assignment.
    const tagById = useMemo(() => new Map(tags.map((tag) => [tag.id, tag])), [tags]);

    // Group assigned tags by task ID so each task card can retrieve its tags directly.
    const taskTagsByTaskId = useMemo(() => {
        const groupedTags = new Map<string, Tag[]>();

        taskTagAssignments.forEach((assignment) => {
            // Find the tag information using the tag ID from the assignment.
            const tag = tagById.get(assignment.tag_id);

            // Skip assignments whose tag is not available in the current tag list.
            if (!tag) return;

            // Retrieve the existing tag list for this task.
            const taskTags = groupedTags.get(assignment.task_id);

            if (taskTags) {
                // Add the tag to the existing list when the task already has assigned tags.
                taskTags.push(tag);
            } else {
                // Create a new tag list when this is the task's first assigned tag.
                groupedTags.set(assignment.task_id, [tag]);
            }
        });

        return groupedTags;
    }, [taskTagAssignments, tagById]);

    // Group active subtasks by their parent task and calculate their completion progress.
    // Processing all tasks in one pass avoids repeatedly filtering the task array for each card.
    const subtaskProgressByParentId = useMemo(() => {
        const progressByParent = new Map<string, SubtaskProgress>();

        tasks.forEach((task) => {
            // Ignore tasks without a parent and subtasks that are archived or deleted.
            if (!task.parent_task_id || task.archived_at !== null || task.deleted_at !== null) {
                return;
            }

            // Retrieve the existing progress for this parent task, or start with zero counts.
            const progress = progressByParent.get(task.parent_task_id) ?? {
                total: 0,
                completed: 0,
            };

            // Increase the total subtask count.
            progress.total += 1;

            // Increase the completed count when the subtask has a Done status.
            if (task.status === 'Done') {
                progress.completed += 1;
            }

            // Save the updated progress using the parent task ID as the key.
            progressByParent.set(task.parent_task_id, progress);
        });

        return progressByParent;
    }, [tasks]);

    // Group dependencies by the task that has the prerequisite.
    // This allows each task to retrieve its dependencies without scanning the entire dependency list.
    const dependenciesByTaskId = useMemo(() => {
        const groupedDependencies = new Map<string, TaskDependency[]>();

        dependencies.forEach((dependency) => {
            // Retrieve the existing dependency list for the task.
            const taskDependencies = groupedDependencies.get(dependency.task_id);

            if (taskDependencies) {
                // Add the dependency to the existing list.
                taskDependencies.push(dependency);
            } else {
                // Create a new dependency list for the task.
                groupedDependencies.set(dependency.task_id, [dependency]);
            }
        });

        return groupedDependencies;
    }, [dependencies]);

    // Prepare the titles of unfinished prerequisite tasks for each dependent task.
    const waitingOnByTaskId = useMemo(() => {
        const waitingTasks = new Map<string, string>();

        dependenciesByTaskId.forEach((taskDependencies, taskId) => {
            const waitingOn: string[] = [];

            taskDependencies.forEach((dependency) => {
                const requiredTask = taskById.get(dependency.depends_on_task_id);

                // Include the prerequisite title when it is missing or has not been completed.
                if (!requiredTask || requiredTask.status !== 'Done') {
                    waitingOn.push(requiredTask?.title ?? 'Unavailable task');
                }
            });

            // Store the prerequisite titles only when at least one task is still outstanding.
            if (waitingOn.length > 0) {
                waitingTasks.set(taskId, waitingOn.join(', '));
            }
        });

        return waitingTasks;
    }, [dependenciesByTaskId, taskById]);

    // Exclude archived, deleted and nested tasks from the main Kanban board.
    // Subtasks are handled separately through the parent task's progress information.
    const activeTasks = useMemo(
        () =>
            tasks.filter(
                (task) =>
                    task.archived_at === null &&
                    task.deleted_at === null &&
                    task.parent_task_id === null,
            ),
        [tasks],
    );

    // Group active tasks by status and sort each group by its saved position.
    // This avoids filtering and sorting the entire task list separately during rendering.
    const tasksByStatus = useMemo(() => {
        const groupedTasks = new Map<TaskStatus, Task[]>();

        // Create an empty task list for every available Kanban status.
        TASK_STATUSES.forEach((status) => {
            groupedTasks.set(status, []);
        });

        // Place each active task into the column matching its current status.
        activeTasks.forEach((task) => {
            groupedTasks.get(task.status)?.push(task);
        });

        // Sort the tasks in each column according to their saved positions.
        groupedTasks.forEach((columnTasks, status) => {
            groupedTasks.set(status, sortTasksByPosition(columnTasks));
        });

        return groupedTasks;
    }, [activeTasks]);

    // Update the current drop position and its visual indicator.
    const updateDropSlot = useCallback((nextSlot: DropSlot | null) => {
        // Update the ref immediately so drag-end handling can access the latest position.
        dropSlotRef.current = nextSlot;

        // Avoid triggering another render when the drop position has not actually changed.
        setDropSlot((previousSlot) =>
            isSameDropSlot(previousSlot, nextSlot) ? previousSlot : nextSlot,
        );
    }, []);

    // Create a stable callback for opening a task's details.
    // This avoids passing a newly created callback to every task card on each render.
    const handleTaskClick = useCallback((task: Task) => {
        setSelectedTask(task);
    }, []);

    // Check whether a task has any prerequisite that is missing or not yet completed.
    // Tasks with unresolved dependencies cannot be moved to the Done column.
    const hasUnresolvedDependencies = useCallback(
        (taskId: string): boolean => {
            return (dependenciesByTaskId.get(taskId) ?? EMPTY_DEPENDENCIES).some((dependency) => {
                // Retrieve the prerequisite task using its ID.
                const requiredTask = taskById.get(dependency.depends_on_task_id);

                // Treat a missing prerequisite or a task that is not Done as unresolved.
                return !requiredTask || requiredTask.status !== 'Done';
            });
        },
        [dependenciesByTaskId, taskById],
    );

    // How close to the edge (px) the pointer must be before the board scrolls,
    // and the fastest speed (px per frame).
    const EDGE_SIZE = 80;
    const MAX_SCROLL_SPEED = 18;

    // Keep scrolling the board every frame while the speed is not 0.
    const startAutoScroll = useCallback(() => {
        // Prevent multiple animation loops from running at the same time.
        if (scrollFrameRef.current !== null) return;

        const tick = () => {
            const board = boardRef.current;

            // Move the board horizontally while the pointer is near an edge.
            if (board && scrollSpeedRef.current !== 0) {
                board.scrollLeft += scrollSpeedRef.current;
            }

            // Schedule the next animation frame to keep the scrolling smooth.
            scrollFrameRef.current = requestAnimationFrame(tick);
        };

        scrollFrameRef.current = requestAnimationFrame(tick);
    }, []);

    const stopAutoScroll = useCallback(() => {
        // Reset the scroll speed so the board stops moving.
        scrollSpeedRef.current = 0;

        // Cancel the current animation frame and clear its reference.
        if (scrollFrameRef.current !== null) {
            cancelAnimationFrame(scrollFrameRef.current);
            scrollFrameRef.current = null;
        }
    }, []);

    // Work out the scroll speed from how close the pointer is to the left or right edge.
    const updateAutoScroll = useCallback((pointerX: number) => {
        const board = boardRef.current;
        if (!board) return;

        // Get the board's visible boundaries to check the pointer's distance from each edge.
        const rect = board.getBoundingClientRect();
        let speed = 0;

        if (pointerX < rect.left + EDGE_SIZE) {
            // Closer to the edge = faster.
            const strength = Math.min(1, (rect.left + EDGE_SIZE - pointerX) / EDGE_SIZE);
            speed = -MAX_SCROLL_SPEED * strength;
        } else if (pointerX > rect.right - EDGE_SIZE) {
            const strength = Math.min(1, (pointerX - (rect.right - EDGE_SIZE)) / EDGE_SIZE);
            speed = MAX_SCROLL_SPEED * strength;
        }

        // Save the calculated speed for the animation loop to use.
        scrollSpeedRef.current = speed;
    }, []);

    // Make sure the scrolling loop stops if the board is removed.
    useEffect(() => stopAutoScroll, [stopAutoScroll]);

    // Clear the previous drop indicator when a drag operation begins.
    const handleDragStart = useCallback(() => {
        updateDropSlot(null);
        setIsDragging(true);
        startAutoScroll();
    }, [updateDropSlot, startAutoScroll]);

    // Track the dragged task's position and calculate where it would be placed.
    const handleDragMove = useCallback(
        (event: DragMoveEvent) => {
            const { source, target, position } = event.operation;

            // Update the horizontal scroll speed using the pointer's current X position.
            updateAutoScroll(position.current.x);

            // Make sure the dragged item and target element exist before calculating its drop position.
            if (
                !source ||
                !target ||
                typeof source.id !== 'string' ||
                typeof target.id !== 'string' ||
                !TASK_STATUSES.includes(target.id as TaskStatus) ||
                !target.element
            ) {
                // Clear the indicator when the dragged item is not over a valid column.
                updateDropSlot(null);
                return;
            }

            // Calculate the insertion index and position of the card-shaped placeholder.
            const { index, placeholderHeight } = getDropSlot(
                target.element,
                source.id,
                position.current.y,
            );

            // Update the indicator with the target column and calculated insertion position.
            updateDropSlot({
                status: target.id as TaskStatus,
                index,
                draggedTaskId: source.id,
                placeholderHeight,
            });
        },
        [updateDropSlot, updateAutoScroll],
    );

    // Handle the final task position when the user releases the dragged task.
    const handleDragEnd = useCallback(
        async (event: DragEndEvent) => {
            // Stop auto-scrolling and remove the dragging visual state.
            stopAutoScroll();
            setIsDragging(false);

            // Read the most recent drop position before clearing its visual indicator.
            const slot = dropSlotRef.current;
            updateDropSlot(null);

            // Do not update anything when the drag operation was cancelled.
            if (event.canceled) return;

            const { source, target } = event.operation;

            // Stop if the drag event does not contain both a dragged item and a target.
            if (!source || !target) return;

            // Confirm that the IDs are strings and the target matches a valid task status.
            if (typeof source.id !== 'string' || typeof target.id !== 'string') return;
            if (!TASK_STATUSES.includes(target.id as TaskStatus)) return;

            // Find the dragged task using its ID.
            const task = taskById.get(source.id);

            // Stop if the task cannot be found in the current task list.
            if (!task) return;

            const newStatus = target.id as TaskStatus;
            const statusChanged = task.status !== newStatus;

            // Prevent moving a task to Done when dependency information is still loading or unavailable.
            if (newStatus === 'Done' && (isLoadingDependencies || dependencyError)) {
                showToast('Unable to verify task dependencies. Please try again.', 'error');
                return;
            }

            // Get the tasks already in the destination column, excluding the dragged task.
            const columnTasks = tasksByStatus.get(newStatus) ?? [];
            const otherTasks = columnTasks.filter((item) => item.id !== task.id);

            // Use the calculated drop index when the placeholder belongs to the destination column.
            const slotIndex = slot && slot.status === newStatus ? slot.index : undefined;

            // Ignore the operation when the task has not changed columns and no valid drop position exists.
            if (slotIndex === undefined && !statusChanged) return;

            const dropIndex = slotIndex ?? 0;

            // Ignore the operation when the task is already at the selected position.
            if (
                !statusChanged &&
                dropIndex === columnTasks.findIndex((item) => item.id === task.id)
            ) {
                return;
            }

            // Prepare the new status and position to be saved.
            const updates = {
                status: newStatus,
                position: calculateDropPosition(otherTasks, dropIndex),
            };

            // Only move the task immediately when its prerequisites allow it.
            const moveNow = !(newStatus === 'Done' && hasUnresolvedDependencies(task.id));

            if (moveNow) {
                // Update the local state first so the board responds immediately to the user's action.
                dispatch({ type: 'UPDATE_TASK', payload: { ...task, ...updates } });
            }

            // Save the task changes and avoid an additional refresh because the local state is already updated.
            const isSaved = await editTask(task.id, updates, {
                refresh: false,
                showToast: statusChanged,
            });

            if (!isSaved) {
                // Restore the original task if the database update fails.
                if (moveNow) {
                    dispatch({ type: 'UPDATE_TASK', payload: task });
                }

                // Display an error when saving a position-only change fails.
                if (!statusChanged) {
                    showToast(`Failed to move "${task.title}".`, 'error');
                }
            }
        },
        [
            stopAutoScroll,
            updateDropSlot,
            taskById,
            tasksByStatus,
            isLoadingDependencies,
            dependencyError,
            showToast,
            dispatch,
            hasUnresolvedDependencies,
            editTask,
        ],
    );

    // Combine tag loading errors so the board can display one message.
    const loadError = tagsError ?? assignmentsError;

    return (
        <div>
            <DragDropProvider
                onDragStart={handleDragStart}
                onDragMove={handleDragMove}
                onDragEnd={handleDragEnd}
            >
                <div
                    ref={boardRef}
                    className={`kanban-board${isDragging ? ' kanban-board-dragging' : ''}`}
                >
                    {/* Create one Kanban column for each available task status. */}
                    {TASK_STATUSES.map((status) => {
                        // Retrieve the already-grouped and sorted tasks for this column.
                        const statusTasks = tasksByStatus.get(status) ?? [];

                        // Find the dragged task's original position in this column.
                        const draggedTaskIndex = statusTasks.findIndex(
                            (task) => task.id === dropSlot?.draggedTaskId,
                        );

                        // Adjust the placeholder index when the dragged task is still in this column.
                        const placeholderIndex =
                            dropSlot?.status === status
                                ? dropSlot.index +
                                  (draggedTaskIndex !== -1 && draggedTaskIndex <= dropSlot.index
                                      ? 1
                                      : 0)
                                : null;

                        return (
                            <KanbanColumn
                                status={status}
                                key={status}
                                // Display the drop placeholder only in the column currently being targeted.
                                dropPlaceholderIndex={placeholderIndex}
                                dropPlaceholderHeight={
                                    dropSlot?.status === status
                                        ? dropSlot.placeholderHeight
                                        : undefined
                                }
                            >
                                {/* Render the task cards belonging to the current status. */}
                                {statusTasks.map((task) => {
                                    // Retrieve the assigned project, or use null when the task has no assigned project.
                                    const project = task.project_id
                                        ? (projectById.get(task.project_id) ?? null)
                                        : null;

                                    // Retrieve the assigned user, or use null when the task has no assignee.
                                    const assignee = task.assignee_id
                                        ? (userById.get(task.assignee_id) ?? null)
                                        : null;

                                    // Retrieve the subtask progress, or use zero counts when there are no subtasks.
                                    const progress =
                                        subtaskProgressByParentId.get(task.id) ?? EMPTY_PROGRESS;

                                    return (
                                        <TaskCard
                                            key={task.id}
                                            task={task}
                                            project={project}
                                            // Retrieve the tags assigned to this task.
                                            tags={taskTagsByTaskId.get(task.id) ?? EMPTY_TAGS}
                                            assignee={assignee}
                                            // Use the assigned user's avatar colour, with grey as the fallback.
                                            assigneeAvatarColor={
                                                assignee
                                                    ? (avatarColors[assignee.id] ?? '#808080')
                                                    : '#808080'
                                            }
                                            assigneeAvatarUrl={
                                                assignee ? (avatarUrls[assignee.id] ?? null) : null
                                            }
                                            completedSubtasks={progress.completed}
                                            totalSubtasks={progress.total}
                                            // Display unfinished prerequisite titles on the task card.
                                            waitingOn={waitingOnByTaskId.get(task.id) ?? ''}
                                            onClick={handleTaskClick}
                                        />
                                    );
                                })}
                            </KanbanColumn>
                        );
                    })}
                </div>
            </DragDropProvider>

            {/* Display a loading message while the initial tag request is running. */}
            {isLoading && <p className="kanban-loading">Loading task details...</p>}

            {/* Inform the user when tag information or task-tag assignments cannot be loaded. */}
            {loadError && (
                <p className="kanban-error">Unable to load some task details: {loadError}</p>
            )}

            {/* Open the task details dialog when a task has been selected. */}
            {selectedTask && (
                <TaskDialog task={selectedTask} onClose={() => setSelectedTask(null)} />
            )}
        </div>
    );
}
