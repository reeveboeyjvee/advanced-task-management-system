import { supabase } from './supabase';
import type { Project } from '../types/project';
import type { Section } from '../types/section';    
import type { Task, TaskDependency } from '../types/task';
import type { Tag } from '../types/tag';
import { getUsers } from './userApi';
import type { UserProfile } from '../types/user';

// Represents a task-to-tag relationship stored in the task_tags junction table.
// A junction table connects two tables in a many-to-many relationship.
// Instead of storing multiple tag IDs directly inside a task record,
// each relationship is stored as a separate record containing both IDs.
export interface TaskTagAssignment {
    task_id: string;
    tag_id: string;
}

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

// Validate and import JSON project data into Supabase.
export async function importProjectData(jsonContent: string): Promise<ImportProjectDataResult> {
    // Validate the JSON structure and individual record fields first.
    const exportData = validateProjectDataJson(jsonContent);

    // Check relationships and duplicate records before database insertion.
    await validateProjectDataRelationships(exportData);

    // Call the PostgreSQL function to insert all records atomically.
    const { data, error } = await supabase.rpc('import_project_data', { p_export_data: exportData });

    // Stop if the database rejects the import.
    if (error) {
        throw error;
    }

    // Return the record counts reported by the database function.
    return data as ImportProjectDataResult;
}

// Defines the structure of the JSON export file.
// An interface describes the expected shape of an object and allows
// TypeScript to check that the object follows the defined structure.
//
// The format identifies the application that generated the file.
// The version helps the application identify which export structure is used,
// making it easier to support changes to the format in future versions.
// exportedAt records when the export was generated.
// The data property groups all exported database records together.
export interface ProjectDataExport {
    format: 'advanced-task-management-system';
    version: 1;
    exportedAt: string;
    data: {
        projects: Project[];
        sections: Section[];
        tasks: Task[];
        tags: Tag[];
        taskTags: TaskTagAssignment[];
        taskDependencies: TaskDependency[];
    };
}

// Retrieve all project data and its related records for export.
export async function getProjectDataExport(): Promise<ProjectDataExport> {
    // Retrieve the main records from Supabase.
    //
    // Promise.all() runs multiple independent asynchronous operations concurrently.
    // This is more efficient than awaiting each query separately because
    // the queries do not depend on one another at this stage.
    //
    // Each query uses select('*') to retrieve all columns from its table.
    // order() sorts the returned records to keep the exported data consistent.
    // ascending: true sorts the records in ascending order.
    const [projectsResult, sectionsResult, tasksResult, tagsResult, dependenciesResult] = await Promise.all([
        // Retrieve all projects and sort them alphabetically by name.
        supabase.from('projects').select('*').order('name', { ascending: true }),

        // Retrieve all sections and group their ordering by project.
        // The first order() sorts sections by project_id.
        // The second order() sorts sections by their position within each project.
        // This preserves the intended section sequence in the exported file.
        supabase
            .from('sections')
            .select('*')
            .order('project_id', { ascending: true })
            .order('position', { ascending: true }),

        // Retrieve all tasks and sort them by their creation date.
        // This provides a consistent chronological order in the exported file.
        supabase.from('tasks').select('*').order('created_at', { ascending: true }),

        // Retrieve all tags and sort them alphabetically by name.
        supabase.from('tags').select('*').order('name', { ascending: true }),

        // Retrieve all task dependencies.
        // Dependencies are stored separately because one task can depend on another.
        supabase.from('task_dependencies').select('*')
    ]);

    // Stop the export if any database query fails.
    //
    // Supabase returns an object containing data and error properties.
    // Checking each error prevents the application from generating
    // an incomplete export when one of the database queries fails.
    //
    // throw stops the current function and passes the error to its caller,
    // where it can be handled using try-catch.
    if (projectsResult.error) throw projectsResult.error;
    if (sectionsResult.error) throw sectionsResult.error;
    if (tasksResult.error) throw tasksResult.error;
    if (tagsResult.error) throw tagsResult.error;
    if (dependenciesResult.error) throw dependenciesResult.error;

    // Convert the retrieved records to their application types.
    //
    // Supabase returns database records, while TypeScript interfaces describe
    // the structures expected by the application.
    //
    // The nullish coalescing operator (??) provides an empty array when
    // the query returns null, allowing the rest of the function to work safely.
    //
    // Type assertions (as Project[], etc.) tell TypeScript which types
    // the returned records are expected to follow.
    // They do not perform actual runtime validation or change the data.
    const projects = (projectsResult.data ?? []) as Project[];
    const sections = (sectionsResult.data ?? []) as Section[];
    const tasks = (tasksResult.data ?? []) as Task[];
    const tags = (tagsResult.data ?? []) as Tag[];
    const dependencies = (dependenciesResult.data ?? []) as TaskDependency[];

    // Retrieve tag assignments belonging to the exported tasks.
    //
    // Task-tag relationships are stored in a separate junction table
    // because tasks and tags have a many-to-many relationship.
    //
    // map() creates a new array containing the id property of every task.
    // These IDs are used to retrieve only the relevant tag assignments.
    const taskIds = tasks.map((task) => task.id);

    // Initialise an empty array to store the retrieved task-tag relationships.
    let taskTags: TaskTagAssignment[] = [];

    // Only query the task_tags table when there are task IDs to search for.
    //
    // The .in() filter retrieves records whose task_id matches
    // any of the IDs contained in taskIds.
    // This avoids retrieving unrelated task-tag relationships.
    //
    // The length check also prevents an unnecessary database query
    // when there are no tasks to export.
    if (taskIds.length > 0) {
        const { data, error } = await supabase
            .from('task_tags')
            .select('task_id, tag_id')
            .in('task_id', taskIds);

        // Stop the export if retrieving the tag assignments fails.
        // Without these relationships, the exported tasks would lose
        // information about which tags were assigned to them.
        if (error) throw error;

        // Store the retrieved relationships.
        // The nullish coalescing operator ensures taskTags remains an array.
        taskTags = (data ?? []) as TaskTagAssignment[];
    }

    // Keep dependencies only when both related tasks are included.
    //
    // A task dependency connects two task records:
    // - task_id: the task that has a dependency.
    // - depends_on_task_id: the task that it depends on.
    //
    // Set stores unique values and provides efficient membership checking
    // through its has() method.
    // It is useful when checking whether a task ID exists in the export.
    const exportedTaskIds = new Set(taskIds);

    // Filter the dependency records to retain only relationships
    // where both related tasks exist in the exported task list.
    //
    // filter() creates a new array containing only records that satisfy
    // the supplied conditions. Both conditions must return true.
    // This prevents exporting relationships that reference missing tasks.
    const taskDependencies = dependencies.filter(
        (dependency) =>
            exportedTaskIds.has(dependency.task_id) &&
            exportedTaskIds.has(dependency.depends_on_task_id)
    );

    // Assemble the complete export structure.
    //
    // The returned object contains the export metadata and all related records.
    // Grouping the collections under data gives the import function
    // a predictable structure to access.
    //
    // toISOString() converts the current date and time into a standard
    // ISO 8601 string in UTC, making the timestamp consistent across time zones.
    //
    // The returned object can later be converted into JSON using JSON.stringify().
    return {
        format: 'advanced-task-management-system',
        version: 1,
        exportedAt: new Date().toISOString(),
        data: {
            projects,
            sections,
            tasks,
            tags,
            taskTags,
            taskDependencies
        }
    }
}

// Convert a value into a valid CSV cell.
//
// CSV (Comma-Separated Values) stores tabular data as rows and columns.
// Values containing commas, quotation marks or line breaks must be handled
// carefully so they do not accidentally change the CSV structure.
//
// Double quotes inside a value are escaped by doubling them.
// Formula-like values are prefixed with an apostrophe to reduce
// the risk of spreadsheet formula injection when opening the CSV file.
function escapeCsvValue(value: string | null | undefined): string {
    const text = value ?? '';
    const safeText = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;

    return `"${safeText.replace(/"/g, '""')}"`;
}

// Retrieve task data and convert it into a structured CSV file.
export async function getProjectDataCsv(): Promise<string> {
    // Reuse the existing JSON export function to retrieve all related records.
    // This avoids repeating the same database queries and data retrieval logic.
    const exportData = await getProjectDataExport();

    // Retrieve user profiles so assignee IDs can be displayed as readable names.
    const users = await getUsers();

    const { projects, sections, tasks, tags, taskTags, taskDependencies } = exportData.data;

    // Create lookup maps to find related records efficiently.
    //
    // Map stores key-value pairs.
    // Here, each record's ID is used as the key and its complete object as the value.
    // This allows related records to be retrieved using their IDs
    // without repeatedly searching through the original arrays.
    const projectsById = new Map(projects.map((project) => [project.id, project]));
    const sectionsById = new Map(sections.map((section) => [section.id, section]));
    const tasksById = new Map(tasks.map((task) => [task.id, task]));
    const tagsById = new Map(tags.map((tag) => [tag.id, tag]));
    const usersById = new Map(users.map((user) => [user.id, user]));

    // Group tag assignments by task ID.
    // This allows multiple tag names to be collected for the same task.
    const tagsByTaskId = new Map<string, string[]>();

    for (const assignment of taskTags) {
        // Find the tag associated with the current assignment.
        const tag = tagsById.get(assignment.tag_id);

        // Skip the assignment if its tag cannot be found.
        if (!tag) continue;

        // Retrieve the existing tag list or create an empty array.
        // The nullish coalescing operator (??) provides the default array.
        const taskTagNames = tagsByTaskId.get(assignment.task_id) ?? [];

        // Include both the tag name and ID to make the CSV reference clearer.
        taskTagNames.push(`${tag.name} (${tag.id})`);

        // Store the updated list using the task ID as the key.
        tagsByTaskId.set(assignment.task_id, taskTagNames);
    }

    // Group dependencies by the task that has the dependency.
    const dependenciesByTaskId = new Map<string, string[]>();

    for (const dependency of taskDependencies) {
        // Find the task that the current task depends on.
        const dependentTask = tasksById.get(dependency.depends_on_task_id);

        // Skip the dependency if its related task cannot be found.
        if (!dependentTask) continue;

        // Retrieve the existing dependency list or create an empty array.
        const taskDependenciesList = dependenciesByTaskId.get(dependency.task_id) ?? [];

        // Store a readable task reference containing its title and ID.
        taskDependenciesList.push(`${dependentTask.title} (${dependentTask.id})`);

        // Save the updated dependency list under the task's ID.
        dependenciesByTaskId.set(dependency.task_id, taskDependenciesList);
    }

    // Convert a task ID into a readable task reference.
    // This helper function avoids repeating the same lookup logic.
    function getTaskReference(taskId: string | null): string {
        if (!taskId) return '';

        const task = tasksById.get(taskId);

        return task ? `${task.title} (${task.id})` : `Unknown task (${taskId})`;
    }

    // Define the columns included in the CSV file.
    // The order of these headers must match the order of values in each row.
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
        'Updated At'
    ]

    // Convert each task and its related records into a CSV row.
    //
    // map() transforms every task object into an array of values.
    // Related information is retrieved using the lookup maps created earlier.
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
            task.updated_at
        ]
    });

    // Escape every cell and join the rows into CSV content.
    //
    // row.map() converts every individual value into a properly escaped CSV cell.
    // join(',') combines the cells into one CSV row.
    // join('\r\n') separates rows using the standard Windows-style line ending.
    //
    // The first row contains the column headers, followed by the task records.
    return [headers, ...rows].map((row) => row.map((value) => escapeCsvValue(value)).join(',')).join('\r\n');
}

// Define the columns expected in an imported CSV file.
// These headers must match the columns generated by getProjectDataCsv().
const csvHeaders = [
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
    'Updated At'
] as const;

// Parse CSV text into rows and columns.
// CSV values may contain commas, quotation marks and line breaks.
// This parser handles those characters without splitting the value incorrectly.
function parseCsvContent(csvContent: string): string[][] {
    const rows: string[][] = [];
    let row: string[] = [];
    let cell = '';
    let isInsideQuotes = false;
    let quoteClosed = false;

    for (let index = 0; index < csvContent.length; index++) {
        const character = csvContent[index];

        if (isInsideQuotes) {
            // Two consecutive quotation marks represent one quotation mark inside a value.
            if (character === '"' && csvContent[index + 1] === '"') {
                cell += '"';
                index++;
            } else if (character === '"') {
                // A quotation mark closes the current quoted value.
                isInsideQuotes = false;
                quoteClosed = true;
            } else {
                // Commas and line breaks inside quotes belong to the current value.
                cell += character;
            }

            continue;
        }

        if (quoteClosed) {
            // After a quoted value, only a comma or line break is allowed.
            if (character === ',') {
                row.push(cell);
                cell = '';
                quoteClosed = false;
            } else if (character === '\n' || character === '\r') {
                row.push(cell);

                // Ignore completely empty rows.
                if (row.some((value) => value.trim().length > 0)) {
                    rows.push(row);
                }

                row = [];
                cell = '';
                quoteClosed = false;

                // Treat Windows CRLF as one line break.
                if (character === '\r' && csvContent[index + 1] === '\n') {
                    index++;
                }
            } else {
                throw new Error('The CSV file contains unexpected characters after a quoted value.');
            }

            continue;
        }

        if (character === '"') {
            // Quotation marks can only start a quoted value at the beginning of a cell.
            if (cell.length > 0) {
                throw new Error('The CSV file contains an invalid quotation mark.');
            }

            isInsideQuotes = true;
        } else if (character === ',') {
            row.push(cell);
            cell = '';
        } else if (character === '\n' || character === '\r') {
            row.push(cell);

            if (row.some((value) => value.trim().length > 0)) {
                rows.push(row);
            }

            row = [];
            cell = '';

            if (character === '\r' && csvContent[index + 1] === '\n') {
                index++;
            }
        } else {
            cell += character;
        }
    }

    // Reject a file if a quoted value was never closed.
    if (isInsideQuotes) {
        throw new Error('The CSV file contains an unclosed quotation mark.');
    }

    // Add the final row when the file does not end with a line break.
    if (cell.length > 0 || row.length > 0 || quoteClosed) {
        row.push(cell);

        if (row.some((value) => value.trim().length > 0)) {
            rows.push(row);
        }
    }

    return rows;
}

// Validate the headers, rows and field values of an imported CSV file.
// The returned records can be used by later import validation steps.
export function validateProjectDataCsv(csvContent: string): Record<string, string>[] {
    // Remove the UTF-8 BOM if the CSV file contains one.
    // Some spreadsheet applications add this character when saving CSV files.
    const content = csvContent.replace(/^\uFEFF/, '');

    if (content.trim().length === 0) {
        throw new Error('The selected CSV file is empty.');
    }

    // Parse the CSV text before checking its contents.
    const rows = parseCsvContent(content);

    if (rows.length === 0) {
        throw new Error('The CSV file does not contain any data.');
    }

    // The first row contains the column headers.
    const headers = rows[0].map((header) => header.trim());
    const errors: string[] = [];

    // Check for missing and duplicate headers.
    for (const header of csvHeaders) {
        if (!headers.includes(header)) {
            errors.push(`Missing required CSV header: ${header}.`);
        }
    }

    const duplicateHeaders = headers.filter((header, index) => headers.indexOf(header) !== index);

    for (const header of new Set(duplicateHeaders)) {
        errors.push(`Duplicate CSV header: ${header}.`);
    }

    // Reject unexpected columns because they are not part of the supported export format.
    for (const header of headers) {
        if (!csvHeaders.includes(header as typeof csvHeaders[number])) {
            errors.push(`Unsupported CSV header: ${header}.`);
        }
    }

    if (errors.length > 0) {
        throw new Error(`CSV validation failed:\n${errors.map((error) => `- ${error}`).join('\n')}`);
    }

    const validPriorities = ['Low', 'Medium', 'High', 'Urgent'];
    const validStatuses = ['Backlog', 'To Do', 'In Progress', 'In Review', 'Done'];
    const validRecurrences = ['daily', 'weekly', 'monthly'];

    const validatedRows: Record<string, string>[] = [];

    // Validate each task row against the expected number of columns and field rules.
    rows.slice(1).forEach((values, index) => {
        const rowNumber = index + 2;
        const path = `Row ${rowNumber}`;

        if (values.length !== headers.length) {
            errors.push(`${path} must contain ${headers.length} columns, but ${values.length} were found.`);
            return;
        }

        // Convert the row into an object so fields can be accessed by their header names.
        const record = Object.fromEntries(
            headers.map((header, columnIndex) => [header, values[columnIndex]])
        ) as Record<string, string>;

        // Check fields that must contain values.
        const requiredFields = [
            'Task ID',
            'Task Title',
            'Priority',
            'Status',
            'Created At',
            'Updated At'
        ]

        for (const field of requiredFields) {
            if (!record[field] || record[field].trim().length === 0) {
                errors.push(`${path}.${field} is required.`);
            }
        }

        // Check that priority and status match the application's supported values.
        if (record['Priority'] && !validPriorities.includes(record['Priority'])) {
            errors.push(`${path}.Priority contains an unsupported value.`);
        }

        if (record['Status'] && !validStatuses.includes(record['Status'])) {
            errors.push(`${path}.Status contains an unsupported value.`);
        }

        // Optional date fields may be empty, but any supplied value must be valid.
        const dateFields = [
            'Start Date',
            'Due Date',
            'Archived At',
            'Deleted At'
        ]

        for (const field of dateFields) {
            const value = record[field];

            if (value && !isValidDateString(value)) {
                errors.push(`${path}.${field} must contain a valid date or be empty.`);
            }
        }

        // Created and updated timestamps are required.
        for (const field of ['Created At', 'Updated At']) {
            const value = record[field];

            if (value && !isValidDateString(value)) {
                errors.push(`${path}.${field} must contain a valid date-time.`);
            }
        }

        // Recurrence may be empty, but a supplied value must be supported.
        if (record['Recurrence'] && !validRecurrences.includes(record['Recurrence'])) {
            errors.push(`${path}.Recurrence contains an unsupported value.`);
        }

        validatedRows.push(record);
    });

    if (errors.length > 0) {
        throw new Error(`CSV validation failed:\n${errors.map((error) => `- ${error}`).join('\n')}`);
    }

    return validatedRows;
}

// Validate relationships and duplicate records in imported CSV task rows.
export async function validateProjectDataCsvRelationships(rows: Record<string, string>[]): Promise<void> {
    const errors: string[] = [];

    // Retrieve registered users to validate task assignee emails.
    const users: UserProfile[] = await getUsers();

    const userEmails = new Set(
        users.map((user) => user.email.trim().toLowerCase())
    );

    // Store task IDs and lookup information for related records.
    const taskIds = new Set<string>();
    const tasksById = new Map<string, Record<string, string>>();

    const projectNames = new Map<string, string>();
    const sectionNames = new Map<string, string>();
    const sectionProjects = new Map<string, string>();

    const sectionNameKeys = new Map<string, string>();
    const tagNames = new Map<string, string>();

    // Store task dependencies for duplicate and cycle detection.
    const dependencyPairs = new Set<string>();
    const dependencyGraph = new Map<string, string[]>();

    // Read references formatted as "Name (ID)".
    // The ID is extracted from the final pair of parentheses.
    function parseReferences(value: string, path: string): { name: string; id: string }[] {
        if (!value.trim()) return [];

        return value.split('; ').flatMap((reference) => {
            const separatorIndex = reference.lastIndexOf(' (');

            if (separatorIndex < 0 || !reference.endsWith(')')) {
                errors.push(`${path} contains an invalid reference: ${reference}.`);
                return [];
            }

            const name = reference.slice(0, separatorIndex).trim();
            const id = reference.slice(separatorIndex + 2, -1).trim();

            if (!name || !id) {
                errors.push(`${path} contains an incomplete reference: ${reference}.`);
                return [];
            }

            return [{ name, id }];
        });
    }

    // First collect task IDs so relationships can reference tasks
    // regardless of their position in the CSV file.
    rows.forEach((row, index) => {
        const path = `Row ${index + 2}`;
        const taskId = row['Task ID'];

        if (taskIds.has(taskId)) {
            errors.push(`${path} has a duplicate task ID: ${taskId}.`);
        }

        taskIds.add(taskId);
        tasksById.set(taskId, row);
    });

    // Validate project, section, parent task and assignee references.
    rows.forEach((row, index) => {
        const path = `Row ${index + 2}`;

        const projectId = row['Project ID'].trim();
        const projectName = row['Project'].trim();
        const sectionId = row['Section ID'].trim();
        const sectionName = row['Section'].trim();
        const parentTaskId = row['Parent Task ID'].trim();
        const assigneeEmail = row['Assignee Email'].trim().toLowerCase();

        // Project name and ID must either both be present or both be empty.
        if (Boolean(projectId) !== Boolean(projectName)) {
            errors.push(`${path} must contain both Project and Project ID, or leave both empty.`);
        }

        if (projectId) {
            const existingName = projectNames.get(projectId);

            if (existingName && existingName !== projectName) {
                errors.push(`${path} uses a project ID with conflicting project names.`);
            }

            projectNames.set(projectId, projectName);
        }

        // Section name and ID must either both be present or both be empty.
        if (Boolean(sectionId) !== Boolean(sectionName)) {
            errors.push(`${path} must contain both Section and Section ID, or leave both empty.`);
        }

        if (sectionId) {
            if (!projectId) {
                errors.push(`${path} references a section without a project.`);
            }

            const existingName = sectionNames.get(sectionId);
            const existingProject = sectionProjects.get(sectionId);

            if (existingName && existingName !== sectionName) {
                errors.push(`${path} uses a section ID with conflicting section names.`);
            }

            if (existingProject !== undefined && existingProject !== projectId) {
                errors.push(`${path} associates a section with different projects.`);
            }

            sectionNames.set(sectionId, sectionName);
            sectionProjects.set(sectionId, projectId);

            // Section names must be unique within the same project.
            // Repeated rows using the same section ID are valid.
            const sectionNameKey = JSON.stringify([projectId, sectionName.trim().toLowerCase()]);
            const existingSectionId = sectionNameKeys.get(sectionNameKey);

            if (existingSectionId && existingSectionId !== sectionId) {
                errors.push(`${path} duplicates a section name within the same project.`);
            }

            sectionNameKeys.set(sectionNameKey, sectionId);
        }

        // A parent task must exist and share the same project and section.
        if (parentTaskId) {
            if (parentTaskId === row['Task ID']) {
                errors.push(`${path} cannot reference itself as its parent task.`);
            } else {
                const parentTask = tasksById.get(parentTaskId);

                if (!parentTask) {
                    errors.push(`${path} references a parent task that does not exist: ${parentTaskId}.`);
                } else {
                    if (parentTask['Project ID'] !== row['Project ID']) {
                        errors.push(`${path} references a parent task from a different project.`);
                    }

                    if (parentTask['Section ID'] !== row['Section ID']) {
                        errors.push(`${path} references a parent task from a different section.`);
                    }
                }
            }
        }

        // Check that the assigned user exists.
        if (assigneeEmail && !userEmails.has(assigneeEmail)) {
            errors.push(`${path} references an assignee email that does not exist: ${assigneeEmail}.`);
        }

        const assigneeName = row['Assignee'].trim();

        // Assignee name and email must either both be present or both be empty.
        if (Boolean(assigneeName) !== Boolean(assigneeEmail)) {
            errors.push(`${path} must contain both Assignee and Assignee Email, or leave both empty.`);
        }

        // The task due date cannot be earlier than its start date.
        const startDate = row['Start Date'];
        const dueDate = row['Due Date'];

        if (startDate && dueDate && Date.parse(dueDate) < Date.parse(startDate)) {
            errors.push(`${path} has a due date earlier than its start date.`);
        }
    });

    // Detect circular parent-task relationships using depth-first search.
    const visitedParentTasks = new Set<string>();
    const visitingParentTasks = new Set<string>();

    function checkParentTaskCycle(taskId: string): boolean {
        if (visitingParentTasks.has(taskId)) return true;
        if (visitedParentTasks.has(taskId)) return false;

        visitingParentTasks.add(taskId);

        const task = tasksById.get(taskId);
        const parentTaskId = task?.['Parent Task ID'];

        if (parentTaskId && tasksById.has(parentTaskId)) {
            if (checkParentTaskCycle(parentTaskId)) {
                return true;
            }
        }

        visitingParentTasks.delete(taskId);
        visitedParentTasks.add(taskId);

        return false;
    }

    for (const taskId of taskIds) {
        if (checkParentTaskCycle(taskId)) {
            errors.push('Circular checklist parent relationships were detected.');
            break;
        }
    }

    // Validate tag references and duplicate assignments.
    rows.forEach((row, index) => {
        const path = `Row ${index + 2}`;
        const assignedTags = parseReferences(row['Tags'], `${path}.Tags`);
        const assignedTagIds = new Set<string>();

        for (const tag of assignedTags) {
            if (assignedTagIds.has(tag.id)) {
                errors.push(`${path} contains a duplicate tag assignment: ${tag.id}.`);
            }

            assignedTagIds.add(tag.id);

            const existingName = tagNames.get(tag.id);

            if (existingName && existingName !== tag.name) {
                errors.push(`${path} uses a tag ID with conflicting tag names: ${tag.id}.`);
            }

            tagNames.set(tag.id, tag.name);
        }
    });

    // Validate task dependency references and build the dependency graph.
    rows.forEach((row, index) => {
        const path = `Row ${index + 2}`;
        const dependencies = parseReferences(row['Depends On'], `${path}.Depends On`);
        const taskDependencyIds = new Set<string>();

        for (const dependency of dependencies) {
            if (taskDependencyIds.has(dependency.id)) {
                errors.push(`${path} contains a duplicate task dependency: ${dependency.id}.`);
            }

            taskDependencyIds.add(dependency.id);

            if (!taskIds.has(dependency.id)) {
                errors.push(`${path} references a task that does not exist: ${dependency.id}.`);
                continue;
            }

            if (dependency.id === row['Task ID']) {
                errors.push(`${path} cannot depend on itself.`);
            }

            const relatedTask = tasksById.get(dependency.id);

            if (relatedTask && relatedTask['Task Title'] !== dependency.name) {
                errors.push(`${path} contains an incorrect task title for dependency ${dependency.id}.`);
            }

            const pair = JSON.stringify([row['Task ID'], dependency.id]);

            if (dependencyPairs.has(pair)) {
                errors.push(`${path} contains a duplicate dependency.`);
            }

            dependencyPairs.add(pair);

            const relatedTasks = dependencyGraph.get(row['Task ID']) ?? [];
            relatedTasks.push(dependency.id);
            dependencyGraph.set(row['Task ID'], relatedTasks);
        }
    });

    // Detect circular task dependencies using depth-first search.
    const visitedTasks = new Set<string>();
    const visitingTasks = new Set<string>();

    function checkDependencyCycle(taskId: string): boolean {
        if (visitingTasks.has(taskId)) return true;
        if (visitedTasks.has(taskId)) return false;

        visitingTasks.add(taskId);

        const relatedTasks = dependencyGraph.get(taskId) ?? [];

        for (const relatedTaskId of relatedTasks) {
            if (checkDependencyCycle(relatedTaskId)) {
                return true;
            }
        }

        visitingTasks.delete(taskId);
        visitedTasks.add(taskId);

        return false;
    }

    for (const taskId of taskIds) {
        if (checkDependencyCycle(taskId)) {
            errors.push('Circular task dependencies were detected.');
            break;
        }
    }

    // Reject the CSV import when any relationship or duplicate is invalid.
    if (errors.length > 0) {
        throw new Error(
            `CSV relationship validation failed:\n${errors.map((error) => `- ${error}`).join('\n')}`
        );
    }
}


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
export async function importProjectDataCsv(csvContent: string): Promise<ImportCsvTasksResult> {
    // Validate the CSV structure and field values.
    const rows = validateProjectDataCsv(csvContent);

    // Validate relationships and duplicate records.
    await validateProjectDataCsvRelationships(rows);

    // Retrieve users to resolve assignee emails into database IDs.
    const users = await getUsers();

    const usersByEmail = new Map(
        users.map((user) => [user.email.trim().toLowerCase(), user.id])
    );

    // Convert CSV rows into task records.
    const tasks = rows.map((row) => ({
        id: row['Task ID'],
        project_id: row['Project ID'] || null,
        section_id: row['Section ID'] || null,
        parent_task_id: row['Parent Task ID'] || null,
        assignee_id: row['Assignee Email']
            ? usersByEmail.get(row['Assignee Email'].trim().toLowerCase()) ?? null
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
        deleted_at: row['Deleted At'] || null
    }));

    // Convert CSV tag references into task-tag assignments.
    const taskTags = rows.flatMap((row) =>
        getCsvReferenceIds(row['Tags']).map((tagId) => ({
            task_id: row['Task ID'],
            tag_id: tagId
        }))
    );

    // Convert CSV dependency references into task dependency records.
    const taskDependencies = rows.flatMap((row) =>
        getCsvReferenceIds(row['Depends On']).map((taskId) => ({
            task_id: row['Task ID'],
            depends_on_task_id: taskId
        }))
    );

    // Group the records into the structure expected by the SQL function.
    const importData = {
        tasks,
        task_tags: taskTags,
        task_dependencies: taskDependencies
    };

    // Call the PostgreSQL function to import all records atomically.
    const { data, error } = await supabase.rpc('import_csv_tasks', { p_import_data: importData });

    // Stop if the database rejects the import.
    if (error) {
        throw error;
    }

    return data as ImportCsvTasksResult;
}

// Check whether a value is a plain object.
//
// TypeScript's unknown type requires a value to be checked before
// its properties can be accessed.
// This type guard checks that the value is an object,
// is not null and is not an array.
function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Check whether a value is a valid date string.
// Date.parse() attempts to convert a date string into a timestamp.
// An invalid date produces NaN, which Number.isNaN() detects.
function isValidDateString(value: string): boolean {
    return !Number.isNaN(Date.parse(value));
}

// Validate the structure and contents of an imported JSON file.
//
// JSON.parse() converts JSON text into JavaScript values.
// However, parsing successfully does not guarantee that the data
// follows the structure or rules required by the application.
//
// Runtime validation checks the actual values before they are used.
// This is important because imported files can contain missing,
// incorrectly typed or unsupported data.
export function validateProjectDataJson(jsonContent: string): ProjectDataExport {
    let parsedData: unknown;

    // Parse the JSON content.
    //
    // try-catch handles parsing errors without allowing an invalid JSON file
    // to interrupt the normal application flow.
    try {
        parsedData = JSON.parse(jsonContent);
    } catch {
        throw new Error('The selected file does not contain valid JSON.');
    }

    const errors: string[] = [];

    // Check the export metadata and root structure.
    //
    // The root of the JSON file must be an object containing
    // the expected export format, version, timestamp and data.
    if (!isRecord(parsedData)) {
        throw new Error('The JSON file must contain an object.');
    }
    if (parsedData.format !== 'advanced-task-management-system') {
        errors.push('Unsupported or missing export format.');
    }
    if (parsedData.version !== 1) {
        errors.push('Unsupported or missing export version. Expected version 1.');
    }
    if (typeof parsedData.exportedAt !== 'string' || !isValidDateString(parsedData.exportedAt)) {
        errors.push('exportedAt must contain a valid date-time string.');
    }
    if (!isRecord(parsedData.data)) {
        errors.push('The data property must contain an object.');
    }
    if (errors.length > 0 || !isRecord(parsedData.data)) {
        throw new Error(errors.join('\n'));
    }

    // Access the individual collections inside the data object.
    // These are initially treated as unknown arrays because their actual
    // contents must be validated before they can be trusted.
    const data = parsedData.data;
    const projects = data.projects as unknown[];
    const sections = data.sections as unknown[];
    const tasks = data.tasks as unknown[];
    const tags = data.tags as unknown[];
    const taskTags = data.taskTags as unknown[];
    const taskDependencies = data.taskDependencies as unknown[];

    // Validate that all required collections are arrays.
    //
    // Array.isArray() checks whether a value is actually an array at runtime.
    // Checking the collections first prevents errors when using methods
    // such as forEach() on missing or incorrectly typed values.
    const collectionNames = [
        'projects',
        'sections',
        'tasks',
        'tags',
        'taskTags',
        'taskDependencies'
    ] as const;

    for (const collectionName of collectionNames) {
        if (!Array.isArray(data[collectionName])) {
            errors.push(`data.${collectionName} must be an array.`);
        }
    }

    // Stop validation if the required collections are missing or invalid.
    if (errors.length > 0) {
        throw new Error(errors.join('\n'));
    }

    // Reusable field validation functions.
    //
    // These helper functions reduce repeated validation code.
    // They also make the validation rules easier to maintain
    // because the same checks can be reused across different record types.

    // Check that a field contains a non-empty string.
    // allowEmpty permits an empty string when the field supports it.
    function checkString(record: Record<string, unknown>, field: string, path: string,
        allowEmpty = false
    ): void {
        const value = record[field];

        if (typeof value !== 'string' || (!allowEmpty && value.trim().length === 0)) {
            errors.push(`${path}.${field} must be a non-empty string.`);
        }
    }

    // Check that a field contains either a string or null.
    // This is useful for optional database fields.
    function checkNullableString(record: Record<string, unknown>, field: string, path: string): void {
        const value = record[field];

        if (value !== null && typeof value !== 'string') {
            errors.push(`${path}.${field} must be a string or null.`);
        }
    }

    // Check that a field contains either a valid date string or null.
    function checkNullableDate(record: Record<string, unknown>, field: string, path: string): void {
        const value = record[field];

        if (value !== null && (typeof value !== 'string' || !isValidDateString(value))) {
            errors.push(`${path}.${field} must be a valid date string or null.`);
        }
    }

    // Check that a field contains a finite number.
    // Number.isFinite() rejects NaN and positive or negative Infinity.
    function checkNumber(record: Record<string, unknown>, field: string, path: string): void {
        if (typeof record[field] !== 'number' || !Number.isFinite(record[field])) {
            errors.push(`${path}.${field} must be a valid number.`);
        }
    }

    // Validate project records.
    //
    // forEach() checks each record individually.
    // The index is included in the error path so the user can identify
    // which project record contains invalid data.
    projects.forEach((project, index) => {
        const path = `data.projects[${index}]`;
        // Make sure the current record is an object before accessing its fields.
        if (!isRecord(project)) {
            errors.push(`${path} must be an object.`);
            return;
        }
        checkString(project, 'id', path);
        checkString(project, 'name', path);
        checkNullableString(project, 'description', path);
        checkNullableString(project, 'color', path);
        checkNullableDate(project, 'start_date', path);
        checkNullableDate(project, 'end_date', path);
        checkNullableDate(project, 'archived_at', path);
    });

    // Validate section records.
    sections.forEach((section, index) => {
        const path = `data.sections[${index}]`;
        if (!isRecord(section)) {
            errors.push(`${path} must be an object.`);
            return;
        }
        checkString(section, 'id', path);
        checkString(section, 'project_id', path);
        checkString(section, 'name', path);
        checkNumber(section, 'position', path);
    });

    // Define the supported task priorities, statuses and recurrence values.
    //
    // These arrays act as allowlists.
    // An imported value must match one of the supported options
    // instead of allowing arbitrary values into the application.
    const validPriorities = ['Low', 'Medium', 'High', 'Urgent'];
    const validStatuses = ['Backlog', 'To Do', 'In Progress', 'In Review', 'Done'];
    const validRecurrences = ['daily', 'weekly', 'monthly'];

    // Validate task records.
    tasks.forEach((task, index) => {
        const path = `data.tasks[${index}]`;

        if (!isRecord(task)) {
            errors.push(`${path} must be an object.`);
            return;
        }

        // Validate required and nullable task fields.
        checkString(task, 'id', path);
        checkNullableString(task, 'project_id', path);
        checkNullableString(task, 'section_id', path);
        checkNullableString(task, 'parent_task_id', path);
        checkNullableString(task, 'assignee_id', path);
        checkNullableString(task, 'recurrence_source_id', path);
        checkString(task, 'title', path);
        checkNullableString(task, 'description', path);

        // Check that priority and status match the application's supported values.
        // String() converts the value into a string for comparison.
        if (!validPriorities.includes(String(task.priority))) {
            errors.push(`${path}.priority contains an unsupported value.`);
        }

        if (!validStatuses.includes(String(task.status))) {
            errors.push(`${path}.status contains an unsupported value.`);
        }

        checkNullableDate(task, 'start_date', path);
        checkNullableDate(task, 'due_date', path);

        // Recurrence is optional, but any non-null value must be supported.
        if (task.recurrence !== null && !validRecurrences.includes(String(task.recurrence))) {
            errors.push(`${path}.recurrence contains an unsupported value.`);
        }

        // Validate position only when the property exists.
        // The 'in' operator checks whether an object contains a property.
        if ('position' in task && task.position !== null &&
            (typeof task.position !== 'number' || !Number.isFinite(task.position))
        ) {
            errors.push(`${path}.position must be a number or null.`);
        }

        // Created and updated timestamps must contain valid date strings.
        if (typeof task.created_at !== 'string' || !isValidDateString(task.created_at)) {
            errors.push(`${path}.created_at must be a valid date-time string.`);
        }

        if (typeof task.updated_at !== 'string' || !isValidDateString(task.updated_at)) {
            errors.push(`${path}.updated_at must be a valid date-time string.`);
        }
        checkNullableDate(task, 'archived_at', path);
        checkNullableDate(task, 'deleted_at', path);
    });

    // Validate tag records.
    tags.forEach((tag, index) => {
        const path = `data.tags[${index}]`;
        if (!isRecord(tag)) {
            errors.push(`${path} must be an object.`);
            return;
        }
        checkString(tag, 'id', path);
        checkString(tag, 'name', path);
        checkNullableString(tag, 'color', path);
    });

    // Validate task-tag relationship records.
    // Each assignment must contain the IDs of its related task and tag.
    taskTags.forEach((assignment, index) => {
        const path = `data.taskTags[${index}]`;
        if (!isRecord(assignment)) {
            errors.push(`${path} must be an object.`);
            return;
        }
        checkString(assignment, 'task_id', path);
        checkString(assignment, 'tag_id', path);
    });

    // Validate task dependency records.
    // Each dependency must identify both the task and the task it depends on.
    taskDependencies.forEach((dependency, index) => {
        const path = `data.taskDependencies[${index}]`;
        if (!isRecord(dependency)) {
            errors.push(`${path} must be an object.`);
            return;
        }
        checkString(dependency, 'id', path);
        checkString(dependency, 'task_id', path);
        checkString(dependency, 'depends_on_task_id', path);
    });

    // Stop the import validation if any field contains invalid data.
    //
    // All validation errors are collected before throwing an error.
    // This allows multiple problems to be displayed together
    // instead of making the user correct one error at a time.
    //
    // map() adds a dash before each error to make the message easier to read.
    if (errors.length > 0) {
        throw new Error(`JSON validation failed:\n${errors.map((error) => `- ${error}`).join('\n')}`);
    }

    // Return the validated data in the application's export structure.
    //
    // The type assertion tells TypeScript to treat the parsed object
    // as ProjectDataExport after the runtime validation has succeeded.
    // Unlike a normal type assertion, the checks above actually examine
    // the imported values before returning them.
    return parsedData as unknown as ProjectDataExport;
}

// Validate relationships and duplicate records in an imported JSON file.
export async function validateProjectDataRelationships(exportData: ProjectDataExport): Promise<void> {
    const errors: string[] = [];

    const { projects, sections, tasks, tags, taskTags, taskDependencies } = exportData.data;

    // Retrieve registered users to validate task assignees.
    const users: UserProfile[] = await getUsers();

    // Create lookup sets for checking record IDs.
    const projectIds = new Set<string>();
    const sectionIds = new Set<string>();
    const taskIds = new Set<string>();
    const tagIds = new Set<string>();
    const dependencyIds = new Set<string>();
    const userIds = new Set(users.map((user) => user.id));

    // Create lookup maps for related records.
    const projectsById = new Map(projects.map((project) => [project.id, project]));
    const sectionsById = new Map(sections.map((section) => [section.id, section]));
    const tasksById = new Map(tasks.map((task) => [task.id, task]));

    // Check project IDs for duplicates.
    projects.forEach((project, index) => {
        const path = `Project ${index + 1}`;

        if (projectIds.has(project.id)) {
            errors.push(`${path} has a duplicate project ID: ${project.id}.`);
        }

        projectIds.add(project.id);
    });

    // Check section IDs, project references and names within each project.
    const sectionNames = new Set<string>();

    sections.forEach((section, index) => {
        const path = `Section ${index + 1}`;
        const sectionNameKey = `${section.project_id}:${section.name.trim().toLowerCase()}`;

        if (sectionIds.has(section.id)) {
            errors.push(`${path} has a duplicate section ID: ${section.id}.`);
        }

        if (!projectsById.has(section.project_id)) {
            errors.push(`${path} references a project that does not exist: ${section.project_id}.`);
        }

        if (sectionNames.has(sectionNameKey)) {
            errors.push(`${path} duplicates a section name within the same project.`);
        }

        sectionIds.add(section.id);
        sectionNames.add(sectionNameKey);
    });

    // Check task IDs and their related records.
    tasks.forEach((task, index) => {
        const path = `Task ${index + 1}`;

        if (taskIds.has(task.id)) {
            errors.push(`${path} has a duplicate task ID: ${task.id}.`);
        }

        taskIds.add(task.id);

        if (task.project_id && !projectIds.has(task.project_id)) {
            errors.push(`${path} references a project that does not exist: ${task.project_id}.`);
        }

        if (task.section_id) {
            const section = sectionsById.get(task.section_id);

            if (!section) {
                errors.push(`${path} references a section that does not exist: ${task.section_id}.`);
            } else if (section.project_id !== task.project_id) {
                errors.push(`${path} references a section belonging to a different project.`);
            }
        }

        if (task.parent_task_id) {
            if (task.parent_task_id === task.id) {
                errors.push(`${path} cannot reference itself as its parent task.`);
            } else {
                const parentTask = tasksById.get(task.parent_task_id);

                if (!parentTask) {
                    errors.push(`${path} references a parent task that does not exist: ${task.parent_task_id}.`);
                } else {
                    // Ensure the checklist item and its parent belong to the same project.
                    if (task.project_id !== parentTask.project_id) {
                        errors.push(`${path} must belong to the same project as its parent task.`);
                    }

                    // Ensure the checklist item and its parent belong to the same section.
                    if (task.section_id !== parentTask.section_id) {
                        errors.push(`${path} must belong to the same section as its parent task.`);
                    }
                }
            }
        }

        if (task.recurrence_source_id && !tasksById.has(task.recurrence_source_id)) {
            errors.push(`${path} references a recurring source task that does not exist.`);
        }

        if (task.assignee_id && !userIds.has(task.assignee_id)) {
            errors.push(`${path} references an assignee that does not exist: ${task.assignee_id}.`);
        }
    });

    // Detect circular parent-task relationships using depth-first search.
    const visitedParentTasks = new Set<string>();
    const visitingParentTasks = new Set<string>();

    function checkParentTaskCycle(taskId: string): boolean {
        if (visitingParentTasks.has(taskId)) return true;
        if (visitedParentTasks.has(taskId)) return false;

        visitingParentTasks.add(taskId);

        const task = tasksById.get(taskId);

        if (task?.parent_task_id && tasksById.has(task.parent_task_id)) {
            if (checkParentTaskCycle(task.parent_task_id)) {
                return true;
            }
        }

        visitingParentTasks.delete(taskId);
        visitedParentTasks.add(taskId);

        return false;
    }

    for (const taskId of taskIds) {
        if (checkParentTaskCycle(taskId)) {
            errors.push('Circular checklist parent relationships were detected.');
            break;
        }
    }

    // Check tag IDs for duplicates.
    tags.forEach((tag, index) => {
        const path = `Tag ${index + 1}`;

        if (tagIds.has(tag.id)) {
            errors.push(`${path} has a duplicate tag ID: ${tag.id}.`);
        }

        tagIds.add(tag.id);
    });

    // Check task-tag references and duplicate assignments.
    const taskTagPairs = new Set<string>();

    taskTags.forEach((assignment, index) => {
        const path = `Task-tag assignment ${index + 1}`;
        const pair = JSON.stringify([assignment.task_id, assignment.tag_id]);

        if (!taskIds.has(assignment.task_id)) {
            errors.push(`${path} references a task that does not exist.`);
        }

        if (!tagIds.has(assignment.tag_id)) {
            errors.push(`${path} references a tag that does not exist.`);
        }

        if (taskTagPairs.has(pair)) {
            errors.push(`${path} is a duplicate task-tag assignment.`);
        }

        taskTagPairs.add(pair);
    });

    // Check dependency references, IDs and duplicate relationships.
    const dependencyPairs = new Set<string>();
    const dependencyGraph = new Map<string, string[]>();

    taskDependencies.forEach((dependency, index) => {
        const path = `Task dependency ${index + 1}`;
        const pair = JSON.stringify([dependency.task_id, dependency.depends_on_task_id]);

        if (dependencyIds.has(dependency.id)) {
            errors.push(`${path} has a duplicate dependency ID: ${dependency.id}.`);
        }

        if (!taskIds.has(dependency.task_id)) {
            errors.push(`${path} references a task that does not exist: ${dependency.task_id}.`);
        }

        if (!taskIds.has(dependency.depends_on_task_id)) {
            errors.push(`${path} references a dependent task that does not exist: ${dependency.depends_on_task_id}.`);
        }

        if (dependency.task_id === dependency.depends_on_task_id) {
            errors.push(`${path} cannot reference the same task as both tasks.`);
        }

        if (dependencyPairs.has(pair)) {
            errors.push(`${path} is duplicated.`);
        }

        dependencyIds.add(dependency.id);
        dependencyPairs.add(pair);

        const relatedTasks = dependencyGraph.get(dependency.task_id) ?? [];
        relatedTasks.push(dependency.depends_on_task_id);
        dependencyGraph.set(dependency.task_id, relatedTasks);
    });

    // Detect circular task dependencies using depth-first search.
    const visitedTasks = new Set<string>();
    const visitingTasks = new Set<string>();

    function checkDependencyCycle(taskId: string): boolean {
        if (visitingTasks.has(taskId)) return true;
        if (visitedTasks.has(taskId)) return false;

        visitingTasks.add(taskId);

        const relatedTasks = dependencyGraph.get(taskId) ?? [];

        for (const relatedTaskId of relatedTasks) {
            if (checkDependencyCycle(relatedTaskId)) {
                return true;
            }
        }

        visitingTasks.delete(taskId);
        visitedTasks.add(taskId);

        return false;
    }

    for (const taskId of taskIds) {
        if (checkDependencyCycle(taskId)) {
            errors.push('Circular task dependencies were detected.');
            break;
        }
    }

    // Reject the import when any relationship or duplicate is invalid.
    if (errors.length > 0) {
        throw new Error(`Relationship validation failed:\n${errors.map((error) => `- ${error}`).join('\n')}`);
    }
}