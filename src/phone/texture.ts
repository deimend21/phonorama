import * as THREE from 'three'
import { PHONE } from './dimensions'

/** Fit an image texture to the phone screen using CSS-like object-fit: cover. */
export function applyCoverFit(texture: THREE.Texture, imageAspect: number) {
  const screenAspect = PHONE.screenWidth / PHONE.screenHeight // width/height
  // Phone screen is taller than wide; imageAspect = width/height of screenshot

  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.ClampToEdgeWrapping
  texture.wrapT = THREE.ClampToEdgeWrapping
  texture.center.set(0.5, 0.5)

  if (imageAspect > screenAspect) {
    // Image wider than screen — crop sides
    const ratio = screenAspect / imageAspect
    texture.repeat.set(ratio, 1)
    texture.offset.set((1 - ratio) / 2, 0)
  } else {
    // Image taller — crop top/bottom
    const ratio = imageAspect / screenAspect
    texture.repeat.set(1, ratio)
    texture.offset.set(0, (1 - ratio) / 2)
  }

  texture.needsUpdate = true
}

export function loadTextureFromUrl(url: string): Promise<THREE.Texture> {
  return new Promise((resolve, reject) => {
    const loader = new THREE.TextureLoader()
    loader.load(
      url,
      (tex) => {
        const img = tex.image as HTMLImageElement
        const aspect = img.width / img.height
        applyCoverFit(tex, aspect)
        resolve(tex)
      },
      undefined,
      reject,
    )
  })
}

export function loadTextureFromFile(file: File | Blob): Promise<THREE.Texture> {
  const url = URL.createObjectURL(file)
  return loadTextureFromUrl(url).finally(() => {
    // Keep URL alive until texture GPU upload; revoke shortly after
    setTimeout(() => URL.revokeObjectURL(url), 5000)
  })
}

export function isSupportedImage(file: File | Blob): boolean {
  if (!file.type) {
    // clipboard may omit type; allow by extension guess
    return true
  }
  return /image\/(png|jpeg|jpg|webp)/i.test(file.type)
}
