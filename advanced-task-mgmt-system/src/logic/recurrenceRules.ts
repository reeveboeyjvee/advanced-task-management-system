import { addDays, addWeeks, format, getDaysInMonth, parseISO } from 'date-fns';
import type { TaskRecurrence } from '../types/task';

// Calculate the next recurrence date while preserving the original monthly day.
export function getNextRecurrenceDate(
    currentDate: string,
    recurrence: TaskRecurrence,
    originalDay?: number,
): string {
    // Extract the date portion so recurrence is calculated using calendar dates,
    // rather than the time or timezone portion of a timestamp.
    const date = parseISO(currentDate.slice(0, 10));

    let nextDate: Date;

    if (recurrence === 'daily') {
        nextDate = addDays(date, 1);
    } else if (recurrence === 'weekly') {
        nextDate = addWeeks(date, 1);
    } else {
        // Preserve the original day when possible, even after a shorter month.
        const day = originalDay ?? date.getDate();
        const nextMonth = new Date(date.getFullYear(), date.getMonth() + 1, 1);

        // Use the last available day when the next month is shorter.
        nextDate = new Date(
            nextMonth.getFullYear(),
            nextMonth.getMonth(),
            Math.min(day, getDaysInMonth(nextMonth)),
        );
    }

    // Return a date-only value in yyyy-MM-dd format.
    return format(nextDate, 'yyyy-MM-dd');
}
