/**
 * Session persistence for the four-view studio, backed by IndexedDB.
 * Screenshots are stored as Blobs (no base64 overhead); the rest of the
 * state is structured-cloned as-is. A refresh restores screenshots, text,
 * framing, pose and background instead of starting from zero.
 *
 * Persistence is best-effort: every entry point swallows errors so a
 * private-mode browser or a full quota degrades to "no memory", never to
 * a broken studio.
 */
import type { AppStorePresetId } from '../export/cropFrame.ts'
import type { TextItem } from '../text/layer.ts'
import type { SavedViewPose } from './storage.ts'
import type { DualLayout } from './slots.ts'

const DB_NAME = 'phonorama'
const DB_VERSION = 1
const STORE = 'kv'
const SESSION_KEY = 'studio.session.v1'

export type PersistedSlot = {
  id: string
  name: string
  sourceBlob: Blob | null
  sourceName: string
  sourceDetail: string
  phoneCount?: 1 | 2
  dualLayout?: DualLayout
  dualScale?: number
  dualSpacing?: number
  sourceBlob2?: Blob | null
  sourceName2?: string
  sourceDetail2?: string
  pose: SavedViewPose
  presetId: AppStorePresetId
  cropOffset: { x: number; y: number }
  textItems: TextItem[]
}

export type PersistedSession = {
  version: 1
  activeId: string
  slots: PersistedSlot[]
  bgId: string
  bgImageBlob: Blob | null
  bgImageName: string
  backgroundMode?: 'source-blur' | 'solid' | 'gradient' | 'image' | 'custom'
  backgroundBlur?: number
  bgGradient?: string
  bgPresetId?: string
  bgPresetUrl?: string
}

/** Reused connection so a pagehide flush only needs one transaction. */
let dbPromise: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'))
      return
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => {
      dbPromise = null
      reject(req.error ?? new Error('IndexedDB open failed'))
    }
  })
  return dbPromise
}

function withStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        // The connection stays open for the session; transactions commit on
        // their own, which is what lets a pagehide flush survive teardown.
        const tx = db.transaction(STORE, mode)
        const req = run(tx.objectStore(STORE))
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'))
      }),
  )
}

/** Read a blob back from a blob: URL (object URLs support fetch). */
export async function fetchBlob(url: string): Promise<Blob | null> {
  try {
    return await (await fetch(url)).blob()
  } catch {
    return null
  }
}

export async function saveSession(session: PersistedSession): Promise<void> {
  try {
    console.log('[persist] save start, view3=' + (session.slots[2]?.name ?? '?'))
    await withStore('readwrite', (store) => store.put(session, SESSION_KEY))
    console.log('[persist] save done')
  } catch (err) {
    console.log('[persist] save failed: ' + String(err))
    /* best-effort */
  }
}

export async function loadSession(): Promise<PersistedSession | null> {
  try {
    const raw = await withStore<PersistedSession | undefined>(
      'readonly',
      (store) => store.get(SESSION_KEY) as IDBRequest<PersistedSession | undefined>,
    )
    if (!raw || raw.version !== 1 || !Array.isArray(raw.slots)) return null
    return raw
  } catch {
    return null
  }
}

export async function clearSession(): Promise<void> {
  try {
    await withStore('readwrite', (store) => store.delete(SESSION_KEY))
  } catch {
    /* best-effort */
  }
}
