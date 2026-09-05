import * as THREE from 'three'
import { computeCropRect, type CropRect } from './cropFrame'
import { paintTextLayer, type TextItem } from '../text/layer'

export type PngExportOptions = {
  transparent: boolean
  solidColor?: string
  /**
   * Crop rect in CSS pixels relative to the WebGL canvas / viewport.
   * If omitted, a centered rect is derived from the canvas size.
   */
  cropRect?: CropRect
  /** Exact App Store output size (required for Connect upload). */
  outputWidth: number
  outputHeight: number
  /** Text layer composited on top of the render (post-processing). */
  textItems?: TextItem[]
}

/**
 * Render the 3D scene and download a PNG of the crop frame only
 * at exact App Store pixel dimensions (no editor chrome).
 */
export async function exportPng(
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  options: PngExportOptions,
): Promise<void> {
  const canvas = gl.domElement
  const cssW = canvas.clientWidth
  const cssH = canvas.clientHeight

  const outW = options.outputWidth
  const outH = options.outputHeight
  const aspect = outW / outH

  const crop =
    options.cropRect ??
    computeCropRect(cssW, cssH, { aspect })

  // Render the full viewport large enough that the crop region maps to outW×outH
  const fullW = Math.max(1, Math.round(outW * (cssW / Math.max(1, crop.width))))
  const fullH = Math.max(1, Math.round(outH * (cssH / Math.max(1, crop.height))))

  const prevSize = new THREE.Vector2()
  gl.getSize(prevSize)
  const prevPixelRatio = gl.getPixelRatio()
  const prevClearAlpha = gl.getClearAlpha()
  const prevClearColor = new THREE.Color()
  gl.getClearColor(prevClearColor)
  const prevBg = scene.background
  const prevAspect =
    camera instanceof THREE.PerspectiveCamera ? camera.aspect : null

  try {
    // App Store rejects alpha / transparency — always bake an opaque PNG
    // unless the caller explicitly wants transparent (non–App Store use).
    if (options.transparent) {
      scene.background = null
      gl.setClearColor(0x000000, 0)
    } else {
      const color = new THREE.Color(options.solidColor ?? '#E8EAED')
      scene.background = color
      gl.setClearColor(color, 1)
    }

    if (camera instanceof THREE.PerspectiveCamera) {
      camera.aspect = cssW / Math.max(1, cssH)
      camera.updateProjectionMatrix()
    }

    gl.setPixelRatio(1)
    gl.setSize(fullW, fullH, false)
    gl.render(scene, camera)

    const sx = Math.round((crop.x / cssW) * fullW)
    const sy = Math.round((crop.y / cssH) * fullH)
    const sw = Math.round((crop.width / cssW) * fullW)
    const sh = Math.round((crop.height / cssH) * fullH)

    const offscreen = document.createElement('canvas')
    offscreen.width = outW
    offscreen.height = outH
    const ctx = offscreen.getContext('2d')
    if (!ctx) throw new Error('2D context unavailable')

    if (!options.transparent) {
      ctx.fillStyle = options.solidColor ?? '#E8EAED'
      ctx.fillRect(0, 0, outW, outH)
    }

    ctx.drawImage(canvas, sx, sy, sw, sh, 0, 0, outW, outH)

    // Post-processing: composite the text layer in output pixel space.
    if (options.textItems?.length) {
      paintTextLayer(ctx, options.textItems, {
        viewW: cssW,
        viewH: cssH,
        scale: outH / Math.max(1, crop.height),
        originX: crop.x,
        originY: crop.y,
      })
    }

    const blob = await new Promise<Blob | null>((resolve) =>
      offscreen.toBlob((b) => resolve(b), 'image/png'),
    )
    if (!blob) throw new Error('PNG export failed')

    downloadBlob(
      blob,
      `phonorama-appstore-${outW}x${outH}-${Date.now()}.png`,
    )
  } finally {
    scene.background = prevBg
    gl.setClearColor(prevClearColor, prevClearAlpha)
    gl.setPixelRatio(prevPixelRatio)
    gl.setSize(prevSize.x, prevSize.y, false)
    if (camera instanceof THREE.PerspectiveCamera && prevAspect != null) {
      camera.aspect = prevAspect
      camera.updateProjectionMatrix()
    }
    gl.render(scene, camera)
  }
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}

export function pickRecorderMime(): { mimeType: string; ext: string } {
  const candidates = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4' },
    { mimeType: 'video/mp4', ext: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' },
  ]
  for (const c of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c.mimeType)) {
      return c
    }
  }
  return { mimeType: '', ext: 'webm' }
}

export type VideoExportOptions = {
  durationSec?: number
  fps?: number
  width?: number
  height?: number
  onProgress?: (t: number) => void
  onFrame: (t: number, dt: number) => void
  onStart?: () => void
  onEnd?: () => void
  /**
   * Draw extra content (e.g. the text layer) onto every captured frame.
   * When provided, recording captures a compositing canvas instead of the
   * WebGL canvas directly, so the overlay ends up in the video too.
   */
  overlay?: (ctx: CanvasRenderingContext2D, width: number, height: number) => void
}

/**
 * Record a short cinematic clip from the WebGL canvas via MediaRecorder.
 */
export async function exportVideo(
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  options: VideoExportOptions,
): Promise<void> {
  const durationSec = options.durationSec ?? 5
  const fps = options.fps ?? 30
  const width = options.width ?? 1920
  const height = options.height ?? 1080

  const prevSize = new THREE.Vector2()
  gl.getSize(prevSize)
  const prevPixelRatio = gl.getPixelRatio()
  const prevAspect =
    camera instanceof THREE.PerspectiveCamera ? camera.aspect : null

  const { mimeType, ext } = pickRecorderMime()

  if (camera instanceof THREE.PerspectiveCamera) {
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }

  gl.setPixelRatio(1)
  gl.setSize(width, height, false)

  options.onStart?.()
  gl.render(scene, camera)

  // With an overlay we record a 2D compositing canvas fed by the WebGL render,
  // otherwise we can capture the WebGL canvas directly.
  let compositeCtx: CanvasRenderingContext2D | null = null
  let compositeCanvas: HTMLCanvasElement | null = null
  if (options.overlay) {
    compositeCanvas = document.createElement('canvas')
    compositeCanvas.width = width
    compositeCanvas.height = height
    compositeCtx = compositeCanvas.getContext('2d')
    if (!compositeCtx) throw new Error('2D context unavailable')
  }

  const stream = (compositeCanvas ?? gl.domElement).captureStream(fps)
  const recorder = new MediaRecorder(stream, {
    mimeType: mimeType || undefined,
    videoBitsPerSecond: 12_000_000,
  })

  const chunks: Blob[] = []
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data)
  }

  const stopped = new Promise<void>((resolve, reject) => {
    recorder.onstop = () => resolve()
    recorder.onerror = () => reject(new Error('MediaRecorder error'))
  })

  recorder.start(100)

  const totalFrames = Math.round(durationSec * fps)
  const frameDuration = 1000 / fps

  const ease = (x: number) =>
    x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2

  for (let i = 0; i <= totalFrames; i++) {
    const rawT = i / totalFrames
    const t = ease(rawT)
    options.onFrame(t, frameDuration / 1000)
    gl.render(scene, camera)
    options.onProgress?.(rawT)
    await sleep(frameDuration)
  }

  await sleep(150)
  recorder.stop()
  await stopped

  stream.getTracks().forEach((tr) => tr.stop())

  options.onEnd?.()

  gl.setPixelRatio(prevPixelRatio)
  gl.setSize(prevSize.x, prevSize.y, false)
  if (camera instanceof THREE.PerspectiveCamera && prevAspect != null) {
    camera.aspect = prevAspect
    camera.updateProjectionMatrix()
  }
  gl.render(scene, camera)

  const blob = new Blob(chunks, { type: mimeType || 'video/webm' })
  downloadBlob(blob, `phonorama-${Date.now()}.${ext}`)
}

function sleep(ms: number) {
  return new Promise<void>((r) => setTimeout(r, ms))
}
