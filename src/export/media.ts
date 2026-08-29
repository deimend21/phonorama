import * as THREE from 'three'

export type PngExportOptions = {
  transparent: boolean
  solidColor?: string
  /** Long edge in pixels */
  longEdge?: number
}

/**
 * Render the current R3F scene to a high-res PNG and trigger download.
 */
export async function exportPng(
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  options: PngExportOptions,
): Promise<void> {
  const longEdge = options.longEdge ?? 1920
  const canvas = gl.domElement
  const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight)

  let width: number
  let height: number
  if (aspect >= 1) {
    width = longEdge
    height = Math.round(longEdge / aspect)
  } else {
    height = longEdge
    width = Math.round(longEdge * aspect)
  }

  const prevSize = new THREE.Vector2()
  gl.getSize(prevSize)
  const prevPixelRatio = gl.getPixelRatio()
  const prevClearAlpha = gl.getClearAlpha()
  const prevClearColor = new THREE.Color()
  gl.getClearColor(prevClearColor)
  const prevBg = scene.background

  const bgBackup = scene.background

  try {
    if (options.transparent) {
      scene.background = null
      gl.setClearColor(0x000000, 0)
    } else {
      const color = new THREE.Color(options.solidColor ?? '#E8EAED')
      scene.background = color
      gl.setClearColor(color, 1)
    }

    gl.setPixelRatio(1)
    gl.setSize(width, height, false)
    gl.render(scene, camera)

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png'),
    )
    if (!blob) throw new Error('PNG export failed')

    downloadBlob(blob, `phonorama-${Date.now()}.png`)
  } finally {
    scene.background = bgBackup ?? prevBg
    gl.setClearColor(prevClearColor, prevClearAlpha)
    gl.setPixelRatio(prevPixelRatio)
    gl.setSize(prevSize.x, prevSize.y, false)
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
  /** Called with 0–1 progress */
  onProgress?: (t: number) => void
  /**
   * Animate the scene each frame. Receives normalized eased time 0–1
   * and must return a cleanup/restore when recording ends (handled by caller).
   */
  onFrame: (t: number, dt: number) => void
  /** Called once before recording starts so pose can be cached */
  onStart?: () => void
  /** Restore state after recording */
  onEnd?: () => void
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

  const { mimeType, ext } = pickRecorderMime()

  gl.setPixelRatio(1)
  gl.setSize(width, height, false)

  options.onStart?.()
  gl.render(scene, camera)

  const stream = gl.domElement.captureStream(fps)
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
  const start = performance.now()

  // Ease in-out cubic
  const ease = (x: number) =>
    x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2

  for (let i = 0; i <= totalFrames; i++) {
    const rawT = i / totalFrames
    const t = ease(rawT)
    options.onFrame(t, frameDuration / 1000)
    gl.render(scene, camera)
    options.onProgress?.(rawT)

    // Pace to real-time so captureStream grabs frames cleanly
    const target = start + i * frameDuration
    const wait = target - performance.now()
    if (wait > 0) await sleep(wait)
    else await sleep(0)
  }

  recorder.stop()
  await stopped

  // Stop tracks
  stream.getTracks().forEach((tr) => tr.stop())

  options.onEnd?.()

  gl.setPixelRatio(prevPixelRatio)
  gl.setSize(prevSize.x, prevSize.y, false)
  gl.render(scene, camera)

  const blob = new Blob(chunks, { type: mimeType || 'video/webm' })
  downloadBlob(blob, `phonorama-${Date.now()}.${ext}`)
}

function sleep(ms: number) {
  return new Promise<void>((r) => setTimeout(r, ms))
}
