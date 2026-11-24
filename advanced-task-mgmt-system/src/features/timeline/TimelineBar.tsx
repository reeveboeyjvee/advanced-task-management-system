// Return the CSS class used to highlight tasks with scheduling conflicts.
// The Gantt chart applies this class to its task bar and corresponding task-list row.
export function getTimelineBarClassName(hasScheduleConflict: boolean): string | undefined {
    return hasScheduleConflict ? 'timeline-task-conflict' : undefined;
}
