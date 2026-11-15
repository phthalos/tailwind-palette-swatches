// Builds the bundled theme.css: node scripts/build-palette.js <project with tailwindcss installed>
// Copies only the --color-* lines from that project's node_modules/tailwindcss/theme.css
"use strict";
const fs = require("node:fs");
const path = require("node:path");

const project = process.argv[2];
if (!project) {
    console.error("Usage: node scripts/build-palette.js <project folder>");
    process.exit(1);
}
const source = path.join(path.resolve(project), "node_modules", "tailwindcss");
const { version } = JSON.parse(fs.readFileSync(path.join(source, "package.json"), "utf8"));
const lines = fs
    .readFileSync(path.join(source, "theme.css"), "utf8")
    .split(/\r?\n/)
    .filter((line) => /^\s*--color-[a-z]+(?:-\d+)?\s*:/.test(line))
    .map((line) => line.trim());

const out = `/* Colors from tailwindcss ${version} theme.css (MIT, Tailwind Labs) */\n${lines.join("\n")}\n`;
fs.writeFileSync(path.join(__dirname, "..", "theme.css"), out);
console.log(`${lines.length} colors (tailwindcss ${version})`);
