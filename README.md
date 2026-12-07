# Tailwind Palette Swatches

English | [한국어](README.ko.md)

A VS Code extension that draws color swatches in front of Tailwind v4's official palette variables (`--color-neutral-200`, `--color-red-600`, `--color-white`, …).

![Before and after: swatches appear in front of palette and project color variables](images/compare.png)

```css
:root {
    --border: var(--color-neutral-200);
    --ring: --theme(--color-neutral-400);
}
```

```tsx
<div className="bg-(--color-lime-300)" />
```

- Colors are read from `node_modules/tailwindcss/theme.css` in the workspace folder, so they follow the project's Tailwind version. Without it, the bundled `theme.css` (tailwindcss 4.1.12) is used.
- Out-of-gamut colors are clipped per channel, the same way Chrome draws them in sRGB.
- Read-only. Picking another color in the color picker does not change the text.
- Colors defined by the project itself (`--color-primary` etc.) are drawn once you point to their files or list them, as below.
- Works in CSS, SCSS, Less, HTML, JavaScript/TypeScript (including JSX/TSX), Vue, Svelte, Astro and MDX.

## Project palette files

Point `tailwindPaletteSwatches.sources` to the files that define your project's color variables (paths or glob patterns relative to the workspace folder), usually in the project's `.vscode/settings.json`:

```jsonc
"tailwindPaletteSwatches.sources": ["src/styles/globals.css", "src/theme/tokens.ts"]
```

- Reads CSS declarations (`--brand: #7c3aed;`) and string entries of JS/TS objects (`"--brand": "#7c3aed"`). Commented-out CSS declarations are skipped.
- Values may refer to each other or to palette colors (`--link: var(--brand)`, `--line: var(--color-neutral-200)`). Values that are not colors (`0.5rem`, `calc(…)`) are skipped.
- When a name is defined more than once, the first definition wins (earlier files in the list first).
- Editing and saving a source file updates the swatches. Unsaved edits are not read.

## Your own colors

For colors that live in no file, or to try another value for a while, list variables in `tailwindPaletteSwatches.customColors`, in your user settings or in a project's `.vscode/settings.json`:

```jsonc
"tailwindPaletteSwatches.customColors": {
    "--brand": "#7c3aed",
    "--paper": "oklch(97% 0.01 90)",
    "--ink": "rgb(20 20 20)",
    "--accent": "var(--color-lime-300)",   // a palette color
    "--link": "--brand"                     // another listed variable
}
```

- Values can be hex, `oklch()`, `rgb()`, `hsl()`, or a reference to a palette color or another listed variable.
- The name may be written with or without the leading `--`.
- A listed name overrides the official palette and the `sources` files on the same name.
- Changes apply right away, no reload needed.

## Install

Search for **Tailwind Palette Swatches** in the Extensions view, or run:

```bash
code --install-extension phthalos.tailwind-palette-swatches
```

To build from source:

```bash
npm run package                      # tailwind-palette-swatches-<version>.vsix
code --install-extension tailwind-palette-swatches-<version>.vsix
```

## Maintenance

```bash
npm test                             # color conversion and lookup tests
npm run palette -- <project folder>  # replace the bundled theme.css with that project's tailwindcss version
```
