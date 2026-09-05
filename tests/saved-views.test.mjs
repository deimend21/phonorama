import test from 'node:test'
import assert from 'node:assert/strict'
import { createSavedView, loadSavedViews, persistSavedViews } from '../src/views/storage.ts'
import { cropOptionsForWidth, getPreset, resolveCropRect } from '../src/export/cropFrame.ts'

const pose = { rotation: { x: -0.28, y: 0.52, z: 0 }, distance: 3.8, pan: { x: 0.1, y: -0.1 } }
const crop = { presetId: 'iphone-1242x2688', offset: { x: 84, y: -24 } }

function withStorage(run) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const data = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, String(value)) },
  })
  try { run(data) } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else delete globalThis.localStorage
  }
}

test('saved crop includes frame size and independent position snapshot', () => {
  const input = structuredClone(crop)
  const view = createSavedView('偏右构图', pose, input)
  assert.deepEqual(view.crop, crop)
  input.offset.x = 999
  assert.equal(view.crop.offset.x, 84)
  assert.deepEqual(view.rotation, pose.rotation)
})

test('crop survives storage round trip and restores the same visible rectangle', () => withStorage(() => {
  const view = createSavedView('偏右构图', pose, crop)
  persistSavedViews([view])
  const [restored] = loadSavedViews()
  assert.deepEqual(restored, view)
  const preset = getPreset(restored.crop.presetId)
  const options = cropOptionsForWidth(1232, preset.width / preset.height)
  assert.deepEqual(
    resolveCropRect(1232, 468, restored.crop.offset, options),
    resolveCropRect(1232, 468, crop.offset, options),
  )
}))

test('legacy pose-only views remain readable without an invented crop position', () => withStorage(() => {
  const legacy = createSavedView('旧视角', pose)
  persistSavedViews([legacy])
  assert.deepEqual(loadSavedViews(), [legacy])
  assert.equal(loadSavedViews()[0].crop, undefined)
}))

test('invalid optional crop is ignored without losing the saved pose', () => withStorage((data) => {
  const view = createSavedView('旧视角', pose)
  for (const invalid of [null, {}, { ...crop, presetId: 'unknown' }, { ...crop, offset: { x: '84', y: 0 } }]) {
    data.set('phonorama.savedViews.v1', JSON.stringify([{ ...view, crop: invalid }]))
    assert.deepEqual(loadSavedViews(), [view])
  }
}))

test('non-finite crop positions are not persisted by the snapshot creator', () => {
  for (const x of [NaN, Infinity, -Infinity]) {
    assert.equal(createSavedView('invalid', pose, { ...crop, offset: { x, y: 0 } }).crop, undefined)
  }
})

test('restoring a frame into a smaller viewport keeps the frame and handle reachable', () => {
  const view = createSavedView('大屏构图', pose, { ...crop, offset: { x: 480, y: 100 } })
  const preset = getPreset(view.crop.presetId)
  const options = cropOptionsForWidth(304, preset.width / preset.height)
  const frame = resolveCropRect(304, 300, view.crop.offset, options)
  assert.ok(frame.x >= 0 && frame.x + frame.width <= 304)
  assert.ok(frame.y >= 0 && frame.y + frame.height + 36 <= 300)
})
