// Unit tests for palette parsing, color conversion, and variable reference lookup
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { parseTheme, parseColor, resolveCustomColors, parseDefinitions, findReferences } = require("./palette");

const hex = ({ red, green, blue }) =>
    "#" + [red, green, blue].map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("");

test("converts oklch to the same sRGB as Chrome", () => {
    // Values read back from a Chrome canvas filled with each color
    assert.equal(hex(parseColor("oklch(92.2% 0 0)")), "#e5e5e5");
    assert.equal(hex(parseColor("oklch(55.6% 0 0)")), "#737373");
    assert.equal(hex(parseColor("oklch(14.5% 0 0)")), "#0a0a0a");
    // Out-of-gamut colors
    assert.equal(hex(parseColor("oklch(57.7% 0.245 27.325)")), "#e7000b");
    assert.equal(hex(parseColor("oklch(63.7% 0.237 25.331)")), "#fb2c36");
    assert.equal(hex(parseColor("oklch(72.3% 0.219 149.579)")), "#00c950");
    assert.equal(hex(parseColor("oklch(62.3% 0.214 259.815)")), "#2b7fff");
    assert.equal(hex(parseColor("oklch(84.1% 0.238 128.85)")), "#9ae600");
});

test("hex and alpha", () => {
    assert.deepEqual(parseColor("#fff"), { red: 1, green: 1, blue: 1, alpha: 1 });
    assert.equal(parseColor("#ff000080").alpha, 128 / 255);
    assert.equal(parseColor("oklch(50% 0 0 / 50%)").alpha, 0.5);
    assert.equal(parseColor("#ff00f"), null);
    assert.equal(parseColor("var(--x)"), null);
});

test("rgb() and hsl() in comma and space syntax", () => {
    assert.equal(hex(parseColor("rgb(255, 128, 0)")), "#ff8000");
    assert.equal(hex(parseColor("rgb(100% 50% 0% / 0.5)")), "#ff8000");
    assert.equal(parseColor("rgba(0, 0, 0, 0.25)").alpha, 0.25);
    assert.equal(hex(parseColor("hsl(120, 100%, 25%)")), "#008000");
    assert.equal(hex(parseColor("hsl(210deg 50% 40% / 80%)")), "#336699");
    assert.equal(parseColor("hsla(0, 0%, 0%, 0.09)").alpha, 0.09);
    assert.equal(parseColor("rgb(1, 2)"), null);
});

test("reads the bundled palette", () => {
    const palette = parseTheme(fs.readFileSync(path.join(__dirname, "theme.css"), "utf8"));
    assert.ok(Object.keys(palette).length >= 240);
    assert.ok(palette["--color-neutral-200"] && palette["--color-white"] && palette["--color-black"]);
});

test("resolves user colors, including references to the palette and to each other", () => {
    const palette = parseTheme("--color-lime-300: oklch(89.7% 0.196 126.665); --color-white: #fff;");
    const colors = resolveCustomColors(
        {
            "--t-paper": "#f4efe6",
            "t-ink": "rgb(20 20 20)",
            "--t-lime-hi": "var(--color-lime-300)",
            "--t-accent": "--t-lime-hi",
            "--color-white": "#000",
            "--loop-a": "var(--loop-b)",
            "--loop-b": "var(--loop-a)",
            "--unknown": "var(--nowhere)",
            "--broken": "not a color",
            "--number": 3,
        },
        palette,
    );
    assert.equal(hex(colors["--t-paper"]), "#f4efe6");
    assert.equal(hex(colors["--t-ink"]), "#141414");
    assert.deepEqual(colors["--t-lime-hi"], palette["--color-lime-300"]);
    assert.deepEqual(colors["--t-accent"], palette["--color-lime-300"]);
    assert.equal(hex(colors["--color-white"]), "#000000");
    for (const name of ["--loop-a", "--loop-b", "--unknown", "--broken", "--number"]) assert.ok(!(name in colors), name);
});

test("reads variable definitions from CSS and JS/TS source files", () => {
    const css = [
        "/* --border: oklch(0.9 0 0); */",
        "// --brand: #ff0000;",
        ":root {",
        "    background: url(https://example.com/bg.png);",
        "    --border: var(--color-neutral-200);",
        "    --radius: 0.5rem;",
        "    --100: #fafafa;",
        "    --brand: #7c3aed",
        "}",
        ".dark { --border: #333; }",
    ].join("\n");
    assert.deepEqual(parseDefinitions(css), {
        "--border": "var(--color-neutral-200)",
        "--radius": "0.5rem",
        "--100": "#fafafa",
        "--brand": "#7c3aed",
    });
    const ts = [
        'const doc = "https://example.com/*not-a-comment";',
        "export const tokens = {",
        '    // "--t-deep": "#ff0000",',
        '    "--t-deep": "oklch(0.19 0.014 152)", // "--t-ghost": "#000"',
        "    '--t-lime': 'var(--primary)',",
        "    `--t-soft`: `#eee`,",
        '    "--2xl": "var(--100)",',
        '    "--t-size": 3,',
        "} as React.CSSProperties;",
        'const end = "*/";',
    ].join("\n");
    assert.deepEqual(parseDefinitions(ts), {
        "--t-deep": "oklch(0.19 0.014 152)",
        "--t-lime": "var(--primary)",
        "--t-soft": "#eee",
        "--2xl": "var(--100)",
    });
});

test("source definitions resolve through each other and the palette", () => {
    const palette = parseTheme("--color-neutral-200: oklch(92.2% 0 0);");
    const definitions = parseDefinitions(
        ':root { --primary: oklch(93.8% 0.127 124.321); --border: var(--color-neutral-200); --radius: 0.5rem; }\n"--t-lime": "var(--primary)"',
    );
    const colors = resolveCustomColors(definitions, palette);
    assert.equal(hex(colors["--t-lime"]), hex(colors["--primary"]));
    assert.deepEqual(colors["--border"], palette["--color-neutral-200"]);
    assert.ok(!("--radius" in colors));
});

test("finds whole variable names that have a color", () => {
    const colors = {
        ...parseTheme("--color-neutral-200: oklch(92.2% 0 0); --color-white: #fff;"),
        ...resolveCustomColors({ "--t-paper": "#f4efe6", "--100": "#fafafa", "--2xl": "var(--100)" }, {}),
    };
    const text = [
        "---",
        "--border: var(--color-neutral-200);",
        "--a: --theme(--color-white);",
        'className="bg-(--color-neutral-200)/50 border-(--t-paper)/40 text-(--2xl)"',
        "--color-primary: var(--primary);",
        "--x: var(--my-color-neutral-200);",
        "--y: var(--color-neutral-2000);",
        "--z: var(--color-neutral-200-soft) var(--t-paper-dark) var(--100-soft);",
    ].join("\n");
    const names = findReferences(text, colors).map((r) => text.slice(r.start, r.end));
    assert.deepEqual(names, ["--color-neutral-200", "--color-white", "--color-neutral-200", "--t-paper", "--2xl"]);
});
