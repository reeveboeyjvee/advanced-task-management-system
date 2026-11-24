import type { UserListItem } from '../types/user';
import type { ProjectDataExport } from '../logic/importValidation';

// Convert a value into a valid CSV cell.
// Quotation marks, commas and line breaks must be handled correctly.
function escapeCsvValue(value: string | null | undefined): string {
    const text = value ?? '';

    // Prefix formula-like values to reduce spreadsheet formula injection risks.
    const safeText = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;

    return `"${safeText.replace(/"/g, '""')}"`;
}

// Convert retrieved project data into CSV content.
// The data and user profiles are supplied by the API layer.
export function convertProjectDataToCsv(
    exportData: ProjectDataExport,
    users: UserListItem[],
): string {
    const { projects, sections, tasks, tags, taskTags, taskDependencies } = exportData.data;

    // Create lookup maps to find related records efficiently.
    const projectsById = new Map(projects.map((project) => [project.id, project]));
    const sectionsById = new Map(sections.map((section) => [section.id, section]));
    const tasksById = new Map(tasks.map((task) => [task.id, task]));
    const tagsById = new Map(tags.map((tag) => [tag.id, tag]));
    const usersById = new Map(users.map((user) => [user.id, user]));

    // Group tag assignments by task ID.
    // This allows multiple tag names to be collected for the same task.
    const tagsByTaskId = new Map<string, string[]>();

    for (const assignment of taskTags) {
        const tag = tagsById.get(assignment.tag_id);

        // Skip the assignment if its tag cannot be found.
        if (!tag) continue;

        const taskTagNames = tagsByTaskId.get(assignment.task_id) ?? [];

        // Include the tag name and ID so the CSV reference is identifiable.
        taskTagNames.push(`${tag.name} (${tag.id})`);

        tagsByTaskId.set(assignment.task_id, taskTagNames);
    }

    // Group dependencies by the task that has the dependency.
    const dependenciesByTaskId = new Map<string, string[]>();

    for (const dependency of taskDependencies) {
        const dependentTask = tasksById.get(dependency.depends_on_task_id);

        // Skip the dependency if its related task cannot be found.
        if (!dependentTask) continue;

        const taskDependenciesList = dependenciesByTaskId.get(dependency.task_id) ?? [];

        // Store a readable task reference containing its title and ID.
        taskDependenciesList.push(`${dependentTask.title} (${dependentTask.id})`);

        dependenciesByTaskId.set(dependency.task_id, taskDependenciesList);
    }

    // Convert a task ID into a readable task reference.
    function getTaskReference(taskId: string | null): string {
        if (!taskId) return '';

        const task = tasksById.get(taskId);

        return task ? `${task.title} (${task.id})` : `Unknown task (${taskId})`;
    }

    // Define the columns included in the CSV file.
    // The order must match the order of values in each row.
    const headers = [
        'Task ID',
        'Task Title',
        'Description',
        'Project',
        'Project ID',
        'Section',
        'Section ID',
        'Parent Task',
        'Parent Task ID',
        'Assignee',
        'Assignee Email',
        'Priority',
        'Status',
        'Start Date',
        'Due Date',
        'Recurrence',
        'Tags',
        'Depends On',
        'Archived At',
        'Deleted At',
        'Created At',
        'Updated At',
    ];

    // Convert each task and its related records into a CSV row.
    const rows = tasks.map((task) => {
        const project = task.project_id ? projectsById.get(task.project_id) : undefined;
        const section = task.section_id ? sectionsById.get(task.section_id) : undefined;
        const assignee = task.assignee_id ? usersById.get(task.assignee_id) : undefined;
        const taskTagNames = tagsByTaskId.get(task.id) ?? [];
        const taskDependencyNames = dependenciesByTaskId.get(task.id) ?? [];

        return [
            task.id,
            task.title,
            task.description,
            project?.name ?? '',
            task.project_id,
            section?.name ?? '',
            task.section_id,
            getTaskReference(task.parent_task_id),
            task.parent_task_id,
            assignee?.name ?? '',
            assignee?.email ?? '',
            task.priority,
            task.status,
            task.start_date,
            task.due_date,
            task.recurrence,
            taskTagNames.sort((a, b) => a.localeCompare(b)).join('; '),
            taskDependencyNames.sort((a, b) => a.localeCompare(b)).join('; '),
            task.archived_at,
            task.deleted_at,
            task.created_at,
            task.updated_at,
        ];
    });

    // Escape every cell and join the rows into CSV content.
    // CRLF is used to separate rows in the generated CSV file.
    return [headers, ...rows]
        .map((row) => row.map((value) => escapeCsvValue(value)).join(','))
        .join('\r\n');
}
