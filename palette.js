// Palette parsing and color conversion. Kept apart from extension.js so it runs without VS Code
"use strict";

// Lines such as "--color-red-500: oklch(63.7% 0.237 25.331);" in theme.css
const DECLARATION = /--color-([a-z]+(?:-\d+)?)\s*:\s*([^;]+);/g;

// theme.css contents → { "--color-red-500": { red, green, blue, alpha } } (0–1)
function parseTheme(css) {
    const palette = {};
    for (const [, name, value] of css.matchAll(DECLARATION)) {
        const color = parseColor(value.trim());
        if (color) palette[`--color-${name}`] = color;
    }
    return palette;
}

const NUMBER = String.raw`[+-]?(?:\d+\.?\d*|\.\d+)`;
const OKLCH = new RegExp(
    String.raw`^oklch\(\s*(${NUMBER})(%?)\s+(${NUMBER})\s+(${NUMBER})(?:deg)?\s*(?:\/\s*(${NUMBER})(%?)\s*)?\)$`,
    "i",
);

function parseColor(value) {
    value = value.trim();
    const hex = /^#([0-9a-f]{3,8})$/i.exec(value);
    if (hex) return [3, 4, 6, 8].includes(hex[1].length) ? parseHex(hex[1]) : null;
    const oklch = OKLCH.exec(value);
    if (oklch) {
        const [, l, lPercent, c, h, a, aPercent] = oklch;
        const color = oklchToSrgb(Number(l) / (lPercent ? 100 : 1), Number(c), Number(h));
        return { ...color, alpha: parseAlpha(a, aPercent) };
    }
    const fn = /^(rgba?|hsla?)\(([^()]*)\)$/i.exec(value);
    if (fn) return parseFunction(fn[1].toLowerCase(), fn[2]);
    return null;
}

function parseHex(digits) {
    const full = digits.length <= 4 ? [...digits].map((d) => d + d).join("") : digits;
    const byte = (i) => (i < full.length ? parseInt(full.slice(i, i + 2), 16) / 255 : 1);
    return { red: byte(0), green: byte(2), blue: byte(4), alpha: byte(6) };
}

function parseAlpha(value, percent) {
    if (value == null) return 1;
    return clamp(Number(value) / (percent ? 100 : 1));
}

// rgb()/hsl() in both comma and space syntax: rgb(255, 0, 0, 0.5), rgb(255 0 0 / 50%), hsl(120deg 50% 40%)
function parseFunction(name, args) {
    const parts = args.trim().split(/\s*[,/]\s*|\s+/);
    if (parts.length !== 3 && parts.length !== 4) return null;
    const numbers = parts.map((part) => new RegExp(`^(${NUMBER})(%|deg)?$`, "i").exec(part));
    if (numbers.some((n) => !n)) return null;
    const [first, second, third, alpha] = numbers;
    const a = alpha ? parseAlpha(alpha[1], alpha[2] === "%") : 1;
    if (name.startsWith("rgb")) {
        const channel = ([, n, unit]) => clamp(Number(n) / (unit === "%" ? 100 : 255));
        return { red: channel(first), green: channel(second), blue: channel(third), alpha: a };
    }
    const s = clamp(Number(second[1]) / 100);
    const l = clamp(Number(third[1]) / 100);
    const h = (((Number(first[1]) % 360) + 360) % 360) / 30;
    const k = (n) => (n + h) % 12;
    const f = (n) => l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
    return { red: f(0), green: f(8), blue: f(4), alpha: a };
}

const clamp = (v) => Math.min(1, Math.max(0, v));

// OKLCH → sRGB. Out-of-gamut colors are clipped per channel, matching what Chrome draws in sRGB
function oklchToSrgb(L, C, h) {
    const rad = (h * Math.PI) / 180;
    const a = C * Math.cos(rad);
    const b = C * Math.sin(rad);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const gamma = (x) => clamp(x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
    return {
        red: gamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
        green: gamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
        blue: gamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
    };
}

// User colors from settings → { "--name": color }. A value may be a color or another variable
// ("var(--color-lime-300)", "--t-paper"); unknown or circular references are left out
function resolveCustomColors(custom, palette) {
    const entries = Object.entries(custom ?? {})
        .filter(([, value]) => typeof value === "string")
        .map(([name, value]) => [name.startsWith("--") ? name : `--${name}`, value.trim()]);
    const raw = Object.fromEntries(entries);
    const resolved = {};
    const resolve = (name, seen) => {
        if (name in resolved) return resolved[name];
        if (!(name in raw)) return palette[name] ?? null;
        if (seen.has(name)) return null;
        seen.add(name);
        const ref = /^(?:var\(\s*(--[\w-]+)\s*\)|(--[\w-]+))$/.exec(raw[name]);
        const color = ref ? resolve(ref[1] ?? ref[2], seen) : parseColor(raw[name]);
        resolved[name] = color;
        return color;
    };
    for (const [name] of entries) resolve(name, new Set());
    return Object.fromEntries(Object.entries(resolved).filter(([, color]) => color));
}

// Variable definitions in a source file → { "--name": "raw value" }. Reads CSS declarations
// ("--name: value;") and string entries of JS/TS objects ("--name": "value"). The first definition wins
const CSS_DEFINITION = /(?<![\w-])(--[A-Za-z_][\w-]*)\s*:\s*([^;{}]+?)\s*(?=[;}])/g;
const JS_DEFINITION = /(["'`])(--[A-Za-z_][\w-]*)\1\s*:\s*(["'`])([^"'`\n]*)\3/g;

function parseDefinitions(text) {
    // Commented-out definitions are ignored (replaced by spaces of the same length)
    text = text.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, " "));
    const found = [];
    for (const m of text.matchAll(CSS_DEFINITION)) found.push([m.index, m[1], m[2]]);
    for (const m of text.matchAll(JS_DEFINITION)) found.push([m.index, m[2], m[4]]);
    const definitions = {};
    for (const [, name, value] of found.sort((a, b) => a[0] - b[0])) {
        if (!(name in definitions)) definitions[name] = value.trim();
    }
    return definitions;
}

// Finds variable names ("--name") in a document that have a color. Whole names only, so
// "--color-neutral-200-soft" is not read as "--color-neutral-200"
const REFERENCE = /(?<![\w-])--[A-Za-z_][\w-]*/g;

function findReferences(text, colors) {
    const found = [];
    for (const match of text.matchAll(REFERENCE)) {
        const color = colors[match[0]];
        if (color) found.push({ start: match.index, end: match.index + match[0].length, color });
    }
    return found;
}

module.exports = { parseTheme, parseColor, oklchToSrgb, resolveCustomColors, parseDefinitions, findReferences };
