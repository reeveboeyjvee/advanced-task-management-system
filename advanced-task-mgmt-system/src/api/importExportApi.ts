import { supabase } from './supabase';
import type { Project } from '../types/project';
import type { Section } from '../types/section';
import type { Task, TaskDependency } from '../types/task';
import type { Tag } from '../types/tag';
import { getUsers } from './userApi';
import type { UserListItem } from '../types/user';
import {
    validateProjectDataJson,
    validateProjectDataRelationships,
    validateProjectDataCsv,
    validateProjectDataCsvRelationships,
} from '../logic/importValidation';
import type { ProjectDataExport, TaskTagAssignment } from '../logic/importValidation';
import { convertProjectDataToCsv } from '../utils/exportData';
import { addAuditLog } from './auditApi';

// Represents the result returned by the database import function.
export interface ImportProjectDataResult {
    success: boolean;
    projects: number;
    sections: number;
    tags: number;
    tasks: number;
    taskTags: number;
    taskDependencies: number;
}

// Import validated JSON project data into Supabase.
export async function importProjectData(
    jsonContent: string,
    fileName: string,
): Promise<ImportProjectDataResult> {
    // Validate the JSON structure and individual record fields first.
    const exportData = validateProjectDataJson(jsonContent);

    // Check relationships and duplicate records before database insertion.
    await validateProjectDataRelationships(exportData);

    // Call the PostgreSQL function to insert all records atomically.
    const { data, error } = await supabase.rpc('import_project_data', {
        p_export_data: exportData,
    });

    // Stop if the database rejects the import.
    if (error) throw error;

    const result = data as ImportProjectDataResult;

    // Record the successful JSON import.
    await addAuditLog({
        entity: 'import',
        entityId: crypto.randomUUID(),
        action: 'created',
        changes: {
            fileName: {
                old: null,
                new: fileName,
            },
            projects: {
                old: null,
                new: result.projects,
            },
            sections: {
                old: null,
                new: result.sections,
            },
            tags: {
                old: null,
                new: result.tags,
            },
            tasks: {
                old: null,
                new: result.tasks,
            },
        },
    });

    return result;
}

// Retrieve all project data and its related records for export.
export async function getProjectDataExport(): Promise<ProjectDataExport> {
    // Retrieve the main records from Supabase.
    // Promise.all() runs independent database queries concurrently.
    const [projectsResult, sectionsResult, tasksResult, tagsResult, dependenciesResult] =
        await Promise.all([
            // Retrieve all projects and sort them alphabetically by name.
            supabase.from('projects').select('*').order('name', { ascending: true }),

            // Sort sections by project and their position within each project.
            supabase
                .from('sections')
                .select('*')
                .order('project_id', { ascending: true })
                .order('position', { ascending: true }),

            // Retrieve all tasks and sort them by their creation date.
            supabase.from('tasks').select('*').order('created_at', { ascending: true }),

            // Retrieve all tags and sort them alphabetically by name.
            supabase.from('tags').select('*').order('name', { ascending: true }),

            // Retrieve all task dependencies.
            supabase.from('task_dependencies').select('*'),
        ]);

    // Stop the export if any database query fails.
    if (projectsResult.error) throw projectsResult.error;
    if (sectionsResult.error) throw sectionsResult.error;
    if (tasksResult.error) throw tasksResult.error;
    if (tagsResult.error) throw tagsResult.error;
    if (dependenciesResult.error) throw dependenciesResult.error;

    // Convert the retrieved records to their application types.
    const projects = (projectsResult.data ?? []) as Project[];
    const sections = (sectionsResult.data ?? []) as Section[];
    const tasks = (tasksResult.data ?? []) as Task[];
    const exportedTaskIds = new Set(tasks.map((task) => task.id));
    const tasksById = new Map(tasks.map((task) => [task.id, task]));

    const getExportLocation = (
        task: Task,
    ): Pick<Task, 'project_id' | 'section_id'> => {
        let currentTask = task;
        const visitedTaskIds = new Set<string>();

        while (currentTask.parent_task_id) {
            if (visitedTaskIds.has(currentTask.id)) {
                break;
            }

            visitedTaskIds.add(currentTask.id);

            const parentTask = tasksById.get(currentTask.parent_task_id);

            if (!parentTask) {
                break;
            }

            currentTask = parentTask;
        }

        return {
            project_id: currentTask.project_id,
            section_id: currentTask.section_id,
        };
    };

    const exportTasks = tasks.map((task) => ({
        ...task,
        ...getExportLocation(task),
        recurrence_source_id:
            task.recurrence_source_id && exportedTaskIds.has(task.recurrence_source_id)
                ? task.recurrence_source_id
                : null,
    }));
    
    const tags = (tagsResult.data ?? []) as Tag[];
    const dependencies = (dependenciesResult.data ?? []) as TaskDependency[];

    // Retrieve tag assignments belonging to the exported tasks.
    const taskIds = tasks.map((task) => task.id);

    let taskTags: TaskTagAssignment[] = [];

    // Only query the task_tags table when there are task IDs to search for.
    if (taskIds.length > 0) {
        const { data, error } = await supabase
            .from('task_tags')
            .select('task_id, tag_id')
            .in('task_id', taskIds);

        // Stop the export if retrieving the tag assignments fails.
        if (error) throw error;

        taskTags = (data ?? []) as TaskTagAssignment[];
    }

    const taskDependencies = dependencies.filter(
        (dependency) =>
            exportedTaskIds.has(dependency.task_id) &&
            exportedTaskIds.has(dependency.depends_on_task_id),
    );

    // Assemble the complete export structure.
    return {
        format: 'advanced-task-management-system',
        version: 1,
        exportedAt: new Date().toISOString(),
        data: {
            projects,
            sections,
            tasks: exportTasks,
            tags,
            taskTags,
            taskDependencies,
        },
    };
}

// Retrieve task data and convert it into a structured CSV file.
export async function getProjectDataCsv(): Promise<string> {
    // Reuse the JSON export function to retrieve all related records.
    const exportData = await getProjectDataExport();

    // Retrieve user profiles so assignee IDs can be displayed as readable names.
    const users = await getUsers();

    // Pass the retrieved data to the CSV formatting module.
    return convertProjectDataToCsv(exportData, users);
}

// Represents the result returned by the CSV import database function.
export interface ImportCsvTasksResult {
    success: boolean;
    tasks: number;
    taskTags: number;
    taskDependencies: number;
}

// Convert CSV task references such as "Task title (UUID)" into IDs.
function getCsvReferenceIds(value: string): string[] {
    if (!value.trim()) return [];

    return value.split('; ').map((reference) => {
        const separatorIndex = reference.lastIndexOf(' (');

        return reference.slice(separatorIndex + 2, -1).trim();
    });
}

// Import validated CSV task data into Supabase.
export async function importProjectDataCsv(
    csvContent: string,
    fileName: string,
): Promise<ImportCsvTasksResult> {
    // Validate the CSV structure and field values.
    const rows = validateProjectDataCsv(csvContent);

    // Validate relationships and duplicate records.
    await validateProjectDataCsvRelationships(rows);

    // Retrieve users to resolve assignee emails into database IDs.
    const users: UserListItem[] = await getUsers();

    const usersByEmail = new Map(users.map((user) => [user.email.trim().toLowerCase(), user.id]));

    // Convert CSV rows into task records.
    const tasks = rows.map((row) => ({
        id: row['Task ID'],
        project_id: row['Project ID'] || null,
        section_id: row['Section ID'] || null,
        parent_task_id: row['Parent Task ID'] || null,
        assignee_id: row['Assignee Email']
            ? (usersByEmail.get(row['Assignee Email'].trim().toLowerCase()) ?? null)
            : null,
        title: row['Task Title'],
        description: row['Description'] || null,
        priority: row['Priority'],
        status: row['Status'],
        start_date: row['Start Date'] || null,
        due_date: row['Due Date'] || null,
        recurrence: row['Recurrence'] || null,
        created_at: row['Created At'],
        updated_at: row['Updated At'],
        archived_at: row['Archived At'] || null,
        deleted_at: row['Deleted At'] || null,
    }));

    // Convert CSV tag references into task-tag assignments.
    const taskTags = rows.flatMap((row) =>
        getCsvReferenceIds(row['Tags']).map((tagId) => ({
            task_id: row['Task ID'],
            tag_id: tagId,
        })),
    );

    // Convert CSV dependency references into task dependency records.
    const taskDependencies = rows.flatMap((row) =>
        getCsvReferenceIds(row['Depends On']).map((taskId) => ({
            task_id: row['Task ID'],
            depends_on_task_id: taskId,
        })),
    );

    // Group the records into the structure expected by the SQL function.
    const importData = {
        tasks,
        task_tags: taskTags,
        task_dependencies: taskDependencies,
    };

    // Call the PostgreSQL function to import all records atomically.
    const { data, error } = await supabase.rpc('import_csv_tasks', { p_import_data: importData });

    // Stop if the database rejects the import.
    if (error) throw error;

    const result = data as ImportCsvTasksResult;

    // Record the successful CSV import.
    await addAuditLog({
        entity: 'import',
        entityId: crypto.randomUUID(),
        action: 'created',
        changes: {
            fileName: {
                old: null,
                new: fileName,
            },
            tasks: {
                old: null,
                new: result.tasks,
            },
            taskTags: {
                old: null,
                new: result.taskTags,
            },
            taskDependencies: {
                old: null,
                new: result.taskDependencies,
            },
        },
    });

    return result;
}
