# Tailwind Palette Swatches

[English](README.md) | 한국어

Tailwind v4 공식 팔레트 변수(`--color-neutral-200`, `--color-red-600`, `--color-white` 등) 앞에 색 사각형을 그리는 VS Code 확장입니다.

![확장을 켜기 전과 후: 팔레트·프로젝트 색 변수 앞에 사각형이 생긴다](images/compare.png)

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
- 프로젝트가 직접 정의한 색(`--color-primary` 등)은 아래처럼 파일을 지정하거나 설정에 적으면 그립니다.
- CSS, SCSS, Less, HTML, JavaScript/TypeScript(JSX/TSX 포함), Vue, Svelte, Astro, MDX에서 동작합니다.

## 프로젝트 팔레트 파일

`tailwindPaletteSwatches.sources`에 프로젝트의 색 변수를 정의한 파일을 적습니다. 작업 폴더 기준 경로나 glob 패턴이고, 보통 프로젝트의 `.vscode/settings.json`에 둡니다.

```jsonc
"tailwindPaletteSwatches.sources": ["src/styles/globals.css", "src/theme/tokens.ts"]
```

- CSS 선언(`--brand: #7c3aed;`)과 JS/TS 객체의 문자열 항목(`"--brand": "#7c3aed"`)을 읽습니다. 주석 처리한 CSS 선언은 건너뜁니다.
- 값은 서로나 팔레트 색을 가리킬 수 있습니다(`--link: var(--brand)`, `--line: var(--color-neutral-200)`). 색이 아닌 값(`0.5rem`, `calc(…)`)은 건너뜁니다.
- 같은 이름이 여러 번 정의되면 처음 것을 씁니다(목록의 앞 파일부터).
- 소스 파일을 고치고 저장하면 사각형이 따라 바뀝니다. 저장하지 않은 내용은 읽지 않습니다.

## 직접 정한 색

파일에 없는 색을 보거나 잠깐 다른 값을 대 볼 때는, 사용자 설정이나 프로젝트의 `.vscode/settings.json`에서 `tailwindPaletteSwatches.customColors`에 변수를 적습니다.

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
- 공식 팔레트나 `sources` 파일과 이름이 같으면 여기 적은 값을 씁니다.
- 바꾸면 창을 다시 불러오지 않아도 바로 반영됩니다.

## 설치

확장 보기에서 **Tailwind Palette Swatches**를 검색하거나 다음 명령을 실행합니다.

```bash
code --install-extension phthalos.tailwind-palette-swatches
```

소스에서 직접 빌드하려면:

```bash
npm run package                      # tailwind-palette-swatches-<버전>.vsix
code --install-extension tailwind-palette-swatches-<버전>.vsix
```

## 관리

```bash
npm test                             # 색 변환·찾기 테스트
npm run palette -- <프로젝트 폴더>     # 넣어 둔 theme.css 를 그 프로젝트의 tailwindcss 버전으로 바꾸기
```
