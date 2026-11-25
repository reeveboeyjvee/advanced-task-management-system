import { format, isValid, parseISO } from 'date-fns';

// Convert a date-only value or UTC timestamp into a local calendar date.
// This preserves calendar-day behaviour for existing filters and calendar features.
export function parseDateOnly(date: string | null): Date | null {
    if (!date) return null;

    // Handle timestamps returned by Supabase.
    if (date.includes('T')) {
        const parsedDate = parseUtcDateTime(date);

        if (!parsedDate) return null;

        // Extract the Malaysia calendar date rather than the browser's local calendar date.
        // This prevents a timestamp from appearing as the previous or next day.
        const parts = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Asia/Kuala_Lumpur',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        }).formatToParts(parsedDate);

        const year = Number(parts.find((part) => part.type === 'year')?.value);
        const month = Number(parts.find((part) => part.type === 'month')?.value);
        const day = Number(parts.find((part) => part.type === 'day')?.value);

        return new Date(year, month - 1, day);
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
// The Malaysia calendar date is used so the browser's local timezone cannot shift the selected day.
export function toDateInputValue(date: string | null): string {
    if (!date) return '';

    // Support older saved form drafts that still contain date-only values.
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return parseDateOnly(date) ? date : '';
    }

    const parsedDate = parseUtcDateTime(date);

    if (!parsedDate) return '';

    // Extract the Malaysia calendar date instead of using the UTC date portion.
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kuala_Lumpur',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(parsedDate);

    const year = parts.find((part) => part.type === 'year')?.value;
    const month = parts.find((part) => part.type === 'month')?.value;
    const day = parts.find((part) => part.type === 'day')?.value;

    return year && month && day ? `${year}-${month}-${day}` : '';
}

// Convert a date input value into a UTC timestamp.
// Start dates use midnight, while due dates use 23:59 Malaysia time.
export function dateInputToUtcTimestamp(date: string | null, isDueDate = false): string | null {
    // Keep optional empty dates as null.
    if (!date) return null;

    // Reject invalid date input values before creating a timestamp.
    if (!parseDateOnly(date)) return null;

    // Convert Malaysia time to UTC.
    // Malaysia uses UTC+08:00 and does not observe daylight saving time.
    const malaysiaTime = isDueDate ? 'T23:59:00.000+08:00' : 'T00:00:00.000+08:00';

    return new Date(`${date}${malaysiaTime}`).toISOString();
}

// Return the next Malaysia midnight after a supplied timestamp.
// This is used when a dependent task must start after a prerequisite's due date.
export function getNextUtcStartTimestamp(date: string | null): string | null {
    const parsedDate = parseUtcDateTime(date);

    if (!parsedDate) return null;

    // Read the timestamp's Malaysia calendar components.
    // Date.UTC avoids browser-local timezone and daylight-saving calculations.
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kuala_Lumpur',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(parsedDate);

    const year = Number(parts.find((part) => part.type === 'year')?.value);
    const month = Number(parts.find((part) => part.type === 'month')?.value);
    const day = Number(parts.find((part) => part.type === 'day')?.value);

    const nextDay = new Date(Date.UTC(year, month - 1, day + 1));

    // Convert the next Malaysia calendar day at midnight into its UTC timestamp.
    const nextMalaysiaDate = [
        nextDay.getUTCFullYear(),
        String(nextDay.getUTCMonth() + 1).padStart(2, '0'),
        String(nextDay.getUTCDate()).padStart(2, '0'),
    ].join('-');

    return new Date(`${nextMalaysiaDate}T00:00:00.000+08:00`).toISOString();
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

    // Parse timestamps and format their calendar date in Malaysia time.
    const parsedDate = parseUtcDateTime(date);

    if (!parsedDate) return 'Not set';

    return new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kuala_Lumpur',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    }).format(parsedDate);
}
