"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { parseTheme, parseColor, findReferences } = require("./palette");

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
    assert.equal(parseColor("oklch(50% 0 0 / 50%)").alpha, 0.5);
    assert.equal(parseColor("var(--x)"), null);
});

test("reads the bundled palette", () => {
    const palette = parseTheme(fs.readFileSync(path.join(__dirname, "theme.css"), "utf8"));
    assert.ok(Object.keys(palette).length >= 240);
    assert.ok(palette["neutral-200"] && palette.white && palette.black);
});

test("finds only official palette variables in a document", () => {
    const palette = parseTheme("--color-neutral-200: oklch(92.2% 0 0); --color-white: #fff;");
    const text = [
        "--border: var(--color-neutral-200);",
        "--a: --theme(--color-white);",
        'className="bg-(--color-neutral-200)/50"',
        "--color-primary: var(--primary);",
        "--x: var(--my-color-neutral-200);",
        "--y: var(--color-neutral-2000);",
        "--z: var(--color-neutral-200-soft);",
    ].join("\n");
    const names = findReferences(text, palette).map((r) => text.slice(r.start, r.end));
    assert.deepEqual(names, ["--color-neutral-200", "--color-white", "--color-neutral-200"]);
});
