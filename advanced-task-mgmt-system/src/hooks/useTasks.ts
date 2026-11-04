import { createTask, updateTask, deleteTask } from "../api/taskApi";
import type { CreateTaskInput, UpdateTaskInput } from "../api/taskApi";
import { useAppState } from "../state/StateContext";
import { useToast } from "../state/ToastContext";

export function useTasks() {
    // Get the function used to reload shared task and project data after database changes
    const { refreshData } = useAppState();

    // Get the function used to display success and error messages to the user
    const { showToast } = useToast();

    // Create a new task, reload the shared state and inform the user of the result
    async function addTask(task: CreateTaskInput): Promise<boolean> {
        try {
            // Send the new task details to Supabase through the API function
            await createTask(task);

            // Reload shared data so the newly created task appears in the application
            await refreshData();

            // Show a success message and return true to indicate the operation worked
            showToast("Task created successfully.", "success");
            return true;
        } catch (error) {
            // Log the actual error in the browser console to help with debugging
            console.error("Unable to create task:", error);

            // Show an error message and return false if the operation fails
            showToast("Failed to create task.", "error");
            return false;
        }
    }

    // Update an existing task by using its ID and the fields that need to change
    async function editTask(taskId: string, updates: UpdateTaskInput): Promise<boolean> {
        try {
            // Send the task ID and updated information to the API
            await updateTask(taskId, updates);

            // Reload shared data so the latest task information is displayed
            await refreshData();

            // Inform the user that the task was updated successfully
            showToast("Task updated successfully.", "success");
            return true;
        } catch (error) {
            // Log the error to help identify why the update failed
            console.error("Unable to update task:", error);

            // Inform the user that the task could not be updated
            showToast("Failed to update task.", "error");
            return false;
        }
    }

    // Soft-delete a task by setting its deleted_at timestamp instead of permanently removing it
    async function removeTask(taskId: string): Promise<boolean> {
        try {
            // Send the task ID to the API to perform the soft delete
            await deleteTask(taskId);

            // Reload shared data so the deleted task no longer appears in the task list
            await refreshData();

            // Inform the user that the task was deleted successfully
            showToast("Task deleted successfully.", "success");
            return true;
        } catch (error) {
            // Log the error to help investigate why the deletion failed
            console.error("Unable to delete task:", error);

            // Inform the user that the task could not be deleted
            showToast("Failed to delete task.", "error");
            return false;
        }
    }

    // Make these task operations available to components that use this custom hook
    return { addTask, editTask, removeTask }
}