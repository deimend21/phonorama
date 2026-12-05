/**
 * Utilities to parse and draw CSS linear gradients onto HTML5 Canvas 2D contexts.
 * Adheres to W3C CSS Images Module Level 3 specification for linear-gradient angles and stops.
 */

export interface ColorStop {
  color: string
  position: number // 0 to 1
}

export interface ParsedGradient {
  angleDeg: number
  stops: ColorStop[]
}

/**
 * Normalizes CSS angle in degrees or direction keywords (e.g. "to bottom right").
 */
export function parseAngle(angleStr: string): number {
  const trimmed = angleStr.trim().toLowerCase()
  if (trimmed.endsWith('deg')) {
    return parseFloat(trimmed)
  }
  if (trimmed.endsWith('rad')) {
    return (parseFloat(trimmed) * 180) / Math.PI
  }
  if (trimmed.endsWith('turn')) {
    return parseFloat(trimmed) * 360
  }

  // Direction keywords:
  // "to top" = 0deg, "to right" = 90deg, "to bottom" = 180deg, "to left" = 270deg
  switch (trimmed) {
    case 'to top':
      return 0
    case 'to right':
      return 90
    case 'to bottom':
      return 180
    case 'to left':
      return 270
    case 'to top right':
    case 'to right top':
      return 45
    case 'to bottom right':
    case 'to right bottom':
      return 135
    case 'to bottom left':
    case 'to left bottom':
      return 225
    case 'to top left':
    case 'to left top':
      return 315
    default: {
      const num = parseFloat(trimmed)
      return isNaN(num) ? 180 : num
    }
  }
}

/**
 * Splits comma-separated parts of CSS gradient, respecting parentheses (e.g. rgb(), rgba(), hsl()).
 */
function splitGradientArgs(content: string): string[] {
  const parts: string[] = []
  let depth = 0
  let current = ''

  for (let i = 0; i < content.length; i++) {
    const char = content[i]
    if (char === '(') depth++
    else if (char === ')') depth--

    if (char === ',' && depth === 0) {
      parts.push(current.trim())
      current = ''
    } else {
      current += char
    }
  }
  if (current.trim()) {
    parts.push(current.trim())
  }
  return parts
}

/**
 * Parses a CSS linear-gradient string such as:
 * `linear-gradient(140deg, #ff6432 12.8%, #ff0065 43.52%, #7b2eff 84.34%)`
 */
export function parseLinearGradient(css: string): ParsedGradient | null {
  const match = css.match(/^linear-gradient\s*\((.+)\)$/is)
  if (!match) return null

  const rawArgs = splitGradientArgs(match[1]!)
  if (rawArgs.length === 0) return null

  let angleDeg = 180
  let stopStartIndex = 0

  const firstArg = rawArgs[0]!.trim()
  if (
    firstArg.includes('deg') ||
    firstArg.includes('rad') ||
    firstArg.includes('turn') ||
    firstArg.startsWith('to ')
  ) {
    angleDeg = parseAngle(firstArg)
    stopStartIndex = 1
  }

  const rawStops = rawArgs.slice(stopStartIndex)
  if (rawStops.length === 0) return null

  const parsedStops: { color: string; position: number | null }[] = []

  for (const rawStop of rawStops) {
    // Matches: [color] [optional percent or number]
    // Color might be hex, rgb/rgba, hsl/hsla, or named color
    const stopTrimmed = rawStop.trim()
    const lastSpaceIdx = stopTrimmed.lastIndexOf(' ')
    if (lastSpaceIdx !== -1) {
      const possiblePos = stopTrimmed.slice(lastSpaceIdx + 1).trim()
      const possibleColor = stopTrimmed.slice(0, lastSpaceIdx).trim()
      if (possiblePos.endsWith('%')) {
        const pct = parseFloat(possiblePos) / 100
        parsedStops.push({ color: possibleColor, position: isNaN(pct) ? null : Math.max(0, Math.min(1, pct)) })
        continue
      }
    }
    parsedStops.push({ color: stopTrimmed, position: null })
  }

  // Assign evenly distributed positions for color stops with no explicit percentage
  const total = parsedStops.length
  if (total === 1) {
    return {
      angleDeg,
      stops: [{ color: parsedStops[0]!.color, position: 0 }, { color: parsedStops[0]!.color, position: 1 }],
    }
  }

  const resultStops: ColorStop[] = []
  for (let i = 0; i < total; i++) {
    const item = parsedStops[i]!
    let pos = item.position
    if (pos === null) {
      if (i === 0) pos = 0
      else if (i === total - 1) pos = 1
      else {
        // Find next stop with explicit position or end of stops
        let nextIdx = i + 1
        while (nextIdx < total - 1 && parsedStops[nextIdx]!.position === null) {
          nextIdx++
        }
        const prevIdx = i - 1
        const prevPos = resultStops[prevIdx]?.position ?? 0
        const nextPos =
          nextIdx < total && parsedStops[nextIdx]!.position !== null
            ? parsedStops[nextIdx]!.position!
            : 1
        const step = (nextPos - prevPos) / (nextIdx - prevIdx)
        pos = prevPos + step
      }
    }
    resultStops.push({ color: item.color, position: Math.max(0, Math.min(1, pos)) })
  }

  // Ensure stops are monotonically increasing
  for (let i = 1; i < resultStops.length; i++) {
    if (resultStops[i]!.position < resultStops[i - 1]!.position) {
      resultStops[i]!.position = resultStops[i - 1]!.position
    }
  }

  return { angleDeg, stops: resultStops }
}

/**
 * Draws a CSS linear-gradient string onto a 2D canvas context.
 */
export function drawLinearGradient(
  ctx: CanvasRenderingContext2D,
  cssGradient: string,
  width: number,
  height: number,
): void {
  const parsed = parseLinearGradient(cssGradient)
  if (!parsed || parsed.stops.length === 0) {
    ctx.fillStyle = '#E8EAED'
    ctx.fillRect(0, 0, width, height)
    return
  }

  // Convert CSS angle to radians.
  // CSS: 0deg = Up, 90deg = Right, 180deg = Down, 270deg = Left.
  // Standard math angle θ (0 = Right, 90 = Up): θ = 90° - angleDeg
  const rad = (parsed.angleDeg * Math.PI) / 180
  const sin = Math.sin(rad)
  const cos = Math.cos(rad)

  // Gradient line length according to CSS specification:
  // L = |w * sin(rad)| + |h * cos(rad)|
  const L = Math.abs(width * sin) + Math.abs(height * cos)

  const cx = width / 2
  const cy = height / 2

  // Vector in CSS gradient direction: dx = sin(rad), dy = -cos(rad)
  const dx = sin
  const dy = -cos

  const x0 = cx - (dx * L) / 2
  const y0 = cy - (dy * L) / 2
  const x1 = cx + (dx * L) / 2
  const y1 = cy + (dy * L) / 2

  const grad = ctx.createLinearGradient(x0, y0, x1, y1)
  for (const stop of parsed.stops) {
    try {
      grad.addColorStop(stop.position, stop.color)
    } catch {
      // Fallback if color string is unexpected
    }
  }

  ctx.fillStyle = grad
  ctx.fillRect(0, 0, width, height)
}
