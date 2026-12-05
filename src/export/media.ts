import * as THREE from 'three'
import { computeCropRect, type CropRect } from './cropFrame'
import { paintTextLayer, type TextItem } from '../text/layer'
import { drawLinearGradient } from '../backgrounds/gradient'

export type PngExportOptions = {
  transparent: boolean
  solidColor?: string
  /**
   * Optional CSS linear-gradient string (e.g. from Shots.so presets).
   * Takes precedence over solidColor.
   */
  bgGradient?: string | null
  /**
   * Optional custom background image, composited cover-fit under the render.
   * When set, the 3D scene renders transparent and the image becomes the
   * opaque backdrop (takes precedence over solidColor and bgGradient).
   */
  bgImageUrl?: string | null
  /** How the custom background image should be composited. */
  bgImageMode?: 'contain-over-blur' | 'blur-fill'
  bgBlurStrength?: number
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
  /** Download name; falls back to the auto-generated size + timestamp name. */
  filename?: string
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
  // Load the custom background first so gl state stays untouched on failure.
  const bgImage = options.bgImageUrl
    ? await loadImageElement(options.bgImageUrl)
    : null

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
    // A custom background image renders the scene transparent; the image is
    // composited as the backdrop in the 2D pass below.
    if (options.transparent || bgImage || options.bgGradient) {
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

    if (bgImage) {
      const backdrop = options.bgImageMode === 'blur-fill'
        ? makeBlurredBackdropCanvas(bgImage, outW, outH, options.bgBlurStrength)
        : makeBackdropCanvas(bgImage, outW, outH, options.bgBlurStrength)
      ctx.drawImage(backdrop, 0, 0)
    } else if (options.bgGradient) {
      drawLinearGradient(ctx, options.bgGradient, outW, outH)
    } else if (!options.transparent) {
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
      options.filename?.trim() ||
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

export function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`Failed to load image: ${url}`))
    img.src = url
  })
}

/** Draw an image filling the target box with CSS-like object-fit: cover. */
export function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  width: number,
  height: number,
) {
  const iw = img.naturalWidth || img.width
  const ih = img.naturalHeight || img.height
  if (!iw || !ih) return
  const scale = Math.max(width / iw, height / ih)
  const dw = iw * scale
  const dh = ih * scale
  ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh)
}

/**
 * Build a backdrop that shows the whole image (object-fit: contain) over an
 * oversized blurred copy of itself — like video-app letterbox fills. Nothing
 * from the source image is cropped away.
 */
export function makeBackdropCanvas(
  img: HTMLImageElement,
  width: number,
  height: number,
  blurStrength = 65,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas

  // Cheap heavy blur: cover-fit into a tiny canvas, then upscale it with
  // smoothing. Works in every browser (no reliance on ctx.filter).
  const normalized = Math.max(0, Math.min(100, blurStrength)) / 100
  const tinySize = Math.max(12, Math.round(96 - normalized * 78))
  const tiny = document.createElement('canvas')
  tiny.width = tinySize
  tiny.height = tinySize
  const tctx = tiny.getContext('2d')
  if (tctx) {
    drawImageCover(tctx, img, tinySize, tinySize)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    const overscan = 1.2 // hide blur edge fringe
    ctx.drawImage(
      tiny,
      (-width * (overscan - 1)) / 2,
      (-height * (overscan - 1)) / 2,
      width * overscan,
      height * overscan,
    )
  }

  // Sharp, uncropped image centered on top.
  const iw = img.naturalWidth || img.width
  const ih = img.naturalHeight || img.height
  if (iw && ih) {
    const scale = Math.min(width / iw, height / ih)
    const dw = iw * scale
    const dh = ih * scale
    ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh)
  }
  return canvas
}

/** Build a soft full-bleed backdrop from the image only; no sharp copy on top. */
export function makeBlurredBackdropCanvas(
  img: HTMLImageElement,
  width: number,
  height: number,
  blurStrength = 65,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas

  const normalized = Math.max(0, Math.min(100, blurStrength)) / 100
  const tinySize = Math.max(12, Math.round(96 - normalized * 78))
  const tiny = document.createElement('canvas')
  tiny.width = tinySize
  tiny.height = tinySize
  const tctx = tiny.getContext('2d')
  if (!tctx) return canvas

  drawImageCover(tctx, img, tiny.width, tiny.height)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  const overscan = 1.16
  ctx.drawImage(
    tiny,
    (-width * (overscan - 1)) / 2,
    (-height * (overscan - 1)) / 2,
    width * overscan,
    height * overscan,
  )
  ctx.fillStyle = 'rgba(247, 242, 236, 0.34)'
  ctx.fillRect(0, 0, width, height)
  return canvas
}

export function pickRecorderMime(): { mimeType: string; ext: string } {
  const candidates = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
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
  cropRect?: CropRect
  video?: HTMLVideoElement | null
  audio?: boolean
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
   * When provided — or when backgroundImageUrl is set — recording captures a
   * compositing canvas instead of the WebGL canvas directly.
   */
  overlay?: (ctx: CanvasRenderingContext2D, width: number, height: number) => void
  /**
   * Optional custom background image composited cover-fit under every frame.
   * Requires the 3D scene to render transparent while recording.
   */
  backgroundImageUrl?: string | null
  backgroundImageMode?: 'contain-over-blur' | 'blur-fill'
  backgroundBlurStrength?: number
  /** Optional CSS linear gradient composited under every frame. */
  backgroundGradient?: string | null
  /** Solid background color fallback */
  solidColor?: string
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

  const cssW = gl.domElement.clientWidth
  const cssH = gl.domElement.clientHeight
  const previousView = camera instanceof THREE.PerspectiveCamera && camera.view ? { ...camera.view } : null
  const prevSize = new THREE.Vector2()
  gl.getSize(prevSize)
  const prevPixelRatio = gl.getPixelRatio()
  const prevAspect =
    camera instanceof THREE.PerspectiveCamera ? camera.aspect : null


  const video = options.video
  const previousTime = video?.currentTime ?? 0
  const wasPaused = video?.paused ?? true
  const wasMuted = video?.muted ?? true
  let audioGraph: { context: AudioContext; source: MediaElementAudioSourceNode } | undefined
  let destination: MediaStreamAudioDestinationNode | undefined
  let stream: MediaStream | undefined
  let recorder: MediaRecorder | undefined
  const { mimeType, ext } = pickRecorderMime()
  try {
    if (video) {
      video.pause()
      if (options.audio) {
        audioGraph = videoAudioGraphs.get(video)
        if (!audioGraph) {
          const context = new AudioContext()
          audioGraph = { context, source: context.createMediaElementSource(video) }
          videoAudioGraphs.set(video, audioGraph)
          video.addEventListener('emptied', () => {
            audioGraph!.source.disconnect()
            void context.close()
            videoAudioGraphs.delete(video)
          }, { once: true })
        }
        await audioGraph.context.resume()
        destination = audioGraph.context.createMediaStreamDestination()
        audioGraph.source.connect(destination)
        video.muted = false
      }
      await seekVideo(video, 0)
    }
    const bgImage = options.backgroundImageUrl ? await loadImageElement(options.backgroundImageUrl) : null
    const backdrop = bgImage
      ? options.backgroundImageMode === 'blur-fill'
        ? makeBlurredBackdropCanvas(bgImage, width, height, options.backgroundBlurStrength)
        : makeBackdropCanvas(bgImage, width, height, options.backgroundBlurStrength)
      : null
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('2D context unavailable')
    if (camera instanceof THREE.PerspectiveCamera) {
      const crop = options.cropRect
      if (crop) {
        camera.setViewOffset(cssW, cssH, crop.x, crop.y, crop.width, crop.height)
      } else {
        camera.aspect = width / height
      }
      camera.updateProjectionMatrix()
    }
    gl.setPixelRatio(1)
    gl.setSize(width, height, false)
    options.onStart?.()
    const draw = (rawT: number) => {
      const t = rawT < 0.5 ? 4 * rawT ** 3 : 1 - (-2 * rawT + 2) ** 3 / 2
      options.onFrame(t, 1 / fps)
      gl.render(scene, camera)
      ctx.clearRect(0, 0, width, height)
      if (backdrop) {
        ctx.drawImage(backdrop, 0, 0)
      } else if (options.backgroundGradient) {
        drawLinearGradient(ctx, options.backgroundGradient, width, height)
      } else if (options.solidColor) {
        ctx.fillStyle = options.solidColor
        ctx.fillRect(0, 0, width, height)
      }
      ctx.drawImage(gl.domElement, 0, 0, width, height)
      options.overlay?.(ctx, width, height)
      options.onProgress?.(rawT)
    }
    draw(0)
    stream = canvas.captureStream(fps)
    destination?.stream.getAudioTracks().forEach(track => stream!.addTrack(track))
    recorder = new MediaRecorder(stream, { mimeType: mimeType || undefined, videoBitsPerSecond: 12_000_000 })
    const chunks: Blob[] = []
    let recorderError: Error | null = null
    recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data) }
    const stopped = new Promise<void>(resolve => { recorder!.onstop = () => resolve() })
    recorder.onerror = () => { recorderError = new Error('录制失败') }
    recorder.start(100)
    if (video) await video.play()
    const started = performance.now()
    let previousProgress = -1
    let lastAdvance = started
    while (true) {
      if (recorderError) throw recorderError
      if (video?.error) throw new Error('视频解码失败')
      const elapsed = video ? video.currentTime : (performance.now() - started) / 1000
      const progress = Math.min(1, elapsed / durationSec)
      if (progress !== previousProgress) { lastAdvance = performance.now(); previousProgress = progress }
      if (performance.now() - lastAdvance > 15000) throw new Error('视频播放停滞')
      draw(progress)
      if (progress >= 1 || video?.ended) break
      await sleep(1000 / fps)
    }
    recorder.stop()
    await stopped
    if (recorderError) throw recorderError
    downloadBlob(new Blob(chunks, { type: mimeType || 'video/webm' }), `phonorama-${Date.now()}.${ext}`)
  } finally {
    if (recorder && recorder.state !== 'inactive') recorder.stop()
    stream?.getTracks().forEach(track => track.stop())
    if (destination && audioGraph) audioGraph.source.disconnect(destination)
    if (video) {
      video.pause()
      video.muted = wasMuted
      await seekVideo(video, previousTime).catch(() => {})
      if (!wasPaused) void video.play().catch(() => {})
    }
    options.onEnd?.()
    gl.setPixelRatio(prevPixelRatio)
    gl.setSize(prevSize.x, prevSize.y, false)
    if (camera instanceof THREE.PerspectiveCamera && prevAspect != null) {
      camera.view = previousView
      camera.aspect = prevAspect
      camera.updateProjectionMatrix()
    }
    gl.render(scene, camera)
  }
}

const videoAudioGraphs = new WeakMap<HTMLVideoElement, { context: AudioContext; source: MediaElementAudioSourceNode }>()

function seekVideo(video: HTMLVideoElement, time: number): Promise<void> {
  if (Math.abs(video.currentTime - time) < 0.001 && !video.seeking) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => finish(new Error('视频定位超时')), 10000)
    const finish = (error?: Error) => {
      clearTimeout(timeout)
      video.removeEventListener('seeked', done)
      if (error) reject(error)
      else resolve()
    }
    const done = () => finish()
    video.addEventListener('seeked', done)
    video.currentTime = time
  })
}

function sleep(ms: number) {
  return new Promise<void>((r) => setTimeout(r, ms))
}
