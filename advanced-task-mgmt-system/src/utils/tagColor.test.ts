import { describe, expect, it } from 'vitest';
import { getContrastingTextColor } from './tagColor';

describe('getContrastingTextColor', () => {
    it('uses light text on dark backgrounds', () => {
        expect(getContrastingTextColor('#000000')).toBe('#ffffff');
        expect(getContrastingTextColor('#3730a3')).toBe('#ffffff');
    });

    it('uses dark text on light backgrounds', () => {
        expect(getContrastingTextColor('#ffffff')).toBe('#1f2937');
        expect(getContrastingTextColor('#e5e7eb')).toBe('#1f2937');
    });

    it('supports shorthand hex colors', () => {
        expect(getContrastingTextColor('#000')).toBe('#ffffff');
        expect(getContrastingTextColor('#fff')).toBe('#1f2937');
    });

    it('uses dark text for unrecognized colors', () => {
        expect(getContrastingTextColor('not-a-color')).toBe('#1f2937');
    });
});
