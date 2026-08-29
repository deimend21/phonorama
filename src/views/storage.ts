export type SavedViewPose = {
  rotation: { x: number; y: number; z: number }
  distance: number
  pan: { x: number; y: number }
}

export type SavedView = SavedViewPose & {
  id: string
  name: string
  createdAt: number
}

const STORAGE_KEY = 'phonorama.savedViews.v1'
export const MAX_SAVED_VIEWS = 20

function isPose(v: unknown): v is SavedViewPose {
  if (!v || typeof v !== 'object') return false
  const o = v as Record<string, unknown>
  const r = o.rotation as Record<string, unknown> | undefined
  const p = o.pan as Record<string, unknown> | undefined
  return (
    !!r &&
    typeof r.x === 'number' &&
    typeof r.y === 'number' &&
    typeof r.z === 'number' &&
    typeof o.distance === 'number' &&
    !!p &&
    typeof p.x === 'number' &&
    typeof p.y === 'number'
  )
}

export function loadSavedViews(): SavedView[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (item): item is SavedView =>
          !!item &&
          typeof item === 'object' &&
          typeof (item as SavedView).id === 'string' &&
          typeof (item as SavedView).name === 'string' &&
          typeof (item as SavedView).createdAt === 'number' &&
          isPose(item),
      )
      .slice(0, MAX_SAVED_VIEWS)
  } catch {
    return []
  }
}

export function persistSavedViews(views: SavedView[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(views.slice(0, MAX_SAVED_VIEWS)))
}

export function createSavedView(name: string, pose: SavedViewPose): SavedView {
  return {
    id: `view-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: name.trim() || `视角 ${Date.now().toString().slice(-4)}`,
    createdAt: Date.now(),
    rotation: { ...pose.rotation },
    distance: pose.distance,
    pan: { ...pose.pan },
  }
}
