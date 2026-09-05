import test from 'node:test'
import assert from 'node:assert/strict'
import { APP_STORE_PRESETS, computeCropRect, cropOptionsForWidth, resolveCropRect } from '../src/export/cropFrame.ts'

for (const [width, height] of [[1232, 468], [1392, 648], [374, 600], [304, 300], [640, 180]]) {
  for (const preset of APP_STORE_PRESETS) {
    test(`centered ${preset.shortLabel} composition in ${width}x${height}`, () => {
      const aspect = preset.width / preset.height
      const options = cropOptionsForWidth(width, aspect)
      const base = computeCropRect(width, height, options)
      assert.ok(Math.abs(base.x + base.width / 2 - width / 2) < 0.001)
      assert.ok(Math.abs(base.width / base.height - aspect) < 0.001)
      for (const offset of [{ x: 0, y: 0 }, { x: 10000, y: 10000 }, { x: -10000, y: -10000 }]) {
        const frame = resolveCropRect(width, height, offset, options)
        assert.ok(frame.x >= 0 && frame.y >= 0)
        assert.ok(frame.x + frame.width <= width)
        assert.ok(frame.y + frame.height + 36 <= height, 'outside drag handle remains reachable')
      }
    })
  }
}
