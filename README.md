# Tailwind Palette Swatches

English | [한국어](README.ko.md)

A VS Code extension that draws color swatches in front of Tailwind v4's official palette variables (`--color-neutral-200`, `--color-red-600`, `--color-white`, …).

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
- Colors defined by the project itself (`--color-primary` etc.) are not drawn unless you add them to the settings below.
- Works in CSS, SCSS, Less, HTML, JavaScript/TypeScript (including JSX/TSX), Vue, Svelte, Astro and MDX.

## Your own colors

List extra variables in `tailwindPaletteSwatches.customColors`, in your user settings or in a project's `.vscode/settings.json`:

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
- A listed name overrides the official palette color of the same name.
- Changes apply right away, no reload needed.

## Install

```bash
npm run package                      # tailwind-palette-swatches-0.2.0.vsix
code --install-extension tailwind-palette-swatches-0.2.0.vsix
```

## Maintenance

```bash
npm test                             # color conversion and lookup tests
npm run palette -- <project folder>  # replace the bundled theme.css with that project's tailwindcss version
```
