// Draws color swatches in front of Tailwind's official palette variables (--color-neutral-200 etc.). Read-only
"use strict";
const vscode = require("vscode");
const fs = require("node:fs");
const path = require("node:path");
const { parseTheme, findReferences } = require("./palette");

const LANGUAGES = [
    "css",
    "scss",
    "less",
    "postcss",
    "tailwindcss",
    "html",
    "javascript",
    "javascriptreact",
    "typescript",
    "typescriptreact",
    "vue",
    "svelte",
    "astro",
    "mdx",
];

// Palette shipped with the extension, used when the workspace has no tailwindcss
const bundled = parseTheme(fs.readFileSync(path.join(__dirname, "theme.css"), "utf8"));

// Palette of the tailwindcss installed in each workspace folder (follows its version)
const palettes = new Map();

function paletteFor(document) {
    const folder = vscode.workspace.getWorkspaceFolder(document.uri);
    if (!folder) return bundled;
    const key = folder.uri.fsPath;
    if (!palettes.has(key)) {
        const file = path.join(key, "node_modules", "tailwindcss", "theme.css");
        let palette = bundled;
        try {
            const found = parseTheme(fs.readFileSync(file, "utf8"));
            if (Object.keys(found).length > 0) palette = found;
        } catch {}
        palettes.set(key, palette);
    }
    return palettes.get(key);
}

function activate(context) {
    const provider = {
        provideDocumentColors(document) {
            const text = document.getText();
            return findReferences(text, paletteFor(document)).map(({ start, end, color }) => {
                const range = new vscode.Range(document.positionAt(start), document.positionAt(end));
                return new vscode.ColorInformation(
                    range,
                    new vscode.Color(color.red, color.green, color.blue, color.alpha),
                );
            });
        },
        // Picking another color in the color picker keeps the variable name as is
        provideColorPresentations(_color, { document, range }) {
            return [new vscode.ColorPresentation(document.getText(range))];
        },
    };
    const selector = LANGUAGES.map((language) => ({ language }));
    context.subscriptions.push(vscode.languages.registerColorProvider(selector, provider));

    // Reload when the tailwindcss version changes (npm install etc.)
    const watcher = vscode.workspace.createFileSystemWatcher("**/node_modules/tailwindcss/theme.css");
    const reset = () => palettes.clear();
    watcher.onDidChange(reset);
    watcher.onDidCreate(reset);
    watcher.onDidDelete(reset);
    context.subscriptions.push(watcher);
}

function deactivate() {}

module.exports = { activate, deactivate };
