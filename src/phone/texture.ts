import * as THREE from 'three'
import { DISPLAY_ASPECT } from './dimensions'

/**
 * Fit an image texture to the phone display using CSS-like object-fit: cover.
 * Portrait app screenshots fill the glass edge-to-edge (no letterboxing).
 *
 * This display mesh needs a vertical flip (negative V) so UI is upright,
 * without mirroring U.
 */
export function applyCoverFit(
  texture: THREE.Texture,
  imageAspect: number,
  screenAspect: number = DISPLAY_ASPECT,
) {
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.ClampToEdgeWrapping
  texture.wrapT = THREE.ClampToEdgeWrapping
  texture.center.set(0, 0)
  texture.rotation = 0
  texture.flipY = false
  texture.generateMipmaps = true
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.anisotropy = 16

  if (imageAspect > screenAspect) {
    // Image wider than display — crop left/right; flip V for upright UI
    const ratio = screenAspect / imageAspect
    texture.repeat.set(ratio, -1)
    texture.offset.set((1 - ratio) / 2, 1)
  } else {
    // Image taller (or equal) — crop top/bottom; flip V for upright UI
    const ratio = imageAspect / screenAspect
    texture.repeat.set(1, -ratio)
    texture.offset.set(0, (1 + ratio) / 2)
  }

  texture.needsUpdate = true
}

export function loadTextureFromUrl(url: string): Promise<THREE.Texture> {
  return new Promise((resolve, reject) => {
    const loader = new THREE.TextureLoader()
    loader.setCrossOrigin('anonymous')
    loader.load(
      url,
      (tex) => {
        const img = tex.image as HTMLImageElement | ImageBitmap
        const width = 'width' in img ? img.width : 1
        const height = 'height' in img ? img.height : 1
        const aspect = width / Math.max(1, height)
        applyCoverFit(tex, aspect)
        resolve(tex)
      },
      undefined,
      (err) => reject(err ?? new Error(`Failed to load ${url}`)),
    )
  })
}

export function loadTextureFromFile(file: File | Blob): Promise<THREE.Texture> {
  if (file.type.startsWith('video/')) return loadVideoTexture(file)
  const url = URL.createObjectURL(file)
  return loadTextureFromUrl(url).then((tex) => {
    setTimeout(() => URL.revokeObjectURL(url), 8000)
    return tex
  })
}

export function isSupportedImage(file: File | Blob): boolean {
  if (!file.type) return true
  return /image\/(png|jpeg|jpg|webp)/i.test(file.type)
}


export function getVideo(texture: THREE.Texture | null | undefined): HTMLVideoElement | null {
  return texture instanceof THREE.VideoTexture ? texture.image as HTMLVideoElement : null
}

export function isSupportedMedia(file: File | Blob): boolean {
  return isSupportedImage(file) || /^video\//i.test(file.type)
}

async function loadVideoTexture(file: File | Blob): Promise<THREE.Texture> {
  const video = document.createElement('video')
  const url = URL.createObjectURL(file)
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  try {
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => finish(new Error('视频加载超时')), 15000)
      const finish = (error?: Error) => {
        clearTimeout(timeout)
        video.onloadeddata = null
        video.onerror = null
        if (error) reject(error)
        else resolve()
      }
      video.onloadeddata = () => finish()
      video.onerror = () => finish(new Error('浏览器无法解码该视频，请使用 H.264 MP4'))
      video.src = url
    })
    if (!Number.isFinite(video.duration) || video.duration <= 0) throw new Error('视频时长无效')
    const texture = new THREE.VideoTexture(video)
    applyCoverFit(texture, video.videoWidth / video.videoHeight)
    texture.generateMipmaps = false
    texture.minFilter = THREE.LinearFilter
    texture.addEventListener('dispose', () => {
      video.pause()
      video.removeAttribute('src')
      video.load()
      URL.revokeObjectURL(url)
    })
    return texture
  } catch (error) {
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(url)
    throw error
  }
}

/**
 * Creates an attractive vector placeholder canvas texture with a "+" icon
 * and prompt text, styled like shots.so empty state.
 */
export function createPlaceholderTexture(
  label = '点击添加素材',
  sub = '支持截图、图片与视频',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 1179
  canvas.height = 2556
  const ctx = canvas.getContext('2d')
  if (ctx) {
    // Glass gradient background
    const grad = ctx.createLinearGradient(0, 0, 0, 2556)
    grad.addColorStop(0, '#1a1b20')
    grad.addColorStop(0.5, '#121316')
    grad.addColorStop(1, '#0c0d0f')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 1179, 2556)

    // Subtle dashed upload area
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)'
    ctx.lineWidth = 6
    ctx.setLineDash([24, 16])
    ctx.strokeRect(90, 160, 1179 - 180, 2556 - 320)
    ctx.setLineDash([])

    // Plus circle icon
    const cx = 1179 / 2
    const cy = 2556 / 2 - 90
    const r = 110
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)'
    ctx.lineWidth = 5
    ctx.stroke()

    // Plus cross
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 10
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(cx - 44, cy)
    ctx.lineTo(cx + 44, cy)
    ctx.moveTo(cx, cy - 44)
    ctx.lineTo(cx, cy + 44)
    ctx.stroke()

    // Title
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 54px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, cx, cy + 180)

    // Subtitle
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)'
    ctx.font = '36px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    ctx.fillText(sub, cx, cy + 255)
  }
  const texture = new THREE.CanvasTexture(canvas)
  applyCoverFit(texture, 1179 / 2556)
  return texture
}

