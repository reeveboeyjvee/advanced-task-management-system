import { useEffect, useMemo, useState } from 'react';
import { useTaskState, useProjectState, usePeopleState, useAppStatus } from '../state/StateContext';
import { useAuth } from './useAuth';

import { getTags, getTaskTagAssignments } from '../api/tagApi';
import { getTaskDependencies } from '../api/taskDependencyApi';
import { getAllComments } from '../api/commentApi';
import { getAllAuditLogs } from '../api/auditApi';

import type { Tag } from '../types/tag';
import type { UserListItem } from '../types/user';
import type { TaskDependency } from '../types/task';
import type { Comment } from '../types/comment';
import type { Audit } from '../types/audit';
import type { GlobalSearchResult } from '../types/globalSearch';

// Store all additional records required by Global Search.
interface GlobalSearchData {
    tags: Tag[];
    users: UserListItem[];
    dependencies: TaskDependency[];
    comments: Comment[];
    auditLogs: Audit[];
    tagAssignments: { task_id: string; tag_id: string }[];
}

// Provide empty arrays before the additional data has been retrieved.
const initialSearchData: GlobalSearchData = {
    tags: [],
    users: [],
    dependencies: [],
    comments: [],
    auditLogs: [],
    tagAssignments: [],
};

// Check whether any searchable field contains the entered keyword.
function matchesSearch(keyword: string, values: (string | null | undefined)[]): boolean {
    return values.some((value) => value?.toLowerCase().includes(keyword) ?? false);
}

// Convert audit changes into searchable text.
// Audit changes can contain different value types, so JSON.stringify()
// provides a consistent string representation for searching.
function getAuditSearchText(audit: Audit): string {
    return audit.changes ? JSON.stringify(audit.changes) : '';
}

// Retrieve all searchable records and filter them using one search input.
export function useGlobalSearch(search: string) {
    // Retrieve the authenticated user's information.
    const { user, isLoading: authLoading } = useAuth();
    const userId = user?.id;

    // Retrieve the shared application data.
    // These records are already loaded by StateContext.
    const { tasks } = useTaskState();
    const { projects, archivedProjects, sections } = useProjectState();
    const { users } = usePeopleState();
    const { isLoading: stateLoading } = useAppStatus();

    // Store additional records that are not currently available in StateContext.
    const [searchData, setSearchData] = useState<GlobalSearchData>(initialSearchData);

    // Track whether the additional search records are being retrieved.
    const [isSearchDataLoading, setIsSearchDataLoading] = useState<boolean>(true);

    // Store any error encountered while retrieving the search records.
    const [error, setError] = useState<string | null>(null);

    // Retrieve additional data when the authenticated user changes.
    useEffect(() => {
        // Wait until the authentication check has finished.
        if (authLoading) return;

        // Clear the previous user's search data when no user is authenticated.
        if (!userId) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setSearchData(initialSearchData);
            setError(null);
            setIsSearchDataLoading(false);
            return;
        }

        // Track whether this effect is still active.
        // This prevents an outdated request from updating state after cleanup.
        let isActive = true;

        // Retrieve all additional records required for Global Search.
        async function loadSearchData(): Promise<void> {
            setIsSearchDataLoading(true);
            setError(null);

            try {
                // Run the independent database requests at the same time.
                // Promise.all() waits until every request has completed.
                const [tags, dependencies, comments, auditLogs, tagAssignments] = await Promise.all(
                    [
                        getTags(),
                        getTaskDependencies(),
                        getAllComments(),
                        getAllAuditLogs(),
                        getTaskTagAssignments(tasks.map((task) => task.id)),
                    ],
                );

                // Only update the search data if this request is still active.
                if (isActive) {
                    setSearchData({
                        tags,
                        users,
                        dependencies,
                        comments,
                        auditLogs,
                        tagAssignments,
                    });
                }
            } catch (error) {
                // Only handle errors from the latest active request.
                if (isActive) {
                    console.error('Unable to load Global Search data:', error);

                    setError(
                        error instanceof Error
                            ? error.message
                            : 'Unable to load Global Search data.',
                    );
                }
            } finally {
                // Stop the loading state when the active request finishes.
                if (isActive) {
                    setIsSearchDataLoading(false);
                }
            }
        }

        loadSearchData();

        // Mark the request as inactive when the user changes or the component unmounts.
        return () => {
            isActive = false;
        };
    }, [authLoading, userId, tasks, users]);

    // Combine all available data sources and filter them using the search keyword.
    const results = useMemo((): GlobalSearchResult[] => {
        // Remove unnecessary spaces and ignore letter casing.
        const keyword = search.trim().toLowerCase();

        // Do not display search results when the input is empty.
        if (!keyword) return [];

        // Store all matching results in one array.
        const searchResults: GlobalSearchResult[] = [];

        // Combine active and archived projects so both can be searched.
        const allProjects = [...projects, ...archivedProjects];

        // Create lookup maps to retrieve related records efficiently.
        // A Map stores records using their IDs as keys.
        const projectMap = new Map(allProjects.map((project) => [project.id, project]));
        const taskMap = new Map(tasks.map((task) => [task.id, task]));
        const sectionMap = new Map(sections.map((section) => [section.id, section]));
        const userMap = new Map(users.map((user) => [user.id, user]));
        const tagMap = new Map(searchData.tags.map((tag) => [tag.id, tag]));

        // Group tag assignments by task ID.
        // This allows the search to identify which tags belong to each task.
        const taskTagsMap = new Map<string, Tag[]>();

        searchData.tagAssignments.forEach((assignment) => {
            const tag = tagMap.get(assignment.tag_id);

            if (tag) {
                const existingTags = taskTagsMap.get(assignment.task_id) ?? [];
                taskTagsMap.set(assignment.task_id, [...existingTags, tag]);
            }
        });

        // Search active and archived projects.
        allProjects.forEach((project) => {
            if (
                matchesSearch(keyword, [
                    project.name,
                    project.description,
                    project.color,
                    project.start_date,
                    project.end_date,
                ])
            ) {
                searchResults.push({
                    id: `project-${project.id}`,
                    category: 'Project',
                    title: project.name,
                    description: project.description,
                    path: '/projects',
                });
            }
        });

        // Search tasks and subtasks.
        // A task with parent_task_id set is treated as a subtask.
        tasks.forEach((task) => {
            const project = task.project_id ? projectMap.get(task.project_id) : undefined;
            const section = task.section_id ? sectionMap.get(task.section_id) : undefined;
            const assignee = task.assignee_id ? userMap.get(task.assignee_id) : undefined;
            const parentTask = task.parent_task_id ? taskMap.get(task.parent_task_id) : undefined;
            const tags = taskTagsMap.get(task.id) ?? [];

            // Include related information so users can find tasks using associated details.
            const searchableTaskValues = [
                task.title,
                task.description,
                task.status,
                task.priority,
                task.start_date,
                task.due_date,
                task.recurrence,
                project?.name,
                project?.description,
                section?.name,
                assignee?.name,
                assignee?.email,
                parentTask?.title,
                ...tags.map((tag) => tag.name),
            ];

            if (matchesSearch(keyword, searchableTaskValues)) {
                const isSubtask = task.parent_task_id !== null;

                searchResults.push({
                    id: `${isSubtask ? 'subtask' : 'task'}-${task.id}`,
                    category: isSubtask ? 'Subtask' : 'Task',
                    title: task.title,
                    description: task.description,
                    path: task.project_id
                        ? `/tasks?projectId=${encodeURIComponent(task.project_id)}`
                        : '/tasks',
                });
            }
        });

        // Search sections using their names and associated project information.
        sections.forEach((section) => {
            const project = projectMap.get(section.project_id);

            if (matchesSearch(keyword, [section.name, project?.name, project?.description])) {
                searchResults.push({
                    id: `section-${section.id}`,
                    category: 'Section',
                    title: section.name,
                    description: project ? `Section in ${project.name}` : 'Project section',
                    path: `/tasks?projectId=${encodeURIComponent(section.project_id)}`,
                });
            }
        });

        // Search tags by their names and colours.
        searchData.tags.forEach((tag) => {
            if (matchesSearch(keyword, [tag.name, tag.color])) {
                searchResults.push({
                    id: `tag-${tag.id}`,
                    category: 'Tag',
                    title: tag.name,
                    description: tag.color ? `Tag colour: ${tag.color}` : 'Task tag',
                    path: '/projects',
                });
            }
        });

        // Search registered user profiles.
        users.forEach((profile) => {
            if (matchesSearch(keyword, [profile.name, profile.email])) {
                searchResults.push({
                    id: `user-${profile.id}`,
                    category: 'User',
                    title: profile.name,
                    description: profile.email,
                    path: '/team',
                });
            }
        });

        // Search task dependencies using the titles of both related tasks.
        searchData.dependencies.forEach((dependency) => {
            const task = taskMap.get(dependency.task_id);
            const prerequisiteTask = taskMap.get(dependency.depends_on_task_id);

            if (
                matchesSearch(keyword, [
                    task?.title,
                    prerequisiteTask?.title,
                    task?.description,
                    prerequisiteTask?.description,
                ])
            ) {
                searchResults.push({
                    id: `dependency-${dependency.id}`,
                    category: 'Dependency',
                    title: task?.title ?? 'Unknown task',
                    description: prerequisiteTask
                        ? `Depends on: ${prerequisiteTask.title}`
                        : 'Task dependency',
                    path: task?.project_id
                        ? `/tasks?projectId=${encodeURIComponent(task.project_id)}`
                        : '/tasks',
                });
            }
        });

        // Search comments using their text, author and related task information.
        searchData.comments.forEach((comment) => {
            const task = taskMap.get(comment.task_id);
            const author = userMap.get(comment.user_id);

            if (matchesSearch(keyword, [comment.text, author?.name, author?.email, task?.title])) {
                searchResults.push({
                    id: `comment-${comment.id}`,
                    category: 'Comment',
                    title: task ? `Comment on: ${task.title}` : 'Task comment',
                    description: comment.text,
                    path: task?.project_id
                        ? `/tasks?projectId=${encodeURIComponent(task.project_id)}`
                        : '/tasks',
                });
            }
        });

        // Search audit history using the action, entity and recorded changes.
        searchData.auditLogs.forEach((audit) => {
            const auditChanges = getAuditSearchText(audit);
            const entityTitle =
                audit.entity === 'project'
                    ? (projectMap.get(audit.entity_id)?.name ?? '')
                    : (taskMap.get(audit.entity_id)?.title ?? '');

            if (
                matchesSearch(keyword, [
                    audit.entity,
                    audit.action,
                    audit.changed_at,
                    auditChanges,
                    entityTitle,
                ])
            ) {
                searchResults.push({
                    id: `activity-${audit.id}`,
                    category: 'Activity',
                    title: entityTitle || `${audit.entity} ${audit.action}`,
                    description: `${audit.action} ${audit.entity} activity`,
                    path: audit.entity === 'project' ? '/projects' : '/tasks',
                });
            }
        });

        // Provide searchable shortcuts to the main application pages.
        // These are navigation results rather than database records.
        const pages: GlobalSearchResult[] = [
            {
                id: 'page-dashboard',
                category: 'Page',
                title: 'Dashboard',
                description: 'View your task and project overview.',
                path: '/',
            },
            {
                id: 'page-list',
                category: 'Page',
                title: 'List',
                description: 'View and manage tasks in a list.',
                path: '/tasks',
            },
            {
                id: 'page-board',
                category: 'Page',
                title: 'Board',
                description: 'View tasks using the Kanban board.',
                path: '/board',
            },
            {
                id: 'page-calendar',
                category: 'Page',
                title: 'Calendar',
                description: 'View tasks by date.',
                path: '/calendar',
            },
            {
                id: 'page-timeline',
                category: 'Page',
                title: 'Timeline',
                description: 'View project and task timelines.',
                path: '/timeline',
            },
            {
                id: 'page-projects',
                category: 'Page',
                title: 'Projects',
                description: 'View and manage your projects.',
                path: '/projects',
            },
            {
                id: 'page-team',
                category: 'Page',
                title: 'Team',
                description: 'View team members.',
                path: '/team',
            },
        ];

        // Add matching navigation pages to the same result list.
        pages.forEach((page) => {
            if (matchesSearch(keyword, [page.title, page.description])) {
                searchResults.push(page);
            }
        });

        return searchResults;
    }, [search, tasks, projects, archivedProjects, sections, users, searchData]);

    // Combine the loading states from the shared application data and search data.
    const isLoading = authLoading || stateLoading || isSearchDataLoading;

    // Return the search results and their loading/error states to the component.
    return { results, isLoading, error };
}
