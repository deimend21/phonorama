# Phonorama

A polished, client-side **3D iPhone mockup studio**. Drop in a screenshot, orbit a realistic phone in a cinematic studio, then export a high-res PNG or a short MP4/WebM orbit — all in the browser.

Built with Vite, React, TypeScript, Three.js, React Three Fiber, and Drei.

## Features

- Realistic procedural iPhone (Dynamic Island, thin bezels, titanium frame, frosted glass back, triple-camera bump)
- Drag to rotate, Space+drag to pan, scroll to zoom, inertia, **重置视角**
- **导入截图** via click, drag-and-drop, or paste (PNG / JPG / WebP)
- **导出图片** at ≥1920px long edge — transparent or solid background
- **导出视频** — ~5s cinematic Y-axis orbit at 1080p30 (MP4 when supported, else WebM)
- Optional finish (白银 / 黑色 / 原色) and background (浅灰 / 白 / 黑)

## Quick start

```bash
npm install
npm run dev
```

Open the URL Vite prints (default [http://127.0.0.1:43127](http://127.0.0.1:43127)).

## Scripts

| Command           | Description              |
| ----------------- | ------------------------ |
| `npm run dev`     | Start the dev server     |
| `npm run build`   | Typecheck + production build |
| `npm run preview` | Preview the production build |

## Usage

1. The phone loads with a sample dashboard screenshot.
2. Drag on the viewport to orbit; scroll to zoom.
3. Use **导入截图** (or drop / paste an image) to map your UI onto the screen.
4. **导出图片** downloads a sharp PNG of the current view.
5. **导出视频** records a short orbit and downloads the clip when encoding finishes.

Everything runs locally in your browser — no backend, no accounts, no watermarks.

## Notes

- Video export uses `canvas.captureStream` + `MediaRecorder`. Prefer Chromium for reliable encoding; Safari may vary by version.
- Preserve drawing buffer is enabled so still exports stay sharp.
