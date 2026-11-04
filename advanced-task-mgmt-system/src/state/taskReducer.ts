import type { Task } from "../types/task"

// Actions that can change the shared task state
export type TaskAction = 
    // `type` tells the reducer what action to perform
    // `payload` carries the task data needed to perform that action
    {type:"SET_TASKS"; payload:Task[]} /* An array of tasks */ | 
    {type:"ADD_TASK"; payload:Task} /* A task to add */ |
    {type:"UPDATE_TASK"; payload:Task} /* Update the task */ | 
    {type:"DELETE_TASK"; payload:string} /* The ID of the task to delete */

// Intial task state.
export const initialTaskState: Task[] = [];

// Reducer handles task state changes in one place
export function taskReducer(state: Task[], action: TaskAction): Task[] {
    switch (action.type) {
        case "SET_TASKS":
            return action.payload; // Replace tasks with data loaded from Supabase
        case "ADD_TASK": 
            return [...state, action.payload]; // Add a task to shared state
        case "UPDATE_TASK":
            // Update an existing task
            return state.map((task) => task.id === action.payload.id ? action.payload : task);
        case "DELETE_TASK":
            // Remove a task from shared state
            return state.filter((task) => task.id !== action.payload);
        default:
            return state;
    }
}