/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState,
    type ReactNode, type Dispatch, type SetStateAction
} from 'react';
import { supabase } from '../api/supabase';
import { useAuth } from '../hooks/useAuth';
import { taskReducer, initialTaskState, type TaskAction } from './taskReducer';
import type { Task, TaskDependency } from '../types/task';
import { getTaskDependencies } from '../api/taskDependencyApi';
import type { Project } from '../types/project';
import { getSections } from '../api/sectionApi';
import type { Section } from '../types/section';
import { getUsers, getUserProfile, updateUserProfile } from '../api/userApi';
import type { UserListItem, UserProfile } from '../types/user';
import { getTasks } from '../api/taskApi';
    
// Information and functions shared across the application.
interface StateContextType {
    users: UserListItem[];
    profile: UserProfile | null;
    avatarColor: string;
    setAvatarColor: Dispatch<React.SetStateAction<string>>;
    avatarColors: Record<string, string>;
    avatarColorSaveStatus: 'idle' | 'saving' | 'saved' | 'error';
    tasks: Task[];
    projects: Project[];
    archivedProjects: Project[];
    sections: Section[];
    isLoading: boolean;
    error: string | null;
    dispatch: Dispatch<TaskAction>;
    refreshData: () => Promise<void>;
    updateProjectArchiveState: (project: Project) => void;
    updateProfile: (name: string) => Promise<UserProfile>;
    dependencies: TaskDependency[];
    isLoadingDependencies: boolean;
    dependencyError: string | null;
    refreshDependencies: () => Promise<void>;
    addDependencyToState: (dependency: TaskDependency) => void;
    removeDependencyFromState: (dependencyId: string) => void;
}

type TaskStateContextType = Pick<StateContextType, 'tasks' | 'dispatch'> & {
    taskTagsRefreshVersion: number;
    notifyTaskTagsChanged: () => void;
};

type ProjectStateContextType = Pick<StateContextType,
    'projects' | 'archivedProjects' | 'sections' | 'updateProjectArchiveState'
>;

type DependencyStateContextType = Pick<StateContextType,
    | 'dependencies'
    | 'isLoadingDependencies'
    | 'dependencyError'
    | 'refreshDependencies'
    | 'addDependencyToState'
    | 'removeDependencyFromState'
>;

type PeopleStateContextType = Pick<StateContextType,
    'users' | 'avatarColors'
>;

type ProfileStateContextType = Pick<StateContextType,
    | 'profile'
    | 'avatarColor'
    | 'setAvatarColor'
    | 'avatarColorSaveStatus'
    | 'updateProfile'
>;

type AppStatusContextType = Pick<StateContextType,
    'isLoading' | 'error' | 'refreshData'
>;

const TaskStateContext = createContext<TaskStateContextType | null>(null);
const ProjectStateContext = createContext<ProjectStateContextType | null>(null);
const DependencyStateContext = createContext<DependencyStateContextType | null>(null);
const PeopleStateContext = createContext<PeopleStateContextType | null>(null);
const ProfileStateContext = createContext<ProfileStateContextType | null>(null);
const AppStatusContext = createContext<AppStatusContextType | null>(null);

// StateProvider loads shared data when an authenticated user is available
export function StateProvider({ children }: { children: ReactNode }) {
    const { user, isLoading: authLoading } = useAuth();
    const userId = user?.id;

    // Store registered user profiles for displaying task assignees.
    const [users, setUsers] = useState<UserListItem[]>([]);

    // Store avatar colours for all registered users.
    const [avatarColors, setAvatarColors] = useState<Record<string, string>>({});

    // Store the current authenticated user's profile.
    const [profile, setProfile] = useState<UserProfile | null>(null);

    // Share the avatar colour between SettingsPage and UserMenu.
    const [avatarColor, setAvatarColorState] = useState<string>('#808080');

    // Track the avatar colour saving status.
    const [avatarColorSaveStatus, setAvatarColorSaveStatus] =
        useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
    
    // Avatar color loaded for each user.
    const [avatarColorLoadedForUser, setAvatarColorLoadedForUser] = useState<string | null>(null);

    // Update the avatar colour and track its saving status.
    const setAvatarColor = useCallback<Dispatch<SetStateAction<string>>>(
        (value) => {
            const newColor = typeof value === 'function' ? value(avatarColor) : value;

            if (newColor === avatarColor) return;

            setAvatarColorState(newColor);

            if (userId && avatarColorLoadedForUser === userId) {
                setAvatarColorSaveStatus('saving');
            }
        },
        [avatarColor, userId, avatarColorLoadedForUser]
    );

    // Save the current user's avatar colour to Supabase Auth metadata.
    useEffect(() => {
        if (!userId || avatarColorLoadedForUser !== userId) return;
        if (!/^#[0-9A-Fa-f]{6}$/.test(avatarColor)) return;

        // eslint-disable-next-line react-hooks/set-state-in-effect
        setAvatarColors((currentColors) => ({
            ...currentColors,
            [userId]: avatarColor
        }));

        const timeout = window.setTimeout(async () => {
            try {
                const { error } = await supabase.auth.updateUser({
                    data: {
                        avatar_color: avatarColor
                    }
                });

                if (error) throw error;

                setAvatarColorSaveStatus('saved');
            } catch (error) {
                console.error('Unable to save avatar colour:', error);
                setAvatarColorSaveStatus('error');
            }
        }, 500);

        return () => window.clearTimeout(timeout);
    }, [avatarColor, userId, avatarColorLoadedForUser]);

    // Manage tasks using the task reducer.
    // Manage complex state logic in function components.
    const [tasks, dispatch] = useReducer(taskReducer, initialTaskState);

    const [taskTagsRefreshVersion, setTaskTagsRefreshVersion] = useState(0);
    const notifyTaskTagsChanged = useCallback(() => {
        setTaskTagsRefreshVersion((version) => version + 1);
    }, []);

    // Manage projects using useState
    const [projects, setProjects] = useState<Project[]>([]);

    // Store archived projects separately from active projects.
    const [archivedProjects, setArchivedProjects] = useState<Project[]>([]);

    // Manage sections using useState
    const [sections, setSections] = useState<Section[]>([]);

    // Loading and error states
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);

    // Dependency states
    const [dependencies, setDependencies] = useState<TaskDependency[]>([]);
    const [isLoadingDependencies, setIsLoadingDependencies] = useState(false);
    const [dependencyError, setDependencyError] = useState<string | null>(null);

    const dependencyRequestId = useRef(0);
    const dependencyOwnerId = useRef<string | null>(null);

    const refreshDependencies = useCallback(async () => {
        const currentRequestId = ++dependencyRequestId.current;

        if (!userId) {
            setDependencies([]);
            setIsLoadingDependencies(false);
            setDependencyError(null);
            dependencyOwnerId.current = null;
            return;
        }

        // Clear records when switching accounts.
        if (dependencyOwnerId.current !== userId) {
            setDependencies([]);
            dependencyOwnerId.current = userId;
        }

        setIsLoadingDependencies(true);
        setDependencyError(null);

        try {
            const dependencyData = await getTaskDependencies();

            // Ignore results from an outdated request.
            if (currentRequestId === dependencyRequestId.current) {
                setDependencies(dependencyData);
            }
        } catch (error) {
            console.error('Unable to load task dependencies:', error);

            if (currentRequestId === dependencyRequestId.current) {
                setDependencyError('Unable to load task dependencies.');
            }
        } finally {
            if (currentRequestId === dependencyRequestId.current) {
                setIsLoadingDependencies(false);
            }
        }
    }, [userId]);

    const addDependencyToState = useCallback((dependency: TaskDependency) => {
        setDependencies((previous) => {
            if (previous.some((item) => item.id === dependency.id)) {
                return previous;
            }
            return [...previous, dependency];
        });
    }, []);

    const removeDependencyFromState = useCallback((dependencyId: string) => {
        setDependencies((previous) =>
            previous.filter((dependency) => dependency.id !== dependencyId)
        );
    }, []);

    // Track the latest database request to prevent outdated results being applied
    const requestId = useRef(0);

    // Retrieve tasks, projects and sections from Supabase
    const refreshData = useCallback(async () => {
        const currentRequest = ++requestId.current;

        refreshDependencies();
        if (!userId) {
            setProfile(null);
            setAvatarColors({});
            setAvatarColorLoadedForUser(null);
            setAvatarColorSaveStatus('idle');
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
            const [taskData, projectResult, sectionResult, userResult, profileResult,
                avatarResult
            ] = await Promise.all([
                // Retrieves undeleted tasks
                getTasks(),

                // Fetch all columns (*) from the projects table.
                // .order() sorts projects alphabetically by name, A to Z.
                supabase.from('projects').select('*').order('name', { ascending: true }),

                getSections(),
                getUsers(),
                getUserProfile(userId),
                supabase.rpc('get_user_avatar_colors')
            ]);

            // Check whether the tasks query returned an error.
            // If an error exists, throw it so the catch block can handle it.
            // These are for the both codes.
            if (projectResult.error) throw projectResult.error;
            if (avatarResult.error) throw avatarResult.error;

            // Only apply results from the latest request
            if (currentRequest === requestId.current) {
                // Send an action to the TaskReducer to update the shared task state
                dispatch({
                    // SET_TASKS tells the reducer to replace the existing task with the tasks retrieved from
                    // Supabase.
                    type: 'SET_TASKS',

                    // Use the retrieved task data as the payload.
                    payload: taskData
                });

                const allProjects = (projectResult.data ?? []) as Project[];
                // Keep active and archived projects in separate state variables.
                setProjects(allProjects.filter((project) => project.archived_at === null));
                setArchivedProjects(allProjects.filter((project) => project.archived_at !== null));
                setSections(sectionResult);
                setUsers(userResult);
                setProfile(profileResult);

                // Convert the retrieved avatar colours into a user ID lookup.
                const sharedAvatarColors = Object.fromEntries(
                    (avatarResult.data ?? []).map((item: { user_id: string; avatar_color: string }) => [
                        item.user_id,
                        item.avatar_color
                    ])
                );

                setAvatarColors(sharedAvatarColors);

                // Set the current user's avatar colour.
                setAvatarColorState(sharedAvatarColors[userId] ?? '#808080');
                setAvatarColorSaveStatus('idle');
                setAvatarColorLoadedForUser(userId);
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
    }, [userId, refreshDependencies]);

    // Update the current user's display name.
    const updateProfile = useCallback(
        async (name: string): Promise<UserProfile> => {
            if (!userId) {
                throw new Error('You must be logged in to update your profile.');
            }
            const updatedProfile = await updateUserProfile(userId, name);
            setProfile(updatedProfile);
            return updatedProfile;
        },
        [userId]
    );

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

    const taskState = useMemo(
        () => ({ tasks, dispatch, taskTagsRefreshVersion, notifyTaskTagsChanged }),
        [tasks, taskTagsRefreshVersion, notifyTaskTagsChanged]
    );

    const projectState = useMemo(
        () => ({
            projects,
            archivedProjects,
            sections,
            updateProjectArchiveState
        }),
        [projects, archivedProjects, sections, updateProjectArchiveState]
    );

    const dependencyState = useMemo(
        () => ({
            dependencies,
            isLoadingDependencies,
            dependencyError,
            refreshDependencies,
            addDependencyToState,
            removeDependencyFromState
        }),
        [
            dependencies,
            isLoadingDependencies,
            dependencyError,
            refreshDependencies,
            addDependencyToState,
            removeDependencyFromState
        ]
    );

    const peopleState = useMemo(
        () => ({ users, avatarColors }),
        [users, avatarColors]
    );

    const profileState = useMemo(
        () => ({
            profile,
            avatarColor,
            setAvatarColor,
            avatarColorSaveStatus,
            updateProfile
        }),
        [profile, avatarColor, setAvatarColor, avatarColorSaveStatus, updateProfile]
    );

    const appStatus = useMemo(
        () => ({ isLoading, error, refreshData }),
        [isLoading, error, refreshData]
    );

    return (
        <TaskStateContext.Provider value={taskState}>
            <ProjectStateContext.Provider value={projectState}>
                <DependencyStateContext.Provider value={dependencyState}>
                    <PeopleStateContext.Provider value={peopleState}>
                        <ProfileStateContext.Provider value={profileState}>
                            <AppStatusContext.Provider value={appStatus}>
                                {children}
                            </AppStatusContext.Provider>
                        </ProfileStateContext.Provider>
                    </PeopleStateContext.Provider>
                </DependencyStateContext.Provider>
            </ProjectStateContext.Provider>
        </TaskStateContext.Provider>
    )
}

export function useTaskState(): TaskStateContextType {
    const context = useContext(TaskStateContext);
    if (!context) {
        throw new Error('useTaskState must be used within a StateProvider');
    }
    return context;
}

export function useProjectState(): ProjectStateContextType {
    const context = useContext(ProjectStateContext);
    if (!context) {
        throw new Error('useProjectState must be used within a StateProvider');
    }
    return context;
}

export function useDependencyState(): DependencyStateContextType {
    const context = useContext(DependencyStateContext);
    if (!context) {
        throw new Error('useDependencyState must be used within a StateProvider');
    }
    return context;
}

export function usePeopleState(): PeopleStateContextType {
    const context = useContext(PeopleStateContext);
    if (!context) {
        throw new Error('usePeopleState must be used within a StateProvider');
    }
    return context;
}

export function useProfileState(): ProfileStateContextType {
    const context = useContext(ProfileStateContext);
    if (!context) {
        throw new Error('useProfileState must be used within a StateProvider');
    }
    return context;
}

export function useAppStatus(): AppStatusContextType {
    const context = useContext(AppStatusContext);
    if (!context) {
        throw new Error('useAppStatus must be used within a StateProvider');
    }
    return context;
}   