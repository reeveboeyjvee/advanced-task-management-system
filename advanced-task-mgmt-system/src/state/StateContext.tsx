/* eslint-disable react-refresh/only-export-components */
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useReducer,
    useRef,
    useState,
    type ReactNode,
    type Dispatch,
    type SetStateAction,
} from 'react';
import { supabase } from '../api/supabase';
import { useAuth } from '../hooks/useAuth';
import { taskReducer, initialTaskState, type TaskAction } from './taskReducer';
import type { Task, TaskDependency } from '../types/task';
import { getTaskDependencies } from '../api/taskDependencyApi';
import type { Project } from '../types/project';
import { getSections } from '../api/sectionApi';
import type { Section } from '../types/section';
import { getUsers, getUserProfile, updateUserProfile, getUserAvatarUrls } from '../api/userApi';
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
    avatarUrl: string | null;
    avatarUrls: Record<string, string>;
    refreshAvatarUrls: (userIds?: string[]) => Promise<void>;
    updateAvatarUrl: (userId: string, url: string) => void;
    removeAvatarUrl: (userId: string) => void;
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

// Expose only task-related state and functions through the task context.
type TaskStateContextType = Pick<StateContextType, 'tasks' | 'dispatch'> & {
    taskTagsRefreshVersion: number;
    notifyTaskTagsChanged: () => void;
};

// Expose project and section information through the project context.
type ProjectStateContextType = Pick<
    StateContextType,
    'projects' | 'archivedProjects' | 'sections' | 'updateProjectArchiveState'
>;

// Expose task dependency information and management functions.
type DependencyStateContextType = Pick<
    StateContextType,
    | 'dependencies'
    | 'isLoadingDependencies'
    | 'dependencyError'
    | 'refreshDependencies'
    | 'addDependencyToState'
    | 'removeDependencyFromState'
>;

// Expose registered users and their avatar information.
type PeopleStateContextType = Pick<StateContextType, 'users' | 'avatarColors' | 'avatarUrls'>;

// Expose the current user's profile and profile-related functions.
type ProfileStateContextType = Pick<
    StateContextType,
    | 'profile'
    | 'avatarColor'
    | 'setAvatarColor'
    | 'avatarColorSaveStatus'
    | 'updateProfile'
    | 'avatarUrl'
    | 'updateAvatarUrl'
    | 'removeAvatarUrl'
>;

// Expose application loading and error information.
type AppStatusContextType = Pick<StateContextType, 'isLoading' | 'error' | 'refreshData'>;

// Create separate contexts so components can subscribe to only the state they need.
const TaskStateContext = createContext<TaskStateContextType | null>(null);
const ProjectStateContext = createContext<ProjectStateContextType | null>(null);
const DependencyStateContext = createContext<DependencyStateContextType | null>(null);
const PeopleStateContext = createContext<PeopleStateContextType | null>(null);
const ProfileStateContext = createContext<ProfileStateContextType | null>(null);
const AppStatusContext = createContext<AppStatusContextType | null>(null);

// StateProvider loads shared data when an authenticated user is available.
export function StateProvider({ children }: { children: ReactNode }) {
    // Retrieve the authenticated user and authentication loading status.
    const { user, isLoading: authLoading } = useAuth();
    const userId = user?.id;

    // Store registered user profiles so their names and details can be displayed
    // when assigning tasks or viewing other users.
    const [users, setUsers] = useState<UserListItem[]>([]);

    // Keep the latest registered users available to asynchronous callbacks
    // without needing to recreate those callbacks whenever the user list changes.
    const usersRef = useRef<UserListItem[]>([]);

    // Store each registered user's selected avatar colour.
    // The user ID is used as the key to retrieve the correct colour.
    const [avatarColors, setAvatarColors] = useState<Record<string, string>>({});

    // Store signed avatar URLs using the corresponding user ID as the key.
    // These URLs allow the application to display profile pictures from private storage.
    const [avatarUrls, setAvatarUrls] = useState<Record<string, string>>({});

    // Track avatar URL requests so older requests cannot overwrite newer results.
    // useRef() stores the request counter without triggering a component re-render.
    const avatarRequestId = useRef(0);

    // Store the current authenticated user's profile.
    const [profile, setProfile] = useState<UserProfile | null>(null);

    // Share the avatar colour between SettingsPage and UserMenu.
    const [avatarColor, setAvatarColorState] = useState<string>('#808080');

    // Track the avatar colour saving status.
    const [avatarColorSaveStatus, setAvatarColorSaveStatus] = useState<
        'idle' | 'saving' | 'saved' | 'error'
    >('idle');

    // Avatar color loaded for each user.
    const [avatarColorLoadedForUser, setAvatarColorLoadedForUser] = useState<string | null>(null);

    // Update the avatar colour and track its saving status.
    const setAvatarColor = useCallback<Dispatch<SetStateAction<string>>>(
        (value) => {
            // Support both direct colour values and updater functions,
            // matching the behaviour of React's regular state setter.
            const newColor = typeof value === 'function' ? value(avatarColor) : value;

            // Avoid updating the state when the selected colour has not changed.
            if (newColor === avatarColor) return;

            setAvatarColorState(newColor);

            // Only mark the colour as saving after the current user's colour has loaded.
            if (userId && avatarColorLoadedForUser === userId) {
                setAvatarColorSaveStatus('saving');
            }
        },
        [avatarColor, userId, avatarColorLoadedForUser],
    );

    // Retrieve fresh signed avatar URLs for registered users.
    const refreshAvatarUrls = useCallback(
        async (userIds?: string[]) => {
            // Give this request an ID so outdated requests can be ignored.
            // Each new request increases the counter.
            const currentRequest = ++avatarRequestId.current;

            // Clear avatar URLs when nobody is authenticated.
            if (!userId) {
                setAvatarUrls({});
                return;
            }

            // Use the supplied user IDs or retrieve the IDs of all registered users
            // together with the currently authenticated user.
            // Set removes duplicate IDs before requesting the URLs.
            const ids = [
                ...new Set(
                    userIds ?? [
                        ...usersRef.current.map((registeredUser) => registeredUser.id),
                        userId,
                    ],
                ),
            ];

            try {
                // Request new signed URLs from Supabase Storage.
                const urls = await getUserAvatarUrls(ids);

                // Only apply the results if this is still the latest request.
                // This prevents an older request from replacing more recent avatar information.
                if (currentRequest === avatarRequestId.current) {
                    setAvatarUrls(urls);
                }
            } catch (error) {
                // Only log errors from the latest avatar URL request.
                if (currentRequest === avatarRequestId.current) {
                    console.error('Unable to load user avatar URLs:', error);
                }
            }
        },
        [userId],
    );

    // Update the shared avatar URL after a user uploads or replaces a profile picture.
    // This allows components using the shared context to display the new picture immediately.
    const updateAvatarUrl = useCallback((targetUserId: string, url: string) => {
        // Keep the existing avatar URLs and replace the URL for the specified user.
        setAvatarUrls((currentUrls) => ({
            ...currentUrls,
            [targetUserId]: url,
        }));
    }, []);

    // Remove a user's avatar URL from shared state after their profile picture is deleted.
    // Other users' avatar URLs remain unchanged.
    const removeAvatarUrl = useCallback((targetUserId: string) => {
        setAvatarUrls((currentUrls) => {
            // Create a copy so the existing state object is not modified directly.
            const updatedUrls = { ...currentUrls };

            // Remove only the selected user's avatar URL.
            delete updatedUrls[targetUserId];

            return updatedUrls;
        });
    }, []);

    // Save the current user's avatar colour to Supabase Auth metadata.
    useEffect(() => {
        // Do not save until the authenticated user's existing colour has loaded.
        if (!userId || avatarColorLoadedForUser !== userId) return;

        // Make sure the colour follows the expected six-digit hexadecimal format.
        if (!/^#[0-9A-Fa-f]{6}$/.test(avatarColor)) return;

        // Keep the shared avatar colour lookup updated with the latest selection.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setAvatarColors((currentColors) => ({
            ...currentColors,
            [userId]: avatarColor,
        }));

        // Wait 500 milliseconds before saving.
        // This prevents sending a database request for every quick colour selection.
        const timeout = window.setTimeout(async () => {
            try {
                const { error } = await supabase.auth.updateUser({
                    data: {
                        avatar_color: avatarColor,
                    },
                });

                // Handle any error returned by Supabase Auth.
                if (error) throw error;

                setAvatarColorSaveStatus('saved');
            } catch (error) {
                console.error('Unable to save avatar colour:', error);
                setAvatarColorSaveStatus('error');
            }
        }, 500);

        // Cancel the pending save if the colour changes before the timeout finishes.
        return () => window.clearTimeout(timeout);
    }, [avatarColor, userId, avatarColorLoadedForUser]);

    // Manage tasks using the task reducer.
    // useReducer() is useful here because task state changes are handled through
    // different actions defined in the taskReducer.
    const [tasks, dispatch] = useReducer(taskReducer, initialTaskState);

    // Track changes to task tags so components can refresh their tag information.
    const [taskTagsRefreshVersion, setTaskTagsRefreshVersion] = useState(0);

    // Increase the version whenever task tags change.
    const notifyTaskTagsChanged = useCallback(() => {
        setTaskTagsRefreshVersion((version) => version + 1);
    }, []);

    // Manage projects using useState.
    const [projects, setProjects] = useState<Project[]>([]);

    // Store archived projects separately from active projects.
    const [archivedProjects, setArchivedProjects] = useState<Project[]>([]);

    // Manage sections using useState.
    const [sections, setSections] = useState<Section[]>([]);

    // Loading and error states.
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);

    // Dependency states.
    const [dependencies, setDependencies] = useState<TaskDependency[]>([]);
    const [isLoadingDependencies, setIsLoadingDependencies] = useState(false);
    const [dependencyError, setDependencyError] = useState<string | null>(null);

    // Track dependency requests and the user account associated with the loaded data.
    const dependencyRequestId = useRef(0);
    const dependencyOwnerId = useRef<string | null>(null);

    // Retrieve task dependencies from Supabase.
    const refreshDependencies = useCallback(async () => {
        // Generate a unique request number to identify the latest request.
        const currentRequestId = ++dependencyRequestId.current;

        // Clear dependency information when there is no authenticated user.
        if (!userId) {
            setDependencies([]);
            setIsLoadingDependencies(false);
            setDependencyError(null);
            dependencyOwnerId.current = null;
            return;
        }

        // Clear records when switching accounts.
        // This prevents dependencies from the previous account being displayed.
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

            // Only update the error state if this is still the latest request.
            if (currentRequestId === dependencyRequestId.current) {
                setDependencyError('Unable to load task dependencies.');
            }
        } finally {
            // Only the latest request should control the loading state.
            if (currentRequestId === dependencyRequestId.current) {
                setIsLoadingDependencies(false);
            }
        }
    }, [userId]);

    // Add a new task dependency to the shared state.
    const addDependencyToState = useCallback((dependency: TaskDependency) => {
        setDependencies((previous) => {
            // Prevent the same dependency from being added more than once.
            if (previous.some((item) => item.id === dependency.id)) {
                return previous;
            }

            return [...previous, dependency];
        });
    }, []);

    // Remove a task dependency from the shared state using its ID.
    const removeDependencyFromState = useCallback((dependencyId: string) => {
        setDependencies((previous) =>
            previous.filter((dependency) => dependency.id !== dependencyId),
        );
    }, []);

    // Track the latest database request to prevent outdated results being applied.
    const requestId = useRef(0);

    // Retrieve tasks, projects and sections from Supabase.
    const refreshData = useCallback(async () => {
        // Increase the request number so earlier data requests can be identified as outdated.
        const currentRequest = ++requestId.current;

        // Refresh dependencies whenever the main application data is refreshed.
        refreshDependencies();

        // Clear account-specific data when the user logs out.
        if (!userId) {
            setProfile(null);
            setAvatarColors({});
            setAvatarColorLoadedForUser(null);
            setAvatarColorSaveStatus('idle');

            // Clear registered users and avatar URLs when the user logs out.
            // This prevents information from the previous account from remaining in shared state.
            usersRef.current = [];
            setUsers([]);
            setAvatarUrls({});

            // Invalidate pending avatar requests so their results cannot restore old account data.
            avatarRequestId.current++;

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
            // Retrieve tasks that have not been soft-deleted and other application data.
            // Promise.all() runs the requests concurrently instead of waiting for each one
            // to finish before starting the next request.
            const [
                taskData,
                projectResult,
                sectionResult,
                userResult,
                profileResult,
                avatarResult,
            ] = await Promise.all([
                // Retrieve undeleted tasks.
                getTasks(),

                // Fetch all columns (*) from the projects table.
                // order() sorts projects alphabetically by name, A to Z.
                supabase.from('projects').select('*').order('name', { ascending: true }),

                // Retrieve the available sections.
                getSections(),

                // Retrieve registered user profiles.
                getUsers(),

                // Retrieve the authenticated user's profile.
                getUserProfile(userId),

                // Retrieve the saved avatar colours for registered users.
                supabase.rpc('get_user_avatar_colors'),
            ]);

            // Check whether the projects and avatar colour queries returned errors.
            // Throwing an error allows the catch block below to handle the failure.
            if (projectResult.error) throw projectResult.error;
            if (avatarResult.error) throw avatarResult.error;

            // Only apply results from the latest request.
            if (currentRequest === requestId.current) {
                // Send an action to the TaskReducer to update the shared task state.
                // SET_TASKS replaces the existing task list with the retrieved records.
                dispatch({
                    type: 'SET_TASKS',
                    payload: taskData,
                });

                const allProjects = (projectResult.data ?? []) as Project[];

                // Keep active and archived projects in separate state variables.
                setProjects(allProjects.filter((project) => project.archived_at === null));
                setArchivedProjects(allProjects.filter((project) => project.archived_at !== null));

                setSections(sectionResult);

                // Keep the latest registered users in both the ref and React state.
                // The ref is used by asynchronous callbacks, while state updates the interface.
                usersRef.current = userResult;
                setUsers(userResult);

                setProfile(profileResult);

                // Load profile pictures for all registered users and the current user.
                // The returned signed URLs are stored in shared state for use by other components.
                await refreshAvatarUrls([
                    ...userResult.map((registeredUser) => registeredUser.id),
                    userId,
                ]);

                // Ignore this result if another data refresh started while avatar URLs were loading.
                if (currentRequest !== requestId.current) return;

                // Convert the retrieved avatar colours into a user ID lookup.
                // Object.fromEntries() creates an object using each user's ID as its key.
                const sharedAvatarColors = Object.fromEntries(
                    (avatarResult.data ?? []).map(
                        (item: { user_id: string; avatar_color: string }) => [
                            item.user_id,
                            item.avatar_color,
                        ],
                    ),
                );

                setAvatarColors(sharedAvatarColors);

                // Set the current user's avatar colour.
                // Use the default grey colour if the user has not selected one.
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
                // Use the actual error message when available, otherwise display a default message.
                setError(
                    error instanceof Error
                        ? error.message
                        : 'Unable to load tasks, projects and sections.',
                );

                throw error;
            }
        } finally {
            // Only the latest request should control the loading state.
            if (currentRequest === requestId.current) {
                // Stop the loading state regardless of whether the queries succeeded or failed.
                setIsLoading(false);
            }
        }
    }, [userId, refreshDependencies, refreshAvatarUrls]);

    // Update the current user's display name.
    const updateProfile = useCallback(
        async (name: string): Promise<UserProfile> => {
            // Prevent profile updates when no user is authenticated.
            if (!userId) {
                throw new Error('You must be logged in to update your profile.');
            }

            // Update the profile in Supabase and store the returned information in React state.
            const updatedProfile = await updateUserProfile(userId, name);
            setProfile(updatedProfile);

            return updatedProfile;
        },
        [userId],
    );

    // Move a project between the active and archived project lists.
    const updateProjectArchiveState = useCallback((archivedProject: Project) => {
        if (archivedProject.archived_at === null) {
            // Remove the restored project from the archived list.
            setArchivedProjects((currentProjects) =>
                currentProjects.filter((project) => project.id !== archivedProject.id),
            );

            // Restore the project and keep the list sorted alphabetically.
            setProjects((currentProjects) =>
                [
                    ...currentProjects.filter((project) => project.id !== archivedProject.id),
                    archivedProject,
                ].sort((a, b) => a.name.localeCompare(b.name)),
            );
        } else {
            // Remove the archived project from the active list.
            setProjects((currentProjects) =>
                currentProjects.filter((project) => project.id !== archivedProject.id),
            );

            // Add the project to the archived list and keep it sorted alphabetically.
            setArchivedProjects((currentProjects) =>
                [
                    ...currentProjects.filter((project) => project.id !== archivedProject.id),
                    archivedProject,
                ].sort((a, b) => a.name.localeCompare(b.name)),
            );
        }
    }, []);

    // Load data when authentication finishes or the user changes.
    useEffect(() => {
        // Wait until authentication checking is complete before loading user data.
        if (authLoading) return;

        // Load the latest application data and let refreshData handle any loading errors.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        refreshData().catch(() => {
            // The refreshData function already stores the error in shared state.
        });

        return () => {
            // Invalidate the previous request when the effect runs again or the provider unmounts.
            // This prevents an older request from updating the application state.
            // eslint-disable-next-line react-hooks/exhaustive-deps
            requestId.current++;
        };

        // Run this effect again when the user or authentication loading state changes.
    }, [authLoading, refreshData]);

    // Refresh signed avatar URLs before their one-hour expiry.
    // The stored profile pictures remain in Supabase Storage;
    // only the temporary signed URLs need to be renewed.
    useEffect(() => {
        // Do not start the refresh interval when no user is authenticated.
        if (!userId) return;

        // Request fresh URLs every 50 minutes.
        // This renews the URLs before their one-hour expiry.
        const interval = window.setInterval(
            () => {
                refreshAvatarUrls();
            },
            50 * 60 * 1000,
        );

        // Clear the interval when the user changes or the provider unmounts.
        return () => window.clearInterval(interval);
    }, [userId, refreshAvatarUrls]);

    // Memoize the task context value to avoid creating a new object
    // on every render when its dependencies have not changed.
    const taskState = useMemo(
        () => ({ tasks, dispatch, taskTagsRefreshVersion, notifyTaskTagsChanged }),
        [tasks, taskTagsRefreshVersion, notifyTaskTagsChanged],
    );

    // Memoize the project context value.
    const projectState = useMemo(
        () => ({
            projects,
            archivedProjects,
            sections,
            updateProjectArchiveState,
        }),
        [projects, archivedProjects, sections, updateProjectArchiveState],
    );

    // Memoize the dependency context value.
    const dependencyState = useMemo(
        () => ({
            dependencies,
            isLoadingDependencies,
            dependencyError,
            refreshDependencies,
            addDependencyToState,
            removeDependencyFromState,
        }),
        [
            dependencies,
            isLoadingDependencies,
            dependencyError,
            refreshDependencies,
            addDependencyToState,
            removeDependencyFromState,
        ],
    );

    // Memoize the people context value, including registered users and their avatar information.
    const peopleState = useMemo(
        () => ({ users, avatarColors, avatarUrls }),
        [users, avatarColors, avatarUrls],
    );

    // Retrieve the current user's signed avatar URL using their profile ID.
    // Return null when no profile picture URL is available.
    const avatarUrl = profile?.id ? (avatarUrls[profile.id] ?? null) : null;

    // Memoize the profile context value so profile-related components
    // receive updated information when one of its dependencies changes.
    const profileState = useMemo(
        () => ({
            profile,
            avatarColor,
            setAvatarColor,
            avatarColorSaveStatus,
            updateProfile,
            avatarUrl,
            updateAvatarUrl,
            removeAvatarUrl,
        }),
        [
            profile,
            avatarColor,
            setAvatarColor,
            avatarColorSaveStatus,
            updateProfile,
            avatarUrl,
            updateAvatarUrl,
            removeAvatarUrl,
        ],
    );

    // Memoize the application loading and error information.
    const appStatus = useMemo(
        () => ({ isLoading, error, refreshData }),
        [isLoading, error, refreshData],
    );

    // Provide the shared state to child components through separate contexts.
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
    );
}

// Access task information from the TaskStateContext.
export function useTaskState(): TaskStateContextType {
    const context = useContext(TaskStateContext);

    // Prevent the hook from being used outside its required provider.
    if (!context) {
        throw new Error('useTaskState must be used within a StateProvider');
    }

    return context;
}

// Access project and section information from the ProjectStateContext.
export function useProjectState(): ProjectStateContextType {
    const context = useContext(ProjectStateContext);
    if (!context) {
        throw new Error('useProjectState must be used within a StateProvider');
    }
    return context;
}

// Access task dependency information from the DependencyStateContext.
export function useDependencyState(): DependencyStateContextType {
    const context = useContext(DependencyStateContext);
    if (!context) {
        throw new Error('useDependencyState must be used within a StateProvider');
    }
    return context;
}

// Access registered users and avatar information from the PeopleStateContext.
export function usePeopleState(): PeopleStateContextType {
    const context = useContext(PeopleStateContext);
    if (!context) {
        throw new Error('usePeopleState must be used within a StateProvider');
    }
    return context;
}

// Access the current user's profile and profile-related functions.
export function useProfileState(): ProfileStateContextType {
    const context = useContext(ProfileStateContext);
    if (!context) {
        throw new Error('useProfileState must be used within a StateProvider');
    }
    return context;
}

// Access application loading and error information.
export function useAppStatus(): AppStatusContextType {
    const context = useContext(AppStatusContext);
    if (!context) {
        throw new Error('useAppStatus must be used within a StateProvider');
    }
    return context;
}
