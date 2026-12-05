import type * as THREE from 'three'
import { DEFAULT_PRESET_ID, type AppStorePresetId } from '../export/cropFrame.ts'
import type { TextItem } from '../text/layer.ts'
import { DEFAULT_POSE } from '../phone/StudioScene'
import type { SavedViewPose } from './storage.ts'

/** Fixed working set: six views match an App Store screenshot story. */
export const MAX_SLOTS = 6

export type SourceRef = {
  /** Blob URL for imported images, or the bundled sample path. */
  url: string
  name: string
  detail: string
  imported: boolean
}

export const SAMPLE_SOURCE: SourceRef = {
  url: '/sample-screen.png',
  name: '示例截图',
  detail: '导入你自己的界面',
  imported: false,
}

export type DualLayout =
  | 'side-by-side'
  | 'staggered'
  | 'overlap'
  | 'tilted'
  | 'parallel'
  | 'perspective'

/**
 * One of the views. Holds phone configuration (single or dual), media, framing and text.
 */
export type ViewSlot = {
  id: string
  name: string
  /** Screen texture owned by this slot for Phone 1; null means "still on sample". */
  texture: THREE.Texture | null
  source: SourceRef
  /** Number of phones rendered in this slot (1 or 2). */
  phoneCount?: 1 | 2
  /** Dual phone spatial arrangement. */
  dualLayout?: DualLayout
  /** Scale factor for the phones (adjusts background padding & breathing room). */
  dualScale?: number
  /** Spacing multiplier between the two phones. */
  dualSpacing?: number
  /** Screen texture for Phone 2; null shows empty/placeholder upload screen. */
  texture2?: THREE.Texture | null
  source2?: SourceRef | null
  pose: SavedViewPose
  presetId: AppStorePresetId
  cropOffset: { x: number; y: number }
  textItems: TextItem[]
  /** Small JPEG data URL captured when leaving the slot, for the picker. */
  thumbnail: string | null
}

export function createInitialSlots(): ViewSlot[] {
  return Array.from({ length: MAX_SLOTS }, (_, index) => ({
    id: `slot-${index + 1}`,
    name: `视图 ${index + 1}`,
    texture: null,
    source: { ...SAMPLE_SOURCE },
    phoneCount: 1,
    dualLayout: 'side-by-side',
    dualScale: 1.0,
    dualSpacing: 1.0,
    texture2: null,
    source2: null,
    pose: {
      rotation: { ...DEFAULT_POSE.rotation },
      distance: DEFAULT_POSE.distance,
      pan: { ...DEFAULT_POSE.pan },
    },
    presetId: DEFAULT_PRESET_ID,
    cropOffset: { x: 0, y: 0 },
    textItems: [],
    thumbnail: null,
  }))
}

/** `1 · 正面微倾.png` — index keeps the App Store order obvious on disk. */
export function slotFileName(slot: ViewSlot, index: number, size: string) {
  const safe = slot.name.replace(/[\\/:*?"<>|]/g, '').trim() || `视图 ${index + 1}`
  return `phonorama-${index + 1}-${safe}-${size}.png`
}
