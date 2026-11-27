import { supabase } from './supabase';
import type { Task } from '../types/task';
import { addAuditLog } from './auditApi';
import type { AuditChange } from '../types/audit';
import {
    canAddChecklistItem,
    getTaskDepth,
    MAX_CHECKLIST_DEPTH,
    validateChecklistTitle,
} from '../logic/checklistRules';
import { getTaskTagIds, saveTaskTagIds } from './tagApi';

// Fields that can be supplied when creating a task.
export type CreateTaskInput = Pick<Task, 'title' | 'priority' | 'status'> &
    Partial<
        Pick<
            Task,
            | 'project_id'
            | 'section_id'
            | 'parent_task_id'
            | 'assignee_id'
            | 'recurrence_source_id'
            | 'description'
            | 'start_date'
            | 'due_date'
            | 'recurrence'
            | 'position'
        >
    >;

// Allow existing task fields to be updated without requiring every field.
export type UpdateTaskInput = Partial<CreateTaskInput>;

// Extract the date portion to avoid comparing different timestamp formats.
function getDateOnly(value: unknown) {
    if (typeof value !== 'string') {
        return value;
    }

    return value.slice(0, 10);
}

// Identify which task fields have changed.
function getTaskChanges(
    previous: Task,
    updates: UpdateTaskInput,
): Record<string, AuditChange> | null {
    const changes: Record<string, AuditChange> = {};

    for (const [key, newValue] of Object.entries(updates)) {
        // Moving a card up or down a column is not worth an audit entry.
        // A status change made by the same drag is still recorded.
        if (key === 'position') continue;

        const oldValue = previous[key as keyof Task];

        // Compare only the date portion for date fields.
        const hasChanged =
            key === 'start_date' || key === 'due_date'
                ? getDateOnly(oldValue) !== getDateOnly(newValue)
                : oldValue !== newValue;

        if (hasChanged) {
            changes[key] = {
                old: oldValue,
                new: newValue,
            };
        }
    }

    return Object.keys(changes).length > 0 ? changes : null;
}

// Retrieve all active tasks, excluding records that have been soft-deleted.
export async function getTasks(): Promise<Task[]> {
    const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .is('deleted_at', null) // Prevents updating soft-deleted tasks.
        .order('created_at', { ascending: false });

    if (error) throw error; // Return the database error if the request fails.
    return (data ?? []) as Task[]; // Return an empty array when no tasks are found.
}

// Retrieve specific tasks and their parent tasks for activity history.
export async function getTasksByIds(taskIds: string[]): Promise<Task[]> {
    if (taskIds.length === 0) return [];

    const allTasks: Task[] = [];
    const retrievedIds = new Set<string>();
    let pendingIds = [...new Set(taskIds)];

    // Continue retrieving parent tasks until the hierarchy is complete.
    while (pendingIds.length > 0) {
        const { data, error } = await supabase.from('tasks').select('*').in('id', pendingIds);

        if (error) throw error;

        const retrievedTasks = (data ?? []) as Task[];

        for (const task of retrievedTasks) {
            if (!retrievedIds.has(task.id)) {
                allTasks.push(task);
                retrievedIds.add(task.id);
            }
        }

        // Retrieve the parent tasks that have not already been loaded.
        pendingIds = [
            ...new Set(
                retrievedTasks
                    .map((task) => task.parent_task_id)
                    .filter((id): id is string => id !== null && !retrievedIds.has(id)),
            ),
        ];
    }

    return allTasks;
}

// Check whether an active task has already generated its next occurrence.
export async function getRecurringOccurrence(sourceTaskId: string): Promise<Task | null> {
    const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('recurrence_source_id', sourceTaskId)
        .is('deleted_at', null)
        .maybeSingle();

    if (error) throw error;

    return data as Task | null;
}

type RecurringTaskNode = {
    task: Task;
    children: RecurringTaskNode[];
};

// Create the next recurring task and copy its tags and subtask hierarchy.
export async function createRecurringOccurrence(
    sourceTask: Task,
    nextTask: CreateTaskInput,
): Promise<Task> {
    // Retrieve all active tasks to identify the complete subtask hierarchy.
    const { data, error } = await supabase.from('tasks').select('*').is('deleted_at', null);

    if (error) throw error;

    const activeTasks = (data ?? []) as Task[];

    // Build a map of subtasks belonging to each parent.
    const childrenByParent = new Map<string, Task[]>();

    for (const task of activeTasks) {
        if (task.parent_task_id === null) continue;

        const children = childrenByParent.get(task.parent_task_id) ?? [];
        children.push(task);
        childrenByParent.set(task.parent_task_id, children);
    }

    // Collect all descendants while preserving their hierarchy.
    function buildSubtaskTree(parentId: string, visited: Set<string>): RecurringTaskNode[] {
        const children = childrenByParent.get(parentId) ?? [];

        return children.map((child) => {
            if (visited.has(child.id)) {
                throw new Error('Circular subtask relationship detected.');
            }

            const nextVisited = new Set(visited);
            nextVisited.add(child.id);

            return {
                task: child,
                children: buildSubtaskTree(child.id, nextVisited),
            };
        });
    }

    const subtaskTree = buildSubtaskTree(sourceTask.id, new Set([sourceTask.id]));

    // Create the next main task.
    const createdTask = await createTask(nextTask);

    // Copy the original task's tags.
    const sourceTagIds = await getTaskTagIds(sourceTask.id);
    await saveTaskTagIds(createdTask.id, sourceTagIds);

    // Copy each subtask under its corresponding new parent.
    async function copySubtasks(nodes: RecurringTaskNode[], newParentId: string): Promise<void> {
        for (const node of nodes) {
            const original = node.task;

            const copiedSubtask = await createTask({
                title: original.title,
                description: original.description,
                priority: original.priority,
                status: 'To Do',
                project_id: original.project_id,
                section_id: original.section_id,
                parent_task_id: newParentId,
                assignee_id: original.assignee_id,
                start_date: null,
                due_date: null,
                recurrence: original.recurrence,
                position: original.position,
            });

            // Preserve the original subtask's tag assignments.
            const subtaskTagIds = await getTaskTagIds(original.id);
            await saveTaskTagIds(copiedSubtask.id, subtaskTagIds);

            await copySubtasks(node.children, copiedSubtask.id);
        }
    }

    await copySubtasks(subtaskTree, createdTask.id);

    return createdTask;
}

// Insert a new task and return the created database record.
export async function createTask(
    task: CreateTaskInput,
    auditAction: 'created' | 'duplicated' = 'created',
    auditChanges?: Record<string, AuditChange>,
): Promise<Task> {
    // Validate checklist items before inserting them into Supabase.
    if (task.parent_task_id) {
        // Retrieve active tasks so the parent hierarchy can be checked.
        const { data: tasksData, error: tasksError } = await supabase
            .from('tasks')
            .select('*')
            .is('deleted_at', null);

        if (tasksError) {
            throw tasksError;
        }

        const currentTasks = (tasksData ?? []) as Task[];

        // Find the proposed parent task.
        const parentTask = currentTasks.find((item) => item.id === task.parent_task_id);

        if (!parentTask) {
            throw new Error('Unable to find the parent task.');
        }

        // Prevent checklist items from exceeding the maximum nesting depth.
        if (!canAddChecklistItem(parentTask, currentTasks)) {
            throw new Error('Unable to add checklist at this nesting level.');
        }

        // Prevent empty checklist item titles.
        if (!validateChecklistTitle(task.title)) {
            throw new Error('Checklist title cannot be empty.');
        }
    }

    // Generate an ID so the newly inserted task can be retrieved directly.
    const taskId = crypto.randomUUID();

    // Insert the task without requesting the returned row.
    const { error: insertError } = await supabase.from('tasks').insert({
        ...task,
        id: taskId,
    });

    if (insertError) {
        throw insertError;
    }

    // Retrieve the newly created task using its unique ID.
    const { data, error: selectError } = await supabase
        .from('tasks')
        .select('*')
        .eq('id', taskId)
        .single();

    if (selectError) {
        throw selectError;
    }

    if (!data) {
        throw new Error('Unable to retrieve the created task.');
    }

    const createdTask = data as Task;

    // Record the successful task creation or duplication.
    await addAuditLog({
        entity: 'task',
        entityId: createdTask.id,
        action: auditAction,
        changes: auditChanges ?? {
            title: {
                old: null,
                new: createdTask.title,
            },
        },
    });

    return createdTask;
}

// Collect a task's descendants and calculate their deepest level.
function getDescendantInfo(taskId: string, tasks: Task[]): { ids: Set<string>; depth: number } {
    let maxDepth = 0;
    const descendants = new Set<string>();
    const childrenByParentId = new Map<string, Task[]>();

    for (const task of tasks) {
        if (task.parent_task_id === null) continue;

        const children = childrenByParentId.get(task.parent_task_id) ?? [];
        children.push(task);
        childrenByParentId.set(task.parent_task_id, children);
    }

    const queue: { id: string; depth: number }[] = [{ id: taskId, depth: 0 }];
    const visitedTaskIds = new Set<string>([taskId]);

    for (let index = 0; index < queue.length; index++) {
        const current = queue[index];
        const children = childrenByParentId.get(current.id) ?? [];

        for (const child of children) {
            // Prevent an invalid circular relationship.
            if (visitedTaskIds.has(child.id)) {
                throw new Error('Circular checklist relationship detected.');
            }

            visitedTaskIds.add(child.id);
            descendants.add(child.id);

            const childDepth = current.depth + 1;
            maxDepth = Math.max(maxDepth, childDepth);
            queue.push({ id: child.id, depth: childDepth });
        }
    }

    return { ids: descendants, depth: maxDepth };
}

// Update a task by ID while validating checklist relationships.
export async function updateTask(
    taskId: string,
    updates: UpdateTaskInput,
    additionalAuditChanges: Record<string, AuditChange> = {},
): Promise<Task> {
    // Retrieve the task before making changes.
    const { data: previousData, error: previousError } = await supabase
        .from('tasks')
        .select('*')
        .eq('id', taskId)
        .is('deleted_at', null)
        .single();

    if (previousError) throw previousError;

    if (!previousData) {
        throw new Error('Unable to retrieve the existing task.');
    }

    const previousTask = previousData as Task;

    // Validate checklist-specific changes.
    const isChecklistItem =
        updates.parent_task_id !== undefined
            ? updates.parent_task_id !== null
            : previousTask.parent_task_id !== null;

    if (isChecklistItem) {
        // Prevent empty checklist titles.
        const title = updates.title ?? previousTask.title;

        if (!validateChecklistTitle(title)) {
            throw new Error('Checklist title cannot be empty.');
        }
    }

    // Validate the parent relationship if it is being changed.
    if (updates.parent_task_id !== undefined) {
        if (updates.parent_task_id === taskId) {
            throw new Error('A task cannot be its own parent.');
        }

        if (updates.parent_task_id !== null) {
            const { data: tasksData, error: tasksError } = await supabase
                .from('tasks')
                .select('*')
                .is('deleted_at', null);

            if (tasksError) throw tasksError;

            const currentTasks = (tasksData ?? []) as Task[];

            const parentTask = currentTasks.find((item) => item.id === updates.parent_task_id);

            if (!parentTask) {
                throw new Error('Unable to find the parent task.');
            }

            const descendants = getDescendantInfo(taskId, currentTasks);

            if (descendants.ids.has(parentTask.id)) {
                throw new Error('A task cannot be moved under its own descendant.');
            }

            // Check the maximum depth after moving the task.
            const parentDepth = getTaskDepth(parentTask, currentTasks);

            if (parentDepth + 1 + descendants.depth > MAX_CHECKLIST_DEPTH) {
                throw new Error('Moving this task would exceed the maximum nesting depth.');
            }

            // Check whether the new parent can contain checklist items.
            if (!canAddChecklistItem(parentTask, currentTasks)) {
                throw new Error('Unable to use this parent at the selected nesting level.');
            }
        }
    }

    // Determine whether the project or section assignment has changed.
    const projectChanged =
        updates.project_id !== undefined && updates.project_id !== previousTask.project_id;

    const sectionChanged =
        updates.section_id !== undefined && updates.section_id !== previousTask.section_id;

    const assignmentChanged = projectChanged || sectionChanged;

    // Keep the existing section only when the project has not changed.
    const nextProjectId =
        updates.project_id !== undefined ? updates.project_id : previousTask.project_id;

    const nextSectionId =
        updates.section_id !== undefined
            ? updates.section_id
            : projectChanged
              ? null
              : previousTask.section_id;

    // Include any automatically cleared section in the audit changes.
    const effectiveUpdates: UpdateTaskInput = assignmentChanged
        ? {
              ...updates,
              project_id: nextProjectId,
              section_id: nextSectionId,
          }
        : updates;

    const changes = getTaskChanges(previousTask, effectiveUpdates);

    // Preserve the task's original title for its activity history.
    if (changes) {
        changes.entity_name = {
            old: previousTask.title,
            new: previousTask.title,
        };
    }

    // Update the task and all its descendants when assignments change.
    if (assignmentChanged) {
        const { error: assignmentError } = await supabase.rpc('update_task_project_assignment', {
            p_task_id: taskId,
            p_project_id: nextProjectId,
            p_section_id: nextSectionId,
        });

        if (assignmentError) throw assignmentError;
    }

    // Update the remaining task fields separately from project assignments.
    const {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        project_id: _projectId,
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        section_id: _sectionId,
        ...remainingUpdates
    } = effectiveUpdates;

    let updatedTask: Task;

    if (Object.keys(remainingUpdates).length > 0) {
        const { data, error } = await supabase
            .from('tasks')
            .update(remainingUpdates)
            .eq('id', taskId)
            .is('deleted_at', null)
            .select('*')
            .single();

        if (error) throw error;

        if (!data) {
            throw new Error('Unable to retrieve the updated task.');
        }

        updatedTask = data as Task;
    } else {
        // Retrieve the task after the assignment function has updated it.
        const { data, error } = await supabase
            .from('tasks')
            .select('*')
            .eq('id', taskId)
            .is('deleted_at', null)
            .single();

        if (error) throw error;

        if (!data) {
            throw new Error('Unable to retrieve the updated task.');
        }

        updatedTask = data as Task;
    }

    // Combine task field changes with any additional audit changes.
    const auditChanges = {
        ...(changes ?? {}),
        ...additionalAuditChanges,
    };

    // Preserve the task title for the activity history.
    if (Object.keys(auditChanges).length > 0) {
        auditChanges.entity_name = {
            old: previousTask.title,
            new: updatedTask.title,
        };
    }

    // Standalone task reassignment is already recorded elsewhere.
    if (previousTask.project_id === null && previousTask.assignee_id !== updatedTask.assignee_id) {
        delete auditChanges.assignee_id;
    }

    // Do not create an audit entry if there are no meaningful changes.
    const hasMeaningfulChanges = Object.keys(auditChanges).some((key) => key !== 'entity_name');

    if (hasMeaningfulChanges) {
        await addAuditLog({
            entity: 'task',
            entityId: taskId,
            action: 'updated',
            changes: auditChanges,
        });
    }

    return updatedTask;
}

// Soft-delete a task and all its active descendants.
export async function deleteTask(taskId: string): Promise<Task> {
    // Retrieve active tasks to identify the complete checklist hierarchy.
    const { data: tasksData, error: tasksError } = await supabase
        .from('tasks')
        .select('*')
        .is('deleted_at', null);

    if (tasksError) throw tasksError;

    const currentTasks = (tasksData ?? []) as Task[];

    // Check that the selected task exists.
    const selectedTask = currentTasks.find((task) => task.id === taskId);

    if (!selectedTask) {
        throw new Error('Unable to find the task to delete.');
    }

    // Collect all descendants belonging to the selected task.
    const descendants = getDescendantInfo(taskId, currentTasks);

    const taskIds = [taskId, ...descendants.ids];
    const deletedAt = new Date().toISOString();

    // Soft-delete the selected task and its descendants together.
    const { data, error } = await supabase
        .from('tasks')
        .update({ deleted_at: deletedAt })
        .in('id', taskIds)
        .is('deleted_at', null)
        .select('*');

    if (error) throw error;

    const deletedTasks = (data ?? []) as Task[];

    const deletedTask = deletedTasks.find((task) => task.id === taskId);

    if (!deletedTask) {
        throw new Error('Unable to delete the selected task.');
    }

    // Record the deletion and preserve the task title in its history.
    await addAuditLog({
        entity: 'task',
        entityId: taskId,
        action: 'deleted',
        changes: {
            title: {
                old: selectedTask.title,
                new: null,
            },
        },
    });

    return deletedTask;
}

// Restore a deleted task and its descendants deleted at the same time.
export async function restoreTask(taskId: string): Promise<Task[]> {
    // Retrieve tasks so the deleted checklist hierarchy can be identified.
    const { data: tasksData, error: tasksError } = await supabase.from('tasks').select('*');

    if (tasksError) throw tasksError;

    const currentTasks = (tasksData ?? []) as Task[];

    const selectedTask = currentTasks.find(
        (task) => task.id === taskId && task.deleted_at !== null,
    );

    if (!selectedTask) {
        throw new Error('Unable to find the deleted task to restore.');
    }

    // Find descendants belonging to the selected task.
    const descendants = getDescendantInfo(taskId, currentTasks);

    // Only restore descendants deleted together with the selected task.
    const taskIdsToRestore = [
        taskId,
        ...Array.from(descendants.ids).filter((id) => {
            const descendant = currentTasks.find((task) => task.id === id);

            return descendant?.deleted_at === selectedTask.deleted_at;
        }),
    ];

    // Restore the selected task and its matching descendants.
    const { data, error } = await supabase
        .from('tasks')
        .update({ deleted_at: null })
        .in('id', taskIdsToRestore)
        .not('deleted_at', 'is', null)
        .select('*');

    if (error) throw error;

    const restoredTasks = (data ?? []) as Task[];

    const restoredTask = restoredTasks.find((task) => task.id === taskId);

    if (!restoredTask) {
        throw new Error('Unable to restore the selected task.');
    }

    // Record the restoration and preserve the task title.
    await addAuditLog({
        entity: 'task',
        entityId: taskId,
        action: 'restored',
        changes: {
            title: {
                old: null,
                new: restoredTask.title,
            },
        },
    });

    return restoredTasks;
}

// Create a duplicate task using the original task's details.
export async function duplicateTask(task: Task): Promise<Task> {
    const {
        data: { user },
        error: userError,
    } = await supabase.auth.getUser();

    if (userError) throw userError;

    if (!user) {
        throw new Error('You must be logged in to duplicate a task.');
    }

    const tagIds = await getTaskTagIds(task.id);

    // Default to the current user for standalone and personal tasks.
    let assigneeId: string | null = user.id;

    if (task.project_id !== null) {
        const { data: project, error: projectError } = await supabase
            .from('projects')
            .select('team_id')
            .eq('id', task.project_id)
            .single();

        if (projectError) throw projectError;

        if (project.team_id !== null) {
            // Preserve the original assignee if they are eligible.
            const { data: team, error: teamError } = await supabase
                .from('teams')
                .select('created_by')
                .eq('id', project.team_id)
                .single();

            if (teamError) throw teamError;

            // Check membership only when the original assignee is not the team creator.
            let originalAssigneeEligible = task.assignee_id === null;

            if (task.assignee_id === team.created_by) {
                originalAssigneeEligible = true;
            } else if (task.assignee_id !== null) {
                const { data: membership, error: membershipError } = await supabase
                    .from('team_members')
                    .select('user_id')
                    .eq('team_id', project.team_id)
                    .eq('user_id', task.assignee_id)
                    .maybeSingle();

                if (membershipError) throw membershipError;

                originalAssigneeEligible = membership !== null;
            }

            // Preserve the original assignee when they are eligible.
            if (originalAssigneeEligible) {
                assigneeId = task.assignee_id;
            }
        }
    }

    // Append (Copy) to the current task title.
    const duplicateTitle = `${task.title} (Copy)`;

    const duplicate: CreateTaskInput = {
        title: duplicateTitle,
        priority: task.priority,
        status: task.status,
        project_id: task.project_id,
        section_id: task.section_id,
        parent_task_id: task.parent_task_id,
        assignee_id: assigneeId,
        description: task.description,
        start_date: task.start_date,
        due_date: task.due_date,
        recurrence: task.recurrence,
    };

    const duplicatedTask = await createTask(duplicate, 'duplicated', {
        title: {
            old: task.title,
            new: duplicateTitle,
        },
    });

    await saveTaskTagIds(duplicatedTask.id, tagIds);

    return duplicatedTask;
}

// Archive a task and record the activity.
export async function archiveTask(taskId: string): Promise<Task> {
    const { data, error } = await supabase
        .from('tasks')
        .update({ archived_at: new Date().toISOString() })
        .eq('id', taskId)
        .is('deleted_at', null)
        .is('archived_at', null)
        .select('*')
        .single();

    if (error) throw error;

    const archivedTask = data as Task;

    // Record the archived task's title in its activity history.
    await addAuditLog({
        entity: 'task',
        entityId: taskId,
        action: 'archived',
        changes: {
            title: {
                old: null,
                new: archivedTask.title,
            },
        },
    });

    return archivedTask;
}

// Restore an archived task and record the activity.
export async function restoreArchivedTask(taskId: string): Promise<Task> {
    const { data, error } = await supabase
        .from('tasks')
        .update({ archived_at: null })
        .eq('id', taskId)
        .is('deleted_at', null)
        .not('archived_at', 'is', null)
        .select('*')
        .single();

    if (error) throw error;

    const restoredTask = data as Task;

    // Record the restoration and preserve the archived task's title.
    await addAuditLog({
        entity: 'task',
        entityId: taskId,
        action: 'restored',
        changes: {
            title: {
                old: null,
                new: restoredTask.title,
            },
        },
    });

    return restoredTask;
}
