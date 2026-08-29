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
