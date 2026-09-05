# Phonorama

A polished, client-side **3D iPhone mockup studio**. Drop in a screenshot, orbit a realistic phone in a cinematic studio, then export a high-res PNG or a short MP4/WebM orbit — all in the browser.

Built with Vite, React, TypeScript, Three.js, React Three Fiber, and Drei.

## Features

- High-quality iPhone 15 Pro Max GLB (titanium frame, camera island, realistic materials)
- Drag to rotate, Space+drag to pan, scroll to zoom, inertia, **重置视角**
- **导入截图** via click, drag-and-drop, or paste (PNG / JPG / WebP) — mapped to the **display glass only**, cover-fit edge-to-edge
- **导出图片** at exact **iPhone** sizes (1242×2688 / 2688×1242 / 1284×2778), opaque PNG
- **导出范围** portrait viewfinder with a **拖动** handle; PNG captures only that region
- **已保存视角** — name and restore compositions (localStorage)
- **导出视频** — gentle ~30° yaw from the current pose at 1080p30
- **跟随陀螺仪** / **连接手机** — relative quaternion tracking (full tilt / yaw / roll / flip, no pitch wall); PeerJS phone remote for desktop
- Background presets (浅灰 / 白 / 黑)

## Quick start

```bash
npm install
npm run dev
```

Open the HTTPS URL Vite prints (default [https://127.0.0.1:43127](https://127.0.0.1:43127); accept the self-signed certificate warning once).

Gyroscope APIs require a **secure context** (HTTPS or localhost). Local `npm run dev` uses Vite **HTTPS** (self-signed) on `0.0.0.0:43127`.

**连接手机 on a Mac:** open the studio at `https://localhost:43127`. The QR uses your Wi‑Fi LAN address (e.g. `https://192.168.x.x:43127/control#…`), not `localhost`, so the iPhone can reach the Mac. Safari may warn about the certificate the first time — continue to the site so motion permission can run.

## Scripts

| Command           | Description              |
| ----------------- | ------------------------ |
| `npm run dev`     | Start the dev server     |
| `npm run build`   | Typecheck + production build |
| `npm run preview` | Preview the production build |

## Usage

### Content-first workspace

The editor uses a warm, quiet work surface; the selected **artwork background**
is still rendered and exported independently of the surrounding UI.

- The top source thumbnail imports or replaces a screenshot. File name and pixel size appear after import; drag/drop and paste remain available.
- The centered size selector controls the portrait PNG crop. Move the crop with the handle **outside** the artwork; arrow keys move a focused handle, Home or double-click recenters it.
- Background swatches and **视角调整** sit below the artwork. Saved angles, per-axis reset and crop recentering live in the view dialog.
- Newly saved views include the portrait crop position and output-size preset. Restoring a view restores both along with the phone pose; the frame is clamped to the current viewport. Legacy views still restore only the phone pose and leave the current crop unchanged.
- **手机控制** groups remote-phone pairing and local gyroscope following. Pairing still requires the original HTTPS development server for a physical phone.
- **导出** groups PNG and video. Video selection switches the actual preview to 16:9; it does not reuse the portrait crop. Recording remains approximately 4.5 seconds at 1920×1080 / 30 fps, with MP4/WebM selected by browser support.
- **帮助** contains instructions and the preview-only transparency setting. PNG export remains opaque even when transparent preview is enabled.
- On narrow screens, dialogs become bottom sheets; the tools no longer form a horizontally scrolling stack over the artwork.

Layout and saved-view regression checks (Node 24+): `node --test tests/*.test.mjs`.

1. The phone loads with a sample dashboard screenshot on the display.
2. Drag on the viewport to orbit; scroll to zoom.
3. Use **导入截图** (or drop / paste an image) to map your UI onto the screen glass.
4. **跟随陀螺仪** (off by default) syncs the 3D phone to this device’s tilt. On iOS, permission is requested from that click.
5. **连接手机** shows a QR / URL to `{origin}/control#{roomId}` — open it on a phone to remote-drive the desktop studio.
6. **导出图片** downloads an App Store–sized opaque PNG of the crop frame.
7. **导出视频** records a short gentle sweep and downloads the clip when encoding finishes.

Everything runs locally in your browser — no custom backend. PeerJS uses the public broker for the phone remote demo.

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
- Gyroscope uses relative beta/gamma deltas (not compass-north lock) with a ~0.12 low-pass filter.
