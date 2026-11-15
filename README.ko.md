# Tailwind Palette Swatches

[English](README.md) | 한국어

Tailwind v4 공식 팔레트 변수(`--color-neutral-200`, `--color-red-600`, `--color-white` 등) 앞에 색 사각형을 그리는 VS Code 확장입니다.

```css
:root {
    --border: var(--color-neutral-200);
    --ring: --theme(--color-neutral-400);
}
```

```tsx
<div className="bg-(--color-lime-300)" />
```

- 색은 작업 폴더의 `node_modules/tailwindcss/theme.css`에서 읽으므로 프로젝트의 Tailwind 버전을 따릅니다. 없으면 확장에 넣어 둔 `theme.css`(tailwindcss 4.1.12)를 씁니다.
- sRGB 밖의 색은 Chrome이 sRGB로 그리는 것처럼 채널마다 잘라 그립니다.
- 보기 전용입니다. 색 고르기 창에서 다른 색을 골라도 글은 바뀌지 않습니다.
- 프로젝트가 직접 정의한 색(`--color-primary` 등)은 아래 설정에 넣어야 그립니다.
- CSS, SCSS, Less, HTML, JavaScript/TypeScript(JSX/TSX 포함), Vue, Svelte, Astro, MDX에서 동작합니다.

## 직접 정한 색

사용자 설정이나 프로젝트의 `.vscode/settings.json`에서 `tailwindPaletteSwatches.customColors`에 변수를 적습니다.

```jsonc
"tailwindPaletteSwatches.customColors": {
    "--brand": "#7c3aed",
    "--paper": "oklch(97% 0.01 90)",
    "--ink": "rgb(20 20 20)",
    "--accent": "var(--color-lime-300)",   // 팔레트 색
    "--link": "--brand"                     // 여기 적은 다른 변수
}
```

- 값은 hex, `oklch()`, `rgb()`, `hsl()`이나 팔레트 색, 여기 적은 다른 변수를 쓸 수 있습니다.
- 이름 앞의 `--`는 빼고 적어도 됩니다.
- 공식 팔레트와 이름이 같으면 여기 적은 값을 씁니다.
- 바꾸면 창을 다시 불러오지 않아도 바로 반영됩니다.

## 설치

```bash
npm run package                      # tailwind-palette-swatches-0.2.0.vsix
code --install-extension tailwind-palette-swatches-0.2.0.vsix
```

## 관리

```bash
npm test                             # 색 변환·찾기 테스트
npm run palette -- <프로젝트 폴더>     # 넣어 둔 theme.css 를 그 프로젝트의 tailwindcss 버전으로 바꾸기
```
