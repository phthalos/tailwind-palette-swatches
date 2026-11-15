// Draws color swatches in front of Tailwind's official palette variables (--color-neutral-200 etc.)
// and of the variables listed in the "tailwindPaletteSwatches.customColors" setting. Read-only
"use strict";
const vscode = require("vscode");
const fs = require("node:fs");
const path = require("node:path");
const { parseTheme, resolveCustomColors, findReferences } = require("./palette");

const SECTION = "tailwindPaletteSwatches";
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

// Official palette plus the user's colors (user colors win on the same name)
function colorsFor(document) {
    const palette = paletteFor(document);
    const custom = vscode.workspace.getConfiguration(SECTION, document.uri).get("customColors", {});
    return { ...palette, ...resolveCustomColors(custom, palette) };
}

const provider = {
    provideDocumentColors(document) {
        const text = document.getText();
        return findReferences(text, colorsFor(document)).map(({ start, end, color }) => {
            const range = new vscode.Range(document.positionAt(start), document.positionAt(end));
            return new vscode.ColorInformation(range, new vscode.Color(color.red, color.green, color.blue, color.alpha));
        });
    },
    // Picking another color in the color picker keeps the variable name as is
    provideColorPresentations(_color, { document, range }) {
        return [new vscode.ColorPresentation(document.getText(range))];
    },
};

function activate(context) {
    // Registering again makes VS Code ask for the colors of open editors again
    let registration;
    const register = () => {
        registration?.dispose();
        registration = vscode.languages.registerColorProvider(
            LANGUAGES.map((language) => ({ language })),
            provider,
        );
    };
    register();
    context.subscriptions.push({ dispose: () => registration?.dispose() });

    context.subscriptions.push(
        vscode.workspace.onDidChangeConfiguration((e) => {
            if (e.affectsConfiguration(SECTION)) register();
        }),
    );

    // Reload when the tailwindcss version changes (npm install etc.)
    const watcher = vscode.workspace.createFileSystemWatcher("**/node_modules/tailwindcss/theme.css");
    const reset = () => {
        palettes.clear();
        register();
    };
    watcher.onDidChange(reset);
    watcher.onDidCreate(reset);
    watcher.onDidDelete(reset);
    context.subscriptions.push(watcher);
}

function deactivate() {}

module.exports = { activate, deactivate };
