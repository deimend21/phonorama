import assert from 'node:assert/strict'
import test from 'node:test'
import { parseLinearGradient, parseAngle } from '../src/backgrounds/gradient.ts'
import {
  ALL_BACKGROUND_PRESETS,
  BACKGROUND_CATEGORIES,
  SOLID_PRESETS,
  GRADIENT_PRESETS,
  GLASS_PRESETS,
  COSMIC_PRESETS,
  MYSTIC_PRESETS,
  DESKTOP_PRESETS,
  ABSTRACT_PRESETS,
  EARTH_PRESETS,
  TEXTURE_PRESETS,
} from '../src/backgrounds/presets.ts'

test('parseAngle parses degrees, radians, keywords', () => {
  assert.equal(parseAngle('140deg'), 140)
  assert.equal(parseAngle('-45deg'), -45)
  assert.equal(parseAngle('to top'), 0)
  assert.equal(parseAngle('to right'), 90)
  assert.equal(parseAngle('to bottom'), 180)
  assert.equal(parseAngle('to left'), 270)
  assert.equal(parseAngle('to bottom right'), 135)
})

test('parseLinearGradient parses angle and stops', () => {
  const g1 = parseLinearGradient('linear-gradient(140deg, #ff6432 12.8%, #ff0065 43.52%, #7b2eff 84.34%)')
  assert.ok(g1)
  assert.equal(g1.angleDeg, 140)
  assert.equal(g1.stops.length, 3)
  assert.equal(g1.stops[0].color, '#ff6432')
  assert.ok(Math.abs(g1.stops[0].position - 0.128) < 1e-4)
  assert.equal(g1.stops[1].color, '#ff0065')
  assert.ok(Math.abs(g1.stops[1].position - 0.4352) < 1e-4)
  assert.equal(g1.stops[2].color, '#7b2eff')
  assert.ok(Math.abs(g1.stops[2].position - 0.8434) < 1e-4)
})

test('parseLinearGradient handles comma inside rgba/hsl and evenly spaced stops', () => {
  const g2 = parseLinearGradient('linear-gradient(135deg, rgba(255, 0, 0, 0.5), #00ff00, rgb(0, 0, 255))')
  assert.ok(g2)
  assert.equal(g2.angleDeg, 135)
  assert.equal(g2.stops.length, 3)
  assert.equal(g2.stops[0].color, 'rgba(255, 0, 0, 0.5)')
  assert.equal(g2.stops[0].position, 0)
  assert.equal(g2.stops[1].color, '#00ff00')
  assert.ok(Math.abs(g2.stops[1].position - 0.5) < 1e-4)
  assert.equal(g2.stops[2].color, 'rgb(0, 0, 255)')
  assert.equal(g2.stops[2].position, 1)
})

test('background presets integrity', () => {
  assert.ok(ALL_BACKGROUND_PRESETS.length > 50, `Expected >50 presets, got ${ALL_BACKGROUND_PRESETS.length}`)
  const ids = new Set()
  for (const preset of ALL_BACKGROUND_PRESETS) {
    assert.ok(preset.id, 'Preset must have id')
    assert.ok(preset.name, 'Preset must have name')
    assert.ok(!ids.has(preset.id), `Duplicate preset id: ${preset.id}`)
    ids.add(preset.id)

    if (preset.type === 'solid') {
      assert.match(preset.value, /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, `Invalid hex: ${preset.value}`)
    } else if (preset.type === 'gradient') {
      assert.ok(preset.value.startsWith('linear-gradient'), `Invalid gradient: ${preset.value}`)
      const parsed = parseLinearGradient(preset.value)
      assert.ok(parsed, `Gradient failed to parse: ${preset.value}`)
      assert.ok(parsed.stops.length >= 2, `Gradient needs at least 2 stops: ${preset.value}`)
    } else if (preset.type === 'image') {
      assert.ok(preset.value.startsWith('http'), `Invalid image URL: ${preset.value}`)
    }
  }

  // Check category coverage
  const categories = new Set(BACKGROUND_CATEGORIES.map((c) => c.id))
  for (const preset of ALL_BACKGROUND_PRESETS) {
    assert.ok(categories.has(preset.category), `Unknown category: ${preset.category}`)
  }
})
