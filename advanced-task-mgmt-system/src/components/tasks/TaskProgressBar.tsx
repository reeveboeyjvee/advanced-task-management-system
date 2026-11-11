import type { ChecklistProgress } from '../../logic/checklistRules';

// Define the progress information that the component receives from its parent.
interface TaskProgressBarProps {
    progress: ChecklistProgress | null;
}

// Display the completion progress of a task's checklist items.
export default function TaskProgressBar({ progress }: TaskProgressBarProps) {
    // Do not display the progress bar when the task has no checklist items.
    if (!progress) return null;

    return (
        <div className="task-progress">
            {/*
                Display the number of completed checklist items and
                the total number of checklist items.

                The percentage helps users understand the overall progress
                without having to open the task.
            */}
            <div className="task-progress-info">
                <span>
                    {progress.completedItems}/{progress.totalItems}
                </span>
                <span>{progress.percentage}%</span>
            </div>

            {/*
                The outer div represents the full progress bar.
                The inner div represents the completed portion.

                The width is controlled by the calculated percentage.
            */}
            <div
                className="task-progress-track"
                role="progressbar"
                aria-label="Checklist completion"
                aria-valuenow={progress.percentage}
                aria-valuemin={0}
                aria-valuemax={100}
            >
                <div className="task-progress-fill" style={{ width: `${progress.percentage}%` }} />
            </div>
        </div>
    );
}
