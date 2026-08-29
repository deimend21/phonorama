/** Showcase / landing-page export aspect (app presentation frame). */
export const CROP_ASPECT = 16 / 9

export type CropRect = {
  x: number
  y: number
  width: number
  height: number
}

/**
 * Compute a centered 16:9 crop inside the viewport.
 * Leaves padding so the right sidebar stays outside the frame.
 */
export function computeCropRect(
  viewportWidth: number,
  viewportHeight: number,
  options?: { pad?: number; padRight?: number },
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
