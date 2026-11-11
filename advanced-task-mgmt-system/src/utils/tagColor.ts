const DARK_TEXT = '#1f2937';
const LIGHT_TEXT = '#ffffff';

export function getContrastingTextColor(backgroundColor: string): string {
    const hex = backgroundColor.replace(/^#/, '');
    const normalizedHex =
        hex.length === 3
            ? hex
                  .split('')
                  .map((digit) => `${digit}${digit}`)
                  .join('')
            : hex;

    if (!/^[\da-f]{6}$/i.test(normalizedHex)) {
        return DARK_TEXT;
    }

    const channels = [0, 2, 4].map((index) => {
        const channel = Number.parseInt(normalizedHex.slice(index, index + 2), 16) / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    const luminance = 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];

    return luminance > 0.179 ? DARK_TEXT : LIGHT_TEXT;
}
