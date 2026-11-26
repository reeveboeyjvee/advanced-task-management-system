import { describe, expect, it } from 'vitest';
import {
    dateInputToUtcTimestamp,
    formatDateOnly,
    parseDateOnly,
    parseUtcDateTime,
    toDateInputValue,
} from './dateUtils';

describe('Date boundary handling', () => {
    describe('dateInputToUtcTimestamp', () => {
        it('converts a start date to midnight Malaysia time', () => {
            expect(dateInputToUtcTimestamp('2026-11-26')).toBe(
                '2026-11-25T16:00:00.000Z',
            );
        });

        it('converts a due date to 11:59 PM Malaysia time', () => {
            expect(dateInputToUtcTimestamp('2026-11-26', true)).toBe(
                '2026-11-26T15:59:00.000Z',
            );
        });

        it('returns null when the date is empty', () => {
            expect(dateInputToUtcTimestamp(null)).toBeNull();
        });

        it('returns null when the date is invalid', () => {
            expect(dateInputToUtcTimestamp('2026-02-30')).toBeNull();
        });
    });

    describe('parseUtcDateTime', () => {
        it('parses a UTC timestamp with an explicit timezone', () => {
            expect(parseUtcDateTime('2026-11-25T16:00:00.000Z')).toEqual(
                new Date('2026-11-25T16:00:00.000Z'),
            );
        });

        it('rejects timestamps without an explicit timezone', () => {
            expect(parseUtcDateTime('2026-11-26T00:00:00')).toBeNull();
        });
    });

    describe('parseDateOnly', () => {
        it('preserves the Malaysia calendar date when parsing a UTC timestamp', () => {
            const result = parseDateOnly('2026-11-25T16:00:00.000Z');

            expect(result).toEqual(new Date(2026, 10, 26));
        });

        it('rejects invalid calendar dates', () => {
            expect(parseDateOnly('2026-02-30')).toBeNull();
        });
    });

    describe('toDateInputValue', () => {
        it('returns the Malaysia calendar date from a UTC timestamp', () => {
            expect(toDateInputValue('2026-11-25T16:00:00.000Z')).toBe(
                '2026-11-26',
            );
        });
    });

    describe('formatDateOnly', () => {
        it('formats a UTC timestamp using the Malaysia calendar date', () => {
            expect(formatDateOnly('2026-11-25T16:00:00.000Z')).toBe('26/11/2026');
        });
    });
});
