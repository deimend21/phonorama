/**
 * App Store Connect iPhone screenshot sizes (6.9″ display class — primary
 * required set for iPhone apps). Apple accepts any of these portrait sizes.
 * @see https://developer.apple.com/help/app-store-connect/reference/screenshot-specifications
 */
export const APP_STORE_PRESETS = [
  {
    id: 'iphone-1242x2688',
    label: '1242×2688',
    shortLabel: '1242×2688',
    note: '竖屏',
    width: 1242,
    height: 2688,
  },
  {
    id: 'iphone-2688x1242',
    label: '2688×1242',
    shortLabel: '2688×1242',
    note: '横屏',
    width: 2688,
    height: 1242,
  },
  {
    id: 'iphone-1284x2778',
    label: '1284×2778',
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

  const safeLeft = pad
  const safeWidth = viewportWidth - pad - padRight
  const x = safeLeft + (safeWidth - width) / 2
  const y = pad + (availH - height) / 2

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
