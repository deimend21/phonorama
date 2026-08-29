/** Showcase / landing-page export aspect (app presentation frame). */
export const CROP_ASPECT = 16 / 9

/** Default PNG long edge — common 16:9 showcase size (not App Store required). */
export const EXPORT_LONG_EDGE = 1920

export type CropRect = {
  x: number
  y: number
  width: number
  height: number
}

export type CropPadOptions = {
  pad?: number
  padRight?: number
}

/**
 * Compute a centered 16:9 crop inside the viewport.
 * Leaves padding so the right sidebar stays outside the frame.
 */
export function computeCropRect(
  viewportWidth: number,
  viewportHeight: number,
  options?: CropPadOptions,
): CropRect {
  const pad = options?.pad ?? 28
  const padRight = options?.padRight ?? 292
  const availW = Math.max(1, viewportWidth - pad - padRight)
  const availH = Math.max(1, viewportHeight - pad * 2)

  let width: number
  let height: number
  if (availW / availH > CROP_ASPECT) {
    height = availH
    width = height * CROP_ASPECT
  } else {
    width = availW
    height = width / CROP_ASPECT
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
