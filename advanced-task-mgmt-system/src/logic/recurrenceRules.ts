import { addDays, addWeeks, addMonths, format, parseISO } from 'date-fns';
import type { TaskRecurrence } from '../types/task';

// Calculate the next due date for a recurring task.
export function getNextRecurrenceDate(currentDate: string, recurrence: TaskRecurrence): string {
    const date = parseISO(currentDate);

    let nextDate: Date;

    if (recurrence === 'daily') {
        nextDate = addDays(date, 1);
    } else if (recurrence === 'weekly') {
        nextDate = addWeeks(date, 1);
    } else {
        nextDate = addMonths(date, 1);
    }

    return format(nextDate, 'yyyy-MM-dd');
}
