import { useEffect, useRef } from "react";
import type { Task } from "../../types/task";
import type { CreateTaskInput } from "../../api/taskApi";
import { useTasks } from "../../hooks/useTasks";
import { useAppState } from "../../state/StateContext";
import TaskForm from "./TaskForm";

interface TaskDialogProps {
    task?: Task | null;
    onClose: () => void;
}

export default function TaskDialog({ task, onClose }: TaskDialogProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const { projects } = useAppState();
    const { addTask, editTask } = useTasks();

    // Open the dialog when this component appears and close it when it is removed.
    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        dialog.showModal();

        return () => {
            if (dialog.open) dialog.close();
        };
    }, []);

    // Decide whether to create a new task or update the selected task.
    async function handleSubmit(taskData: CreateTaskInput) {
        const success = task ? await editTask(task.id, taskData) : await addTask(taskData);

        // Close the dialog only after the database operation succeeds.
        if (success) onClose();
    }

    return (
        <dialog ref={dialogRef} className="task-dialog" aria-labelledby="task-dialog-title"
            onCancel={(event) => {
                event.preventDefault();
                onClose();
            }}>
            <TaskForm task={task} projects={projects} onSubmit={handleSubmit} onCancel={onClose}/>
        </dialog>
    );
}