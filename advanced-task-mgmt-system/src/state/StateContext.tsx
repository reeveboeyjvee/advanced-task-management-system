import { createContext, useCallback, useContext, useEffect, useReducer, useRef, useState, type ReactNode,
    type Dispatch
} from 'react';
import { supabase } from '../api/supabase';
import { useAuth } from '../hooks/useAuth';
import { taskReducer, initialTaskState, type TaskAction } from './taskReducer';
import type { Task } from '../types/task';
import type { Project } from '../types/project';
import { getSections } from '../api/sectionApi';
import type { Section } from '../types/section';
import { getUsers } from '../api/userApi';
import type { UserProfile } from '../types/user';

// Information and functions shared across the application.
interface StateContextType {
    users: UserProfile[];
    tasks: Task[];
    projects: Project[];
    archivedProjects: Project[];
    sections: Section[];
    isLoading: boolean;
    error: string | null;
    // `dispatch` is a trigger state updates by sending an "action" to a state management system
    dispatch: Dispatch<TaskAction>;
    refreshData: () => Promise<void>;
    updateProjectArchiveState: (project: Project) => void;
}

const StateContext = createContext<StateContextType | null>(null);

// StateProvider loads shared data when an authenticated user is available
export function StateProvider({ children }: { children: ReactNode }) {
    const { user, isLoading: authLoading } = useAuth();
    const userId = user?.id;

    // Store registered user profiles for displaying task assignees.
    const [users, setUsers] = useState<UserProfile[]>([]);

    // Manage tasks using the task reducer.
    // Manage complex state logic in function components.
    const [tasks, dispatch] = useReducer(taskReducer, initialTaskState);

    // Manage projects using useState
    const [projects, setProjects] = useState<Project[]>([]);

    // Store archived projects separately from active projects.
    const [archivedProjects, setArchivedProjects] = useState<Project[]>([]);

    // Manage sections using useState
    const [sections, setSections] = useState<Section[]>([]);

    // Loading and error states
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);

    // Track the latest database request to prevent outdated results being applied
    const requestId = useRef(0);

    // Retrieve tasks, projects and sections from Supabase
    const refreshData = useCallback(async () => {
        const currentRequest = ++requestId.current;

        if (!userId) {
            setUsers([]);
            setProjects([]);
            setArchivedProjects([]);
            setSections([]);
            dispatch({ type: 'SET_TASKS', payload: [] });
            setError(null);
            setIsLoading(false);
            return;
        }
        setIsLoading(true);
        setError(null);

        try {
            // Retrieve tasks that have not been soft-deleted and projects from Supabase.
            // Promise.all() runs both database queries at the same time instead of waiting
            // for the first query to finish before starting the second one.
            const [taskResult, projectResult, sectionResult, userResult] = await Promise.all([
                // Fetch all columns (*) from the tasks table.
                // .is("deleted_at", null) retrieves only tasks where deleted_at is NULL,
                // meaning they have not been soft-deleted.
                // .order() sorts the tasks by creation date, newest first.
                supabase
                    .from('tasks')
                    .select('*')
                    .is('deleted_at', null)
                    .order('created_at', { ascending: false }),

                // Fetch all columns (*) from the projects table.
                // .order() sorts projects alphabetically by name, A to Z.
                supabase.from('projects').select('*').order('name', { ascending: true }),

                getSections(),
                getUsers()
            ]);

            // Check whether the tasks query returned an error.
            // If an error exists, throw it so the catch block can handle it.
            // These are for the both codes.
            if (taskResult.error) throw taskResult.error;
            if (projectResult.error) throw projectResult.error;

            // Only apply results from the latest request
            if (currentRequest === requestId.current) {
                // Send an action to the TaskReducer to update the shared task state
                dispatch({
                    // SET_TASKS tells the reducer to replace the existing task with the tasks retrieved from
                    // Supabase.
                    type: 'SET_TASKS',

                    // Use the retrieved task data as the payload.
                    // If Supabase returns null instead of an array, use an empty array.
                    // `as Task[]` tells TypeScript to treat the data as an array of Task objects.
                    payload: (taskResult.data ?? []) as Task[]
                });

                const allProjects = (projectResult.data ?? []) as Project[];
                // Keep active and archived projects in separate state variables.
                setProjects(allProjects.filter((project) => project.archived_at === null));
                setArchivedProjects(allProjects.filter((project) => project.archived_at !== null));
                setSections(sectionResult);
                setUsers(userResult);
            }
        } catch (error) {
            // Ignore errors from outdated requests.
            if (currentRequest === requestId.current) {
                // Display the error in the browser console to help with debugging.
                console.error(error);

                // Update the error state so the application can display an error message.
                // If the error is a standard JavaScript Error, display its message.
                // Otherwise, display a default error message.
                setError(
                    error instanceof Error
                        ? error.message
                        : 'Unable to load tasks, projects and sections.'
                );

                throw error;
            }
        } finally {
            // Only the latest request should control the loading state.
            if (currentRequest === requestId.current) {
                // Stop the loading state regardless of whether the queries succeeded or failed.
                // This allows the application to stop displaying its loading indicator.
                setIsLoading(false);
            }
        }
    }, [userId]);

    const updateProjectArchiveState = useCallback((archivedProject: Project) => {
        if (archivedProject.archived_at === null) {
            setArchivedProjects((currentProjects) =>
                currentProjects.filter((project) => project.id !== archivedProject.id)
            );
            // Restore the project and keep the list sorted alphabetically.
            setProjects((currentProjects) =>
                [
                    ...currentProjects.filter((project) => project.id !== archivedProject.id),
                    archivedProject
                ].sort((a, b) => a.name.localeCompare(b.name))
            );
        } else {
            setProjects((currentProjects) =>
                currentProjects.filter((project) => project.id !== archivedProject.id)
            );
            setArchivedProjects((currentProjects) =>
                [
                    ...currentProjects.filter((project) => project.id !== archivedProject.id),
                    archivedProject
                ].sort((a, b) => a.name.localeCompare(b.name))
            );
        }
    }, []);

    // Load data when authentication finishes or the user changes.
    useEffect(() => {
        // Wait until authentication checking is complete before loading user data.
        // If authentication is still loading, exit this effect for now.
        if (authLoading) return;

        // eslint-disable-next-line react-hooks/set-state-in-effect
        refreshData().catch(() => {
            // The refreshData function already stores the error in shared state.
        });

        return () => {
            // eslint-disable-next-line react-hooks/exhaustive-deps
            requestId.current++;
        };

        // Run this effect again when the user or authentication loading state changes.
    }, [authLoading, refreshData]);

    return (
        <StateContext.Provider
            value={{
                users,
                tasks,
                projects,
                archivedProjects,
                sections,
                isLoading,
                error,
                dispatch,
                refreshData,
                updateProjectArchiveState
            }}
        >
            {children}
        </StateContext.Provider>
    )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAppState(): StateContextType {
    const context = useContext(StateContext);
    if (!context) {
        throw new Error('useAppState must be used within a StateProvider');
    }
    return context;
}