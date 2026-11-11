import { format, isValid, parseISO } from 'date-fns';

// Convert a database date-only string into a valid local calendar date.
export function parseDateOnly(date: string | null): Date | null {
    if (!date) return null;

    const parsedDate = parseISO(date);

    if (!isValid(parsedDate)) return null;

    return parsedDate;
}

// Format a date-only value consistently across the application.
export function formatDateOnly(date: string | null): string {
    const parsedDate = parseDateOnly(date);

    if (!parsedDate) return 'Not set';

    return format(parsedDate, 'dd/MM/yyyy');
}
