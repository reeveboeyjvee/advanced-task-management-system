// Define the dark and light text colours available for contrast selection.
const DARK_TEXT = '#17181d';
const LIGHT_TEXT = '#ffffff';

// Convert an sRGB colour channel into its linear RGB value.
// This conversion is needed because relative luminance uses linear RGB values.
function toLinearRgb(channel: number): number {
    // Convert the channel value from the 0–255 range into the 0–1 range.
    const normalized = channel / 255;

    // Apply the WCAG sRGB conversion formula to obtain the linear RGB value.
    return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
}

// Calculate the WCAG relative luminance of a hexadecimal colour.
function getRelativeLuminance(hex: string): number {
    // Extract the red, green and blue channels from the hexadecimal colour.
    const red = parseInt(hex.slice(1, 3), 16);
    const green = parseInt(hex.slice(3, 5), 16);
    const blue = parseInt(hex.slice(5, 7), 16);

    // Convert each colour channel into its linear RGB value.
    const r = toLinearRgb(red);
    const g = toLinearRgb(green);
    const b = toLinearRgb(blue);

    // Calculate relative luminance using the WCAG weighting for each colour channel.
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Calculate the WCAG contrast ratio between two hexadecimal colours.
function getContrastRatio(color1: string, color2: string): number {
    // Calculate the relative luminance of both colours.
    const luminance1 = getRelativeLuminance(color1);
    const luminance2 = getRelativeLuminance(color2);

    // Identify which colour has the higher and lower luminance.
    const lighter = Math.max(luminance1, luminance2);
    const darker = Math.min(luminance1, luminance2);

    // Apply the WCAG contrast ratio formula.
    return (lighter + 0.05) / (darker + 0.05);
}

// Select the text colour that provides the stronger contrast against a background.
export function getContrastingTextColor(backgroundColor: string): string {
    // Add the # prefix if the supplied hexadecimal colour does not include it.
    const hex = backgroundColor.startsWith('#') ? backgroundColor : `#${backgroundColor}`;

    // Expand three-digit hexadecimal colours into their six-digit equivalent.
    // For example, #abc becomes #aabbcc.
    const normalizedHex =
        hex.length === 4
            ? `#${hex
                  .slice(1)
                  .split('')
                  .map((digit) => digit + digit)
                  .join('')}`
            : hex;

    // Check that the colour is a valid three- or six-digit hexadecimal value
    // after normalisation. Return dark text if the supplied value is invalid.
    if (!/^#[\da-f]{6}$/i.test(normalizedHex)) {
        return DARK_TEXT;
    }

    // Calculate how well dark text contrasts against the background.
    const darkContrast = getContrastRatio(normalizedHex, DARK_TEXT);

    // Calculate how well white text contrasts against the background.
    const lightContrast = getContrastRatio(normalizedHex, LIGHT_TEXT);

    // Return whichever text colour has the higher contrast ratio.
    return darkContrast >= lightContrast ? DARK_TEXT : LIGHT_TEXT;
}
