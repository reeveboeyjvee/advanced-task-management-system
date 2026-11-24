import { addDays, addWeeks, format, getDaysInMonth, parseISO } from 'date-fns';
import type { TaskRecurrence } from '../types/task';

// Calculate the next date while preserving the original monthly day.
export function getNextRecurrenceDate(
    currentDate: string,
    recurrence: TaskRecurrence,
    originalDay?: number,
): string {
    const date = parseISO(currentDate.slice(0, 10));

    let nextDate: Date;

    if (recurrence === 'daily') {
        nextDate = addDays(date, 1);
    } else if (recurrence === 'weekly') {
        nextDate = addWeeks(date, 1);
    } else {
        const day = originalDay ?? date.getDate();
        const nextMonth = new Date(date.getFullYear(), date.getMonth() + 1, 1);

        nextDate = new Date(
            nextMonth.getFullYear(),
            nextMonth.getMonth(),
            Math.min(day, getDaysInMonth(nextMonth)),
        );
    }

    return format(nextDate, 'yyyy-MM-dd');
}
