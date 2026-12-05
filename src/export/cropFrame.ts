/**
 * App Store Connect iPhone screenshot sizes (6.9″ display class — primary
 * required set for iPhone apps). Apple accepts any of these portrait sizes.
 * @see https://developer.apple.com/help/app-store-connect/reference/screenshot-specifications
 */
export const APP_STORE_PRESETS = [
  {
    id: 'canvas-16-9',
    label: '16:9 横屏 (1920×1080)',
    shortLabel: '16:9 横屏',
    note: '双机推荐 · 现代横屏',
    width: 1920,
    height: 1080,
  },
  {
    id: 'canvas-4-3',
    label: '4:3 经典 (1920×1440)',
    shortLabel: '4:3 经典',
    note: '双机推荐 · 经典比例',
    width: 1920,
    height: 1440,
  },
  {
    id: 'canvas-1-1',
    label: '1:1 方形 (1440×1440)',
    shortLabel: '1:1 方形',
    note: '双机推荐 · 方形画幅',
    width: 1440,
    height: 1440,
  },
  {
    id: 'iphone-2688x1242',
    label: '2688×1242 (横屏)',
    shortLabel: '2688×1242',
    note: '横屏',
    width: 2688,
    height: 1242,
  },
  {
    id: 'iphone-1242x2688',
    label: '1242×2688 (竖屏)',
    shortLabel: '1242×2688',
    note: '竖屏',
    width: 1242,
    height: 2688,
  },
  {
    id: 'iphone-1284x2778',
    label: '1284×2778 (竖屏)',
    shortLabel: '1284×2778',
    note: '竖屏',
    width: 1284,
    height: 2778,
  },
] as const

export type AppStorePresetId = (typeof APP_STORE_PRESETS)[number]['id']

export const DEFAULT_PRESET_ID: AppStorePresetId = 'iphone-1242x2688'

export function getPreset(id: AppStorePresetId) {
  return APP_STORE_PRESETS.find((p) => p.id === id) ?? APP_STORE_PRESETS[0]
}

export type CropRect = {
  x: number
  y: number
  width: number
  height: number
}

export type CropPadOptions = {
  pad?: number
  padRight?: number
  /** width / height of the export frame */
  aspect?: number
  /**
   * Fit the frame to at most this fraction of the available area (0–1).
   * < 1 leaves room to drag the portrait frame up/down.
   */
  maxFill?: number
  /** Space below the frame for editor-only movement controls. */
  bottomInset?: number
}

export function cropOptionsForWidth(viewportWidth: number, aspect: number): CropPadOptions {
  const pad = viewportWidth < 720 ? 32 : 40
  return { pad, padRight: pad, aspect, maxFill: 0.92, bottomInset: 44 }
}

/**
 * Compute a centered crop inside the viewport for the given aspect
 * (App Store portrait ≈ 9:19.5).
 */
export function computeCropRect(
  viewportWidth: number,
  viewportHeight: number,
  options?: CropPadOptions,
): CropRect {
  const pad = options?.pad ?? 24
  const padRight = options?.padRight ?? 292
  const maxFill = options?.maxFill ?? 0.72
  const bottomInset = options?.bottomInset ?? 12
  const aspect =
    options?.aspect ??
    getPreset(DEFAULT_PRESET_ID).width / getPreset(DEFAULT_PRESET_ID).height
  const availW = Math.max(1, viewportWidth - pad - padRight)
  const availH = Math.max(1, viewportHeight - pad * 2)

  let width: number
  let height: number
  if (availW / availH > aspect) {
    // Height-limited — shrink so user can still drag vertically
    height = availH * maxFill
    width = height * aspect
  } else {
    width = availW * maxFill
    height = width / aspect
  }

  // The frame must stay draggable: guarantee vertical travel of at least half
  // the frame height. Margins mirror the clamps in resolveCropRect (12px top,
  // bottomInset at the bottom), so travel = viewportH - height - 12 - inset.
  // travel >= height/2  →  height <= (viewportH - 12 - inset) / 1.5.
  const verticalRoom = Math.max(1, viewportHeight - 12 - bottomInset)
  const maxHeightForTravel = verticalRoom / 1.5
  if (height > maxHeightForTravel) {
    height = maxHeightForTravel
    width = Math.min(height * aspect, availW * maxFill)
    height = width / aspect
  }

  const safeLeft = pad
  const safeWidth = viewportWidth - pad - padRight
  const x = safeLeft + (safeWidth - width) / 2
  // Center inside the actual travel band so up/down movement is symmetric.
  const y = 12 + (verticalRoom - height) / 2

  return { x, y, width, height }
}

/** Keep the frame fully inside the viewport with a small margin. */
export function clampCropRect(
  rect: CropRect,
  viewportWidth: number,
  viewportHeight: number,
  margin = 12,
): CropRect {
  const maxX = Math.max(margin, viewportWidth - rect.width - margin)
  const maxY = Math.max(margin, viewportHeight - rect.height - margin)
  return {
    ...rect,
    x: Math.min(maxX, Math.max(margin, rect.x)),
    y: Math.min(maxY, Math.max(margin, rect.y)),
  }
}

/**
 * Apply a user drag offset on top of the default centered frame, then clamp.
 */
export function resolveCropRect(
  viewportWidth: number,
  viewportHeight: number,
  offset: { x: number; y: number },
  options?: CropPadOptions,
): CropRect {
  const base = computeCropRect(viewportWidth, viewportHeight, options)
  const clamped = clampCropRect(
    {
      ...base,
      x: base.x + offset.x,
      y: base.y + offset.y,
    },
    viewportWidth,
    viewportHeight,
  )
  clamped.y = Math.min(clamped.y, Math.max(12, viewportHeight - clamped.height - (options?.bottomInset ?? 12)))
  return clamped
}
