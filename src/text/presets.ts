import { createTextItem, type TextItem } from './layer'
import { DEFAULT_FONT_ID, FONTS } from './fonts'

/**
 * A named snapshot of the whole text arrangement — every item's font, weight,
 * size, color, alignment, spacing and position — so a layout can be reapplied
 * with one click in a later session.
 */
export type TextPreset = {
  id: string
  name: string
  createdAt: number
  /** Item snapshots without ids; fresh ids are minted on apply. */
  items: Omit<TextItem, 'id'>[]
}

const STORAGE_KEY = 'phonorama.textPresets.v1'
export const MAX_TEXT_PRESETS = 20

function isValidItem(value: unknown): value is Omit<TextItem, 'id'> {
  if (!value || typeof value !== 'object') return false
  const o = value as Record<string, unknown>
  return (
    typeof o.text === 'string' &&
    typeof o.fontId === 'string' &&
    typeof o.weight === 'number' &&
    typeof o.sizeRatio === 'number' &&
    typeof o.lineHeight === 'number' &&
    typeof o.letterSpacing === 'number' &&
    typeof o.color === 'string' &&
    (o.align === 'left' || o.align === 'center' || o.align === 'right') &&
    typeof o.x === 'number' &&
    typeof o.y === 'number'
  )
}

export function loadTextPresets(): TextPreset[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (p): p is TextPreset =>
          !!p &&
          typeof p === 'object' &&
          typeof (p as TextPreset).id === 'string' &&
          typeof (p as TextPreset).name === 'string' &&
          typeof (p as TextPreset).createdAt === 'number' &&
          Array.isArray((p as TextPreset).items) &&
          (p as TextPreset).items.every(isValidItem),
      )
      .slice(0, MAX_TEXT_PRESETS)
  } catch {
    return []
  }
}

export function persistTextPresets(presets: TextPreset[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(presets.slice(0, MAX_TEXT_PRESETS)))
}

export function createTextPreset(name: string, items: TextItem[]): TextPreset {
  return {
    id: `style-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    name: name.trim() || `样式 ${Date.now().toString().slice(-4)}`,
    createdAt: Date.now(),
    items: items.map(({ id: _id, ...snapshot }) => ({ ...snapshot })),
  }
}

/** Instantiate a preset as live items: fresh ids, unknown fonts mapped back to the default. */
export function presetToItems(preset: TextPreset): TextItem[] {
  return preset.items.map((snapshot) => {
    const fontId = FONTS.some((f) => f.id === snapshot.fontId)
      ? snapshot.fontId
      : DEFAULT_FONT_ID
    return createTextItem({ ...snapshot, fontId })
  })
}
