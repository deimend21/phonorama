/**
 * App Store Connect iPhone screenshot sizes (6.9″ display class — primary
 * required set for iPhone apps). Apple accepts any of these portrait sizes.
 * @see https://developer.apple.com/help/app-store-connect/reference/screenshot-specifications
 */
export const APP_STORE_PRESETS = [
  {
    id: 'iphone-69-1320',
    label: '6.9″ · 1320×2868',
    shortLabel: '1320×2868',
    note: 'iPhone 16/17 Pro Max',
    width: 1320,
    height: 2868,
  },
  {
    id: 'iphone-69-1290',
    label: '6.9″ · 1290×2796',
    shortLabel: '1290×2796',
    note: 'iPhone 14/15 Pro Max · Plus',
    width: 1290,
    height: 2796,
  },
  {
    id: 'iphone-69-1260',
    label: '6.9″ · 1260×2736',
    shortLabel: '1260×2736',
    note: 'iPhone Air',
    width: 1260,
    height: 2736,
  },
] as const

export type AppStorePresetId = (typeof APP_STORE_PRESETS)[number]['id']

export const DEFAULT_PRESET_ID: AppStorePresetId = 'iphone-69-1320'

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
  return clampCropRect(
    {
      ...base,
      x: base.x + offset.x,
      y: base.y + offset.y,
    },
    viewportWidth,
    viewportHeight,
  )
}
