// VS Code color provider that draws read-only swatches for Tailwind and project CSS color variables
"use strict";
const vscode = require("vscode");
const fs = require("node:fs");
const path = require("node:path");
const { parseTheme, resolveCustomColors, parseDefinitions, findReferences } = require("./palette");

const SECTION = "tailwindPaletteSwatches";
const bundled = parseTheme(fs.readFileSync(path.join(__dirname, "theme.css"), "utf8"));
const colors = new Map();

function paletteFor(folder) {
    if (!folder) return bundled;
    const file = path.join(folder.uri.fsPath, "node_modules", "tailwindcss", "theme.css");
    try {
        const found = parseTheme(fs.readFileSync(file, "utf8"));
        if (Object.keys(found).length > 0) return found;
    } catch {}
    return bundled;
}

function sourcePatterns(folder) {
    const raw = vscode.workspace.getConfiguration(SECTION, folder.uri).get("sources");
    return Array.isArray(raw) ? raw.filter((p) => typeof p === "string" && p.trim() !== "") : [];
}

async function readSources(folder) {
    if (!folder) return {};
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
}

// Precedence: official palette < source files < customColors setting
function colorsFor(document) {
    const folder = vscode.workspace.getWorkspaceFolder(document.uri);
    const key = folder ? folder.uri.toString() : "";
    if (!colors.has(key)) {
        const load = async () => {
            const palette = paletteFor(folder);
            const rawCustom = vscode.workspace.getConfiguration(SECTION, folder?.uri).get("customColors");
            const custom = rawCustom && typeof rawCustom === "object" && !Array.isArray(rawCustom) ? rawCustom : {};
            const definitions = { ...(await readSources(folder)), ...custom };
            return { ...palette, ...resolveCustomColors(definitions, palette) };
        };
        colors.set(key, load());
    }
    return colors.get(key);
}

const provider = {
    async provideDocumentColors(document) {
        const text = document.getText();
        return findReferences(text, await colorsFor(document)).map(({ start, end, color }) => {
            const range = new vscode.Range(document.positionAt(start), document.positionAt(end));
            const vscodeColor = new vscode.Color(color.red, color.green, color.blue, color.alpha);
            return new vscode.ColorInformation(range, vscodeColor);
        });
    },
    // Returning the original text keeps VS Code's hover color picker open without letting it rewrite the variable
    provideColorPresentations(_color, { document, range }) {
        return [new vscode.ColorPresentation(document.getText(range))];
    },
};

function activate(context) {
    const selectors = (context.extension.packageJSON.activationEvents ?? [])
        .filter((event) => typeof event === "string" && event.startsWith("onLanguage:"))
        .map((event) => ({ language: event.slice("onLanguage:".length) }));

    // Registering again makes VS Code ask for the colors of open editors again
    let registration;
    const register = () => {
        registration?.dispose();
        registration = vscode.languages.registerColorProvider(selectors, provider);
    };

    let watchers = [];
    const refresh = () => {
        colors.clear();
        register();
    };
    const watch = () => {
        for (const watcher of watchers) watcher.dispose();
        watchers = [];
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
    register();
    watch();
}

module.exports = { activate };
