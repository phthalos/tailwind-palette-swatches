// Draws color swatches in front of Tailwind's official palette variables (--color-neutral-200 etc.),
// variables defined in the files listed in "tailwindPaletteSwatches.sources", and variables listed in
// "tailwindPaletteSwatches.customColors". Read-only
"use strict";
const vscode = require("vscode");
const fs = require("node:fs");
const path = require("node:path");
const { parseTheme, resolveCustomColors, parseDefinitions, findReferences } = require("./palette");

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

// Per workspace folder: the installed tailwindcss palette and the definitions read from the source files
const palettes = new Map();
const sources = new Map();

function paletteFor(folder) {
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

const sourcePatterns = (folder) =>
    vscode.workspace.getConfiguration(SECTION, folder.uri).get("sources", []).filter((p) => typeof p === "string");

// Definitions of all source files, in the order of the setting (earlier files win on the same name)
function sourcesFor(folder) {
    if (!folder) return Promise.resolve({});
    const key = folder.uri.fsPath;
    if (!sources.has(key)) {
        const read = async () => {
            const definitions = {};
            for (const pattern of sourcePatterns(folder)) {
                const files = await vscode.workspace.findFiles(new vscode.RelativePattern(folder, pattern));
                files.sort((a, b) => a.fsPath.localeCompare(b.fsPath));
                for (const file of files) {
                    try {
                        const text = Buffer.from(await vscode.workspace.fs.readFile(file)).toString("utf8");
                        for (const [name, value] of Object.entries(parseDefinitions(text))) {
                            if (!(name in definitions)) definitions[name] = value;
                        }
                    } catch {}
                }
            }
            return definitions;
        };
        sources.set(key, read());
    }
    return sources.get(key);
}

// Official palette < source files < customColors setting
async function colorsFor(document) {
    const folder = vscode.workspace.getWorkspaceFolder(document.uri);
    const palette = paletteFor(folder);
    const custom = vscode.workspace.getConfiguration(SECTION, document.uri).get("customColors", {});
    const definitions = { ...(await sourcesFor(folder)), ...custom };
    return { ...palette, ...resolveCustomColors(definitions, palette) };
}

const provider = {
    async provideDocumentColors(document) {
        const text = document.getText();
        return findReferences(text, await colorsFor(document)).map(({ start, end, color }) => {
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

    // Watch the tailwindcss palette (npm install etc.) and the source files of every workspace folder
    let watchers = [];
    const refresh = () => {
        palettes.clear();
        sources.clear();
        register();
    };
    const watch = () => {
        for (const watcher of watchers) watcher.dispose();
        const patterns = ["**/node_modules/tailwindcss/theme.css"];
        for (const folder of vscode.workspace.workspaceFolders ?? []) {
            for (const pattern of sourcePatterns(folder)) patterns.push(new vscode.RelativePattern(folder, pattern));
        }
        watchers = patterns.map((pattern) => {
            const watcher = vscode.workspace.createFileSystemWatcher(pattern);
            watcher.onDidChange(refresh);
            watcher.onDidCreate(refresh);
            watcher.onDidDelete(refresh);
            return watcher;
        });
    };

    register();
    watch();
    context.subscriptions.push(
        { dispose: () => registration?.dispose() },
        { dispose: () => watchers.forEach((watcher) => watcher.dispose()) },
        vscode.workspace.onDidChangeConfiguration((e) => {
            if (!e.affectsConfiguration(SECTION)) return;
            watch();
            refresh();
        }),
        vscode.workspace.onDidChangeWorkspaceFolders(() => {
            watch();
            refresh();
        }),
    );
}

function deactivate() {}

module.exports = { activate, deactivate };
