# Phonorama

A polished, client-side **3D iPhone mockup studio**. Drop in a screenshot, orbit a realistic phone in a cinematic studio, then export a high-res PNG or a short MP4/WebM orbit — all in the browser.

Built with Vite, React, TypeScript, Three.js, React Three Fiber, and Drei.

## Features

- High-quality iPhone 15 Pro Max GLB (titanium frame, camera island, realistic materials)
- Drag to rotate, Space+drag to pan, scroll to zoom, inertia, **重置视角**
- **导入截图** via click, drag-and-drop, or paste (PNG / JPG / WebP) — mapped to the **display glass only**, cover-fit edge-to-edge
- **导出图片** at **1920×1080** (16:9 showcase / landing size — not an App Store submission size) — transparent or solid background
- **导出范围** viewfinder overlay with a **拖动** handle to move the crop frame; PNG captures only that region
- **导出视频** — ~5s cinematic Y-axis orbit at 1080p30 (MP4 when supported, else WebM)
- Background presets (浅灰 / 白 / 黑)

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

1. The phone loads with a sample dashboard screenshot on the display.
2. Drag on the viewport to orbit; scroll to zoom.
3. Use **导入截图** (or drop / paste an image) to map your UI onto the screen glass.
4. **导出图片** downloads a sharp PNG of the current view.
5. **导出视频** records a short orbit and downloads the clip when encoding finishes.

Everything runs locally in your browser — no backend, no accounts, no watermarks.

## 3D model credit

The iPhone mesh is vendored at `public/models/iphone.glb` from
[hs094/iPhone-Website-Clone](https://github.com/hs094/iPhone-Website-Clone)
(`public/models/scene.glb`), originally:

- **Title:** Apple iPhone 15 Pro Max Black  
- **Author:** [polyman](https://sketchfab.com/Polyman_3D) on Sketchfab  
- **License:** [CC-BY-4.0](http://creativecommons.org/licenses/by/4.0/)  
- **Source:** https://sketchfab.com/3d-models/apple-iphone-15-pro-max-black-df17520841214c1792fb8a44c6783ee7  

## Notes

- The GLB is Draco-compressed; the app loads the decoder via drei `useGLTF`.
- Video export uses `canvas.captureStream` + `MediaRecorder`. Prefer Chromium for reliable encoding; Safari may vary by version.
- Preserve drawing buffer is enabled so still exports stay sharp.
