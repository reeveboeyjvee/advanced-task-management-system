import type { Task } from '../types/task';

// Actions that can change the shared task state
export type TaskAction =
    // `type` tells the reducer what action to perform
    // `payload` carries the task data needed to perform that action
    | { type: 'SET_TASKS'; payload: Task[] } /* An array of tasks */
    | { type: 'ADD_TASK'; payload: Task } /* A task to add */
    | { type: 'PREPEND_TASK'; payload: Task }
    | { type: 'RESTORE_TASK'; payload: Task }
    | { type: 'UPDATE_TASK'; payload: Task } /* Update the task */
    | { type: 'DELETE_TASK'; payload: string }; /* The ID of the task to delete */

// Intial task state.
export const initialTaskState: Task[] = [];

// Reducer handles task state changes in one place
export function taskReducer(state: Task[], action: TaskAction): Task[] {
    switch (action.type) {
        case 'SET_TASKS':
            return action.payload; // Replace tasks with data loaded from Supabase.
        case 'ADD_TASK':
            return [...state, action.payload]; // Add a task to shared state.
        case 'PREPEND_TASK':
            // Put a duplicated task at the beginning of the list.
            // The spread keeps all the tasks that were already in the list.
            return [action.payload, ...state];
        case 'RESTORE_TASK': {
            // Do not add the task again if it is already in the list.
            if (state.some((task) => task.id === action.payload.id)) return state;

            // Tasks are shown newest first. Find the first task that was created
            // before the restored task so it can be placed in its original order.
            const restoreIndex = state.findIndex(
                (task) => task.created_at < action.payload.created_at,
            );

            // If no older task is found, add this task to the end of the list.
            if (restoreIndex === -1) return [...state, action.payload];

            // Split the list at the right position and insert the restored task there.
            return [...state.slice(0, restoreIndex), action.payload, ...state.slice(restoreIndex)];
        }
        case 'UPDATE_TASK':
            // Update an existing task.
            return state.map((task) => (task.id === action.payload.id ? action.payload : task));
        case 'DELETE_TASK':
            // Remove a task from shared state.
            return state.filter((task) => task.id !== action.payload);
        default:
            return state;
    }
}
