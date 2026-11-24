import { format, isValid, parseISO } from 'date-fns';

// Convert a date-only value or UTC timestamp into a local calendar date.
// This preserves calendar-day behaviour for existing filters and calendar features.
export function parseDateOnly(date: string | null): Date | null {
    if (!date) return null;

    // Handle timestamps returned by Supabase.
    if (date.includes('T')) {
        const parsedDate = parseUtcDateTime(date);

        if (!parsedDate) return null;

        // Extract the UTC calendar date rather than the browser's local calendar date.
        // This prevents a UTC timestamp from appearing as the previous or next day.
        return new Date(
            parsedDate.getUTCFullYear(),
            parsedDate.getUTCMonth(),
            parsedDate.getUTCDate(),
        );
    }

    // Date-only values must follow the YYYY-MM-DD format.
    // Do not use the timestamp validation pattern here because DATE columns
    // do not contain a time or timezone.
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;

    const parsedDate = parseISO(date);

    // Reject invalid dates, including dates that do not exist on the calendar.
    if (!isValid(parsedDate) || format(parsedDate, 'yyyy-MM-dd') !== date) {
        return null;
    }

    return parsedDate;
}

// Parse a database timestamp that contains an explicit timezone.
// Requiring Z or an offset prevents ambiguous local-time interpretation.
export function parseUtcDateTime(date: string | null): Date | null {
    // Return null when the timestamp is missing.
    if (!date) return null;

    // Only accept ISO datetime strings with an explicit timezone.
    // Examples: 2026-11-13T00:00:00.000Z or 2026-11-13T00:00:00+00:00.
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(date)) {
        return null;
    }

    // Parse the timestamp while respecting its explicit timezone.
    const parsedDate = parseISO(date);

    // Reject timestamps that date-fns cannot parse.
    if (!isValid(parsedDate)) return null;

    return parsedDate;
}

// Convert a saved UTC timestamp into the YYYY-MM-DD value required by a date input.
// The UTC date is used so the browser's local timezone cannot shift the selected day.
export function toDateInputValue(date: string | null): string {
    if (!date) return '';

    // Support older saved form drafts that still contain date-only values.
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return parseDateOnly(date) ? date : '';
    }

    const parsedDate = parseUtcDateTime(date);

    if (!parsedDate) return '';

    // toISOString() always returns the date portion in UTC.
    return parsedDate.toISOString().slice(0, 10);
}

// Convert a date input value into a UTC timestamp.
// Start dates use midnight, while due dates use 23:59 UTC.
export function dateInputToUtcTimestamp(date: string | null, isDueDate = false): string | null {
    // Keep optional empty dates as null.
    if (!date) return null;

    // Reject invalid date input values before creating a timestamp.
    if (!parseDateOnly(date)) return null;

    // Use fixed UTC times so scheduling does not depend on the user's local timezone.
    const utcTime = isDueDate ? 'T23:59:00.000Z' : 'T00:00:00.000Z';

    return `${date}${utcTime}`;
}

// Return the next UTC midnight after a supplied timestamp.
// This is used when a dependent task must start after a prerequisite's due date.
export function getNextUtcStartTimestamp(date: string | null): string | null {
    const parsedDate = parseUtcDateTime(date);

    if (!parsedDate) return null;

    // Read the timestamp's UTC calendar components.
    // Date.UTC avoids local timezone and daylight-saving calculations.
    const nextDay = new Date(
        Date.UTC(
            parsedDate.getUTCFullYear(),
            parsedDate.getUTCMonth(),
            parsedDate.getUTCDate() + 1,
        ),
    );

    return nextDay.toISOString();
}

// Format a date-only value or UTC timestamp consistently as DD/MM/YYYY.
export function formatDateOnly(date: string | null): string {
    if (!date) return 'Not set';

    // Preserve support for existing date-only values.
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        const parsedDate = parseDateOnly(date);

        if (!parsedDate) return 'Not set';

        return format(parsedDate, 'dd/MM/yyyy');
    }

    // Parse timestamps and format their calendar date in UTC.
    const parsedDate = parseUtcDateTime(date);

    if (!parsedDate) return 'Not set';

    return new Intl.DateTimeFormat('en-GB', {
        timeZone: 'UTC',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    }).format(parsedDate);
}
