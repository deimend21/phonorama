# Phonorama

[![CI](https://github.com/deimend21/phonorama/actions/workflows/ci.yml/badge.svg)](https://github.com/deimend21/phonorama/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A polished, fully client-side **3D iPhone mockup studio**. Drop in a screenshot,
orbit a realistic phone in a cinematic studio, then export App Store–sized PNGs
and short orbit videos — all in the browser, with no backend.

Built with Vite, React, TypeScript, Three.js, React Three Fiber and Drei.

> 中文速览：纯前端的 3D iPhone 样机编辑器。导入截图 → 拖动旋转手机 → 导出 App Store 尺寸 PNG 或环绕视频。全程本地运行，不上传任何图片。`npm install && npm run dev` 即可。

![Phonorama editor](docs/screenshot-editor.png)

## Features

- **Realistic iPhone 15 Pro Max GLB** — titanium frame, camera island, physically based materials
- **Screenshot import** via click, drag-and-drop or paste (PNG / JPG / WebP), mapped to the display glass only with edge-to-edge cover fit
- **Multiple independent views** — each view keeps its own pose, screenshot, text layer and crop, so you can build a whole App Store story in one session
- **App Store export presets** — 1242×2688, 2688×1242, 1284×2778, exported as opaque PNG
- **Draggable export crop** — portrait viewfinder with a drag handle; PNG captures exactly that region
- **Text layer** — commercial-use Google Fonts, per-view typography, size/weight/letter-spacing controls, reusable presets
- **Video export** — gentle ~30° yaw sweep from the current pose at 1080p30 (MP4 where supported, WebM fallback)
- **Gyroscope follow** — relative quaternion tracking (tilt / yaw / roll / flip, no pitch wall)
- **Phone remote** — scan a QR code, drive the desktop studio from your phone over PeerJS
- **Backgrounds** — presets plus custom images, composed into both PNG and video exports
- **Session persistence** — screenshots, text, crop, background and active view survive a reload

## Quick start

Requires **Node 20+** (CI runs 20 / 22 / 24).

```bash
npm install
npm run dev
```

Open the HTTPS URL Vite prints (default <https://127.0.0.1:43127>) and accept the
self-signed certificate warning once.

The dev server uses self-signed HTTPS on purpose: gyroscope and `captureStream`
need a **secure context**. Plain `http://` on a LAN address will not expose motion
sensors to the page.

### Driving it from a phone

1. Run the dev server on the machine with the browser.
2. Open the app at `https://localhost:43127`, then use **连接手机** — the QR code
   points at your Wi‑Fi LAN address (e.g. `https://192.168.x.x:43127/control#…`).
3. Open that URL in Safari on the phone and allow motion access. The phone becomes
   a remote for the desktop studio.

PeerJS uses its public broker, so the pairing step requires internet access; the
editor itself does not.

## Scripts

| Command           | What it does                                  |
| ----------------- | --------------------------------------------- |
| `npm run dev`     | Start the HTTPS dev server on `0.0.0.0:43127` |
| `npm run build`   | Typecheck (`tsc -b`) and build to `dist/`     |
| `npm test`        | Run layout / saved-view regression tests      |
| `npm run lint`    | Run oxlint                                    |
| `npm run preview` | Preview the production build                  |

## Usage

### Content-first workspace

The editor uses a warm, quiet work surface; the selected **artwork background** is
rendered and exported independently of the surrounding UI.

- The top source thumbnail imports or replaces a screenshot. File name and pixel
  size appear after import; drag/drop and paste remain available.
- The centered size selector controls the portrait PNG crop. Move the crop with
  the handle **outside** the artwork; arrow keys move a focused handle, Home or
  double-click recenters it.
- Background swatches and **视角调整** sit below the artwork. Saved angles, per-axis
  reset and crop recentering live in the view dialog.
- Newly saved views include the crop position and output-size preset. Restoring a
  view restores both along with the phone pose; the frame is clamped to the current
  viewport. Legacy views restore the phone pose only.
- **手机控制** groups remote-phone pairing and local gyroscope following.
- **导出** groups PNG and video. Selecting video switches the preview to 16:9; it
  does not reuse the portrait crop. Recording is ~4.5 s at 1920×1080 / 30 fps.
- **帮助** contains instructions and the preview-only transparency setting. PNG
  export stays opaque even when transparent preview is enabled.
- On narrow screens dialogs become bottom sheets; the tools never form a
  horizontally scrolling stack over the artwork.

### Keyboard and pointer

| Input        | Action                       |
| ------------ | ---------------------------- |
| Drag         | Orbit                        |
| Space + drag | Pan                          |
| Scroll       | Zoom                         |
| Arrow keys   | Nudge the focused crop handle |

## Architecture notes

- **One 3D scene, many views.** The app keeps a single phone scene; a "view" is a
  data snapshot (`src/views/slots.ts`). Switching views snapshots the live pose,
  texture and thumbnail, then applies the target slot. Add per-view data to
  `ViewSlot`, never a second 3D instance.
- **Texture ownership.** Slots own their textures. `StudioScene` does not dispose
  on every `setScreenTexture`; only re-importing into the same slot disposes, and
  the shared sample texture is never disposed.
- **Zero-crop backgrounds.** The preview overlays a `.bg-layer` (full image plus a
  blurred fill) above the canvas. Export composites the same way: a 2D backdrop
  canvas for PNG, and a pre-rendered backdrop for video frames.
- **Session persistence.** `src/views/persist.ts` stores the session in IndexedDB
  (`phonorama/studio.session.v1`), keeping screenshots as Blobs rather than base64.
- **Kivoo story config.** `src/kivoo/storyConfig.ts` is a worked example of a
  multi-slide App Store story driven entirely from config. The screenshots it
  references (`public/kivoo/…`) are not shipped with this repository — the tool
  shows a toast if they are missing. Drop your own `01–06.png` per locale there to
  reproduce it.

## Browser support

Chromium is recommended for video export. Safari support varies by version —
`MediaRecorder` codec availability decides whether you get MP4 or WebM.

## Credits

The iPhone mesh is vendored at `public/models/iphone.glb` from
[hs094/iPhone-Website-Clone](https://github.com/hs094/iPhone-Website-Clone)
(`public/models/scene.glb`), originally:

- **Title:** Apple iPhone 15 Pro Max Black
- **Author:** [polyman](https://sketchfab.com/Polyman_3D) on Sketchfab
- **License:** [CC-BY-4.0](http://creativecommons.org/licenses/by/4.0/)
- **Source:** <https://sketchfab.com/3d-models/apple-iphone-15-pro-max-black-df17520841214c1792fb8a44c6783ee7>

Web fonts are loaded from Google Fonts at runtime and remain under their
respective Open Font License / Apache License terms.

## License

[MIT](LICENSE) © 2026 deimend21 — free for commercial use, modification and
redistribution with attribution. The bundled iPhone model is CC-BY-4.0 and keeps
its own attribution requirement.

Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).
