import test from 'node:test'
import assert from 'node:assert/strict'
import { bubbleSpec, bubbleVars, PACK_BUBBLE, validateAsset, classifyLegacy, frameBox, BUBBLE_TESTS } from '../src/assetRegistry.js'

test('pack bubble: fixed corners leave a stretchable middle', () => {
  const s = bubbleSpec(PACK_BUBBLE)
  const [t, r, b, l] = s.slice
  assert.ok(t + b < 1 && l + r < 1)
  assert.equal(validateAsset({ type: 'chat_bubble', format: 'webp', px: [640, 240], bytes: 20000, ...s }).length, 0)
})

test('legacy bubble fallback stays inside the image', () => {
  for (const t of [[0.3, 0.3, 0.57, 0.4], [0, 0, 1, 1], [0.1, 0.05, 0.8, 0.9], undefined]) {
    const s = bubbleSpec({ w: 3, h: 1, t })
    assert.ok(s.slice.every((v) => v >= 0 && v < 1), JSON.stringify(s.slice))
    assert.ok(s.slice[0] + s.slice[2] < 1)
  }
})

test('bubble vars: corner sizes do not depend on message length', () => {
  const v = bubbleVars('x.webp', bubbleSpec(PACK_BUBBLE))
  assert.equal(typeof v['--kb-l'], 'number')
  assert.ok(!Object.keys(v).some((k) => k.includes('bh')))
})

test('validator rejects broken assets', () => {
  assert.ok(validateAsset({ type: 'chat_bubble', format: 'svg', px: [0, 0], slice: [0.6, 0.5, 0.5, 0.6] }).length >= 3)
  assert.ok(validateAsset({ type: 'nope', format: 'png', px: [10, 10] }).includes('نوع الأصل مش معروف'))
  assert.ok(validateAsset({ type: 'avatar_frame', format: 'png', px: [9000, 10] }).length === 1)
  assert.ok(validateAsset({ type: 'avatar_frame', format: 'webp', px: [360, 360], bytes: 9e6 }).includes('الملف تقيل أوي'))
})

test('legacy classification', () => {
  assert.equal(classifyLegacy({}), 'missing')
  assert.equal(classifyLegacy({ path: 'a', format: 'png' }), 'unsupported')
  assert.equal(classifyLegacy({ path: 'a', px: [1, 1], type: 'x' }), 'needs_metadata')
  assert.equal(classifyLegacy({ path: 'a', px: [1, 1], type: 'chat_bubble' }), 'needs_layer_split')
  assert.equal(classifyLegacy({ path: 'a', px: [1, 1], type: 'avatar_frame' }), 'compatible')
})

test('frame box keeps aspect ratio and centers the opening on the photo', () => {
  const f = frameBox([0.2, 0.2, 0.6, 0.6], 1)
  assert.equal(f.w, f.h)
  assert.ok(Math.abs(f.left + (0.2 + 0.3) * f.w - 0.5) < 1e-9)
})

test('message test set covers 1 line to 20 lines and a long word', () => {
  const m = Object.fromEntries(BUBBLE_TESTS)
  assert.equal(m.twenty.split('\n').length, 20)
  assert.ok(!/\s/.test(m.long))
})
