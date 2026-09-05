import { DEFAULT_FONT_ID, fontSpec, fontStack, getFont } from './fonts'

export type TextAlign = 'left' | 'center' | 'right'

export type TextItem = {
  id: string
  text: string
  fontId: string
  weight: number
  /**
   * Font size as a fraction of stage height — keeps text visually identical
   * when the window is resized or exported at another resolution.
   */
  sizeRatio: number
  /** Line height multiplier. */
  lineHeight: number
  /** Letter spacing in em. */
  letterSpacing: number
  color: string
  align: TextAlign
  /** Anchor position, normalized to the stage size (0–1). */
  x: number
  y: number
}

export const COLOR_PRESETS = [
  { label: '墨黑', value: '#302E2B' },
  { label: '纯白', value: '#FFFFFF' },
  { label: '砖红', value: '#A75040' },
  { label: '靛蓝', value: '#3D5A80' },
  { label: '松绿', value: '#5B7F5E' },
  { label: '琥珀', value: '#D79A2B' },
]

export const ALIGN_OPTIONS: { value: TextAlign; label: string }[] = [
  { value: 'left', label: '左对齐' },
  { value: 'center', label: '居中' },
  { value: 'right', label: '右对齐' },
]

export const SIZE_RANGE = { min: 0.007, max: 0.3, step: 0.001 }
export const TRACKING_RANGE = { min: -0.05, max: 0.4, step: 0.005 }
export const LINE_HEIGHT_RANGE = { min: 0.9, max: 2, step: 0.05 }

let counter = 0

export function createTextItem(patch: Partial<TextItem> = {}): TextItem {
  counter += 1
  return {
    id: `text-${Date.now().toString(36)}-${counter}`,
    text: '你的标题',
    fontId: DEFAULT_FONT_ID,
    weight: 700,
    sizeRatio: 0.06,
    lineHeight: 1.25,
    letterSpacing: 0,
    color: '#302E2B',
    align: 'center',
    x: 0.5,
    y: 0.08,
    ...patch,
  }
}

/** Keep the anchor inside a sane range so text can never be dragged away. */
export function clampPosition(x: number, y: number) {
  return {
    x: Math.min(1.5, Math.max(-0.5, x)),
    y: Math.min(1.5, Math.max(-0.5, y)),
  }
}

export type PaintOptions = {
  /** Stage size in CSS pixels (what the preview overlay is laid out against). */
  viewW: number
  viewH: number
  /** Output pixels per stage pixel. */
  scale: number
  /** Stage-space origin of the output canvas (crop offset). */
  originX: number
  originY: number
}

export function textItemToOutput(item: TextItem, o: PaintOptions) {
  return {
    x: (item.x * o.viewW - o.originX) * o.scale,
    y: (item.y * o.viewH - o.originY) * o.scale,
    fontSize: Math.max(1, item.sizeRatio * o.viewH * o.scale),
  }
}

/**
 * Paint the text layer onto an export canvas. Mirrors the DOM preview exactly:
 * same metrics, same anchor semantics (y = top of the first line).
 */
export function paintTextLayer(
  ctx: CanvasRenderingContext2D,
  items: TextItem[],
  o: PaintOptions,
) {
  if (items.length === 0) return
  const supportsTracking = 'letterSpacing' in ctx

  for (const item of items) {
    if (!item.text.trim()) continue
    const font = getFont(item.fontId)
    const { x, y, fontSize } = textItemToOutput(item, o)
    const tracking = item.letterSpacing * fontSize
    const lines = item.text.split('\n')

    ctx.save()
    ctx.font = `${item.weight} ${fontSize}px ${fontStack(font.family)}`
    ctx.fillStyle = item.color
    // Alphabetic baseline placed exactly where CSS lays it out, so the export
    // matches the DOM preview: half-leading = (lineHeight - (ascent + descent)) / 2.
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'

    const metrics = ctx.measureText('Hg')
    const ascent = Number.isFinite(metrics.fontBoundingBoxAscent)
      ? metrics.fontBoundingBoxAscent
      : fontSize * 0.88
    const descent = Number.isFinite(metrics.fontBoundingBoxDescent)
      ? metrics.fontBoundingBoxDescent
      : fontSize * 0.12
    const firstBaseline =
      y + (item.lineHeight * fontSize + ascent - descent) / 2

    if (supportsTracking) ctx.letterSpacing = `${tracking}px`

    for (let i = 0; i < lines.length; i++) {
      const baseline = firstBaseline + i * fontSize * item.lineHeight
      if (supportsTracking || tracking === 0) {
        ctx.textAlign = item.align
        ctx.fillText(lines[i], x, baseline)
      } else {
        drawTrackedLine(ctx, lines[i], x, baseline, tracking, item.align)
      }
    }

    if (supportsTracking) ctx.letterSpacing = '0px'
    ctx.restore()
  }
}

/** Fallback for browsers without `ctx.letterSpacing`: measure and step manually. */
function drawTrackedLine(
  ctx: CanvasRenderingContext2D,
  line: string,
  x: number,
  y: number,
  tracking: number,
  align: TextAlign,
) {
  const chars = Array.from(line)
  const widths = chars.map((c) => ctx.measureText(c).width)
  const total =
    widths.reduce((sum, w) => sum + w, 0) + tracking * Math.max(0, chars.length - 1)

  let cursor = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], cursor, y)
    cursor += widths[i] + tracking
  }
}

/**
 * Make sure every face used by the layer is resident before we rasterize.
 * CJK families are served as unicode-range slices, so the actual glyph text
 * must be passed or only the slice containing a space would load.
 */
export async function ensureTextFonts(items: TextItem[]): Promise<boolean> {
  if (typeof document === 'undefined' || !document.fonts) return true

  const specs = new Map<string, { spec: string; text: string }>()
  for (const item of items) {
    if (!item.text.trim()) continue
    const family = getFont(item.fontId).family
    const key = `${family}|${item.weight}`
    if (specs.has(key)) {
      specs.get(key)!.text += item.text
    } else {
      specs.set(key, { spec: fontSpec(family, item.weight), text: item.text })
    }
  }

  await Promise.all(
    [...specs.values()].map(({ spec, text }) =>
      document.fonts.load(spec, text).catch(() => undefined),
    ),
  )

  return [...specs.values()].every(({ spec, text }) => document.fonts.check(spec, text))
}
