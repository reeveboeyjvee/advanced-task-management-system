const DARK_TEXT = '#17181d';
const LIGHT_TEXT = '#ffffff';

// Convert an sRGB channel to its linear RGB value.
function toLinearRgb(channel: number): number {
    const normalized = channel / 255;

    return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
}

// Calculate WCAG relative luminance.
function getRelativeLuminance(hex: string): number {
    const red = parseInt(hex.slice(1, 3), 16);
    const green = parseInt(hex.slice(3, 5), 16);
    const blue = parseInt(hex.slice(5, 7), 16);

    const r = toLinearRgb(red);
    const g = toLinearRgb(green);
    const b = toLinearRgb(blue);

    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Calculate the WCAG contrast ratio between two colors.
function getContrastRatio(color1: string, color2: string): number {
    const luminance1 = getRelativeLuminance(color1);
    const luminance2 = getRelativeLuminance(color2);

    const lighter = Math.max(luminance1, luminance2);
    const darker = Math.min(luminance1, luminance2);

    return (lighter + 0.05) / (darker + 0.05);
}

// Choose the text color with the stronger contrast against the background.
export function getContrastingTextColor(backgroundColor: string): string {
    const hex = backgroundColor.startsWith('#') ? backgroundColor : `#${backgroundColor}`;

    const normalizedHex =
        hex.length === 4
            ? `#${hex
                  .slice(1)
                  .split('')
                  .map((digit) => digit + digit)
                  .join('')}`
            : hex;

    if (!/^#[\da-f]{6}$/i.test(normalizedHex)) {
        return DARK_TEXT;
    }

    const darkContrast = getContrastRatio(normalizedHex, DARK_TEXT);
    const lightContrast = getContrastRatio(normalizedHex, LIGHT_TEXT);

    return darkContrast >= lightContrast ? DARK_TEXT : LIGHT_TEXT;
}
