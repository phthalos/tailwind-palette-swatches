// Palette parsing and color conversion. Kept apart from extension.js so it runs without VS Code
"use strict";

// Lines such as "--color-red-500: oklch(63.7% 0.237 25.331);" in theme.css
const DECLARATION = /--color-([a-z]+(?:-\d+)?)\s*:\s*([^;]+);/g;

// theme.css contents → { "red-500": { red, green, blue, alpha } } (0–1)
function parseTheme(css) {
    const palette = {};
    for (const [, name, value] of css.matchAll(DECLARATION)) {
        const color = parseColor(value.trim());
        if (color) palette[name] = color;
    }
    return palette;
}

function parseColor(value) {
    const hex = /^#([0-9a-f]{3,8})$/i.exec(value);
    if (hex) return parseHex(hex[1]);
    const oklch = /^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)\s*(?:\/\s*([\d.]+)(%?)\s*)?\)$/i.exec(value);
    if (!oklch) return null;
    const [, l, lPercent, c, h, a, aPercent] = oklch;
    const alpha = a == null ? 1 : Number(a) / (aPercent ? 100 : 1);
    return { ...oklchToSrgb(Number(l) / (lPercent ? 100 : 1), Number(c), Number(h)), alpha };
}

function parseHex(digits) {
    const full = digits.length <= 4 ? [...digits].map((d) => d + d).join("") : digits;
    const byte = (i) => (i < full.length ? parseInt(full.slice(i, i + 2), 16) / 255 : 1);
    return { red: byte(0), green: byte(2), blue: byte(4), alpha: byte(6) };
}

// OKLCH → sRGB. Out-of-gamut colors are clipped per channel, matching what Chrome draws in sRGB
function oklchToSrgb(L, C, h) {
    const rad = (h * Math.PI) / 180;
    const a = C * Math.cos(rad);
    const b = C * Math.sin(rad);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const gamma = (x) => {
        const v = x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
        return Math.min(1, Math.max(0, v));
    };
    return {
        red: gamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
        green: gamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
        blue: gamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
    };
}

// Finds "--color-<name>" in a document. Skips matches that are part of a longer variable name
const REFERENCE = /(?<![\w-])--color-([a-z]+(?:-\d+)?)(?![\w-])/g;

function findReferences(text, palette) {
    const found = [];
    for (const match of text.matchAll(REFERENCE)) {
        const color = palette[match[1]];
        if (color) found.push({ start: match.index, end: match.index + match[0].length, color });
    }
    return found;
}

module.exports = { parseTheme, parseColor, oklchToSrgb, findReferences };
