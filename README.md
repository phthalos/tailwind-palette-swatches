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
- Colors defined by the project itself (`--color-primary` etc.) are not drawn.
- Works in CSS, SCSS, Less, HTML, JavaScript/TypeScript (including JSX/TSX), Vue, Svelte, Astro and MDX.

## Install

```bash
npm run package                      # tailwind-palette-swatches-0.1.0.vsix
code --install-extension tailwind-palette-swatches-0.1.0.vsix
```

## Maintenance

```bash
npm test                             # color conversion and lookup tests
npm run palette -- <project folder>  # replace the bundled theme.css with that project's tailwindcss version
```
