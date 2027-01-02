// 👑 مركز إدارة VIP: نسخة VIP1 اللي جوه التطبيق لازم تكون زي اللي بتتسجل في القاعدة، والملفات موجودة
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { VIP_SEED_RAW } from '../src/vipItemsSeed.js'

const mig = readFileSync(new URL('../server/pb_migrations/1798950000_kemet_vip_center.js', import.meta.url), 'utf8')
const seedsSrc = mig.slice(mig.indexOf('  const B = (f) =>'), mig.indexOf('  const col = app.findCollectionByNameOrId("vip_items")'))
const fromMig = new Function(seedsSrc + '; return seeds')()

test('client seed matches migration seed', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(VIP_SEED_RAW)), JSON.parse(JSON.stringify(fromMig)))
})

test('every seeded media file exists in public/', () => {
  for (const s of VIP_SEED_RAW) for (const ref of Object.values(s.media)) {
    assert.ok(ref.startsWith('b:'), ref)
    assert.ok(existsSync(new URL('../public/' + ref.slice(2), import.meta.url)), ref)
  }
})

test('one default per category, two entrances (car + throne)', () => {
  const by = {}
  for (const s of VIP_SEED_RAW) (by[s.cat] ||= []).push(s)
  for (const [cat, list] of Object.entries(by)) assert.equal(list.filter((s) => s.isDefault !== false).length, 1, cat)
  assert.equal(by.entrance.length, 2)
  assert.ok(by.entrance.every((e) => e.media.video && e.media.packed && e.media.still && e.media.sound))
})

test('old VIP1 lion leftovers are gone from public', () => {
  for (const f of ['membership_card.webp', 'profile_cover.webp', 'info_frame.webp', 'm/membership_card.webp', 'm/profile_cover.webp']) assert.ok(!existsSync(new URL('../public/vip/royal/1/' + f, import.meta.url)), f)
})

test('exclusive gift seed files exist and gift draft has no price', () => {
  assert.ok(existsSync(new URL('../server/seed/vip1_exclusive_gift.mp4', import.meta.url)))
  const g = readFileSync(new URL('../server/pb_migrations/1798950100_kemet_vip1_gift_draft.js', import.meta.url), 'utf8')
  assert.match(g, /r\.set\("price", 0\)/)
  assert.match(g, /r\.set\("status", "draft"\)/)
})

// 🐉 VIP2 (التنين الزمردي)
import { VIP2_SEED_RAW } from '../src/vipItemsSeed.js'
const mig2 = readFileSync(new URL('../server/pb_migrations/1799100000_kemet_vip2_emerald.js', import.meta.url), 'utf8')
const fromMig2 = new Function(mig2.slice(mig2.indexOf('  const B = (f) =>'), mig2.indexOf('  const col = app.findCollectionByNameOrId("vip_items")')) + '; return seeds')()

test('VIP2: client seed matches migration seed, files exist, one default per category', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(VIP2_SEED_RAW)), JSON.parse(JSON.stringify(fromMig2)))
  const by = {}
  for (const s of VIP2_SEED_RAW) {
    (by[s.cat] ||= []).push(s)
    for (const ref of Object.values(s.media)) assert.ok(existsSync(new URL('../public/' + ref.slice(2), import.meta.url)), ref)
  }
  for (const [cat, list] of Object.entries(by)) assert.equal(list.filter((s) => s.isDefault !== false).length, 1, cat)
  assert.equal(by.entrance.length, 2)
})

test('VIP2: old cobra pack is archived out of public, VIP1 untouched, gift draft has no price', () => {
  for (const f of ['membership_card.webp', 'profile_cover.webp', 'info_frame.webp', 'm/membership_card.webp', 'm/profile_cover.webp']) assert.ok(!existsSync(new URL('../public/vip/royal/2/' + f, import.meta.url)), f)
  assert.ok(existsSync(new URL('../archive/vip2-emerald-cobra/round_avatar.webp', import.meta.url)))
  assert.ok(VIP_SEED_RAW.every((s) => Object.values(s.media).every((r) => r.startsWith('b:vip/royal/1/'))))
  const g = readFileSync(new URL('../server/pb_migrations/1799100100_kemet_vip2_gift_draft.js', import.meta.url), 'utf8')
  assert.match(g, /r\.set\("price", 0\)/); assert.match(g, /r\.set\("status", "draft"\)/); assert.match(g, /key: \[3, 8, 225\]/)
  assert.ok(existsSync(new URL('../server/seed/vip2_exclusive_gift.mp4', import.meta.url)))
})

// 🔥 VIP3 (العنقاء القرمزي)
import { VIP3_SEED_RAW, VIP_SEED } from '../src/vipItemsSeed.js'
const mig3 = readFileSync(new URL('../server/pb_migrations/1799100200_kemet_vip3_phoenix.js', import.meta.url), 'utf8')
const fromMig3 = new Function(mig3.slice(mig3.indexOf('  const B = (f) =>'), mig3.indexOf('  const col = app.findCollectionByNameOrId("vip_items")')) + '; return seeds')()

test('VIP3: client seed matches migration seed, files exist, one published default per category', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(VIP3_SEED_RAW)), JSON.parse(JSON.stringify(fromMig3)))
  assert.equal(VIP3_SEED_RAW.length, 14)
  const by = {}
  for (const s of VIP3_SEED_RAW) {
    (by[s.cat] ||= []).push(s)
    for (const ref of Object.values(s.media)) assert.ok(existsSync(new URL('../public/' + ref.slice(2), import.meta.url)), ref)
  }
  for (const [cat, list] of Object.entries(by)) assert.equal(list.filter((s) => s.isDefault !== false && !s.status).length, cat === 'wave' ? 0 : 1, cat)
  assert.equal(by.entrance.length, 2)
  // الهالة: إطار بديل مش افتراضي، ونسخة الموجة مسودة (مابتتركبش على الإطار الأساسي)
  assert.equal(by.frame.length, 2); assert.equal(by.frame[1].isDefault, false)
  assert.equal(by.wave[0].status, 'draft')
  assert.ok(!VIP_SEED.some((r) => r.level === 3 && r.cat === 'wave'))
})

test('VIP3: old frost-wolf pack archived, VIP1/VIP2 untouched, gift draft has no price', () => {
  for (const f of ['membership_card.webp', 'profile_cover.webp', 'info_frame.webp', 'm/membership_card.webp', 'm/profile_cover.webp']) assert.ok(!existsSync(new URL('../public/vip/royal/3/' + f, import.meta.url)), f)
  assert.ok(existsSync(new URL('../archive/vip3-frost-wolf/round_avatar.webp', import.meta.url)))
  assert.ok(VIP2_SEED_RAW.every((s) => Object.values(s.media).every((r) => r.startsWith('b:vip/royal/2/'))))
  assert.ok(VIP3_SEED_RAW.every((s) => Object.values(s.media).every((r) => r.startsWith('b:vip/royal/3/'))))
  const g = readFileSync(new URL('../server/pb_migrations/1799100300_kemet_vip3_gift_draft.js', import.meta.url), 'utf8')
  assert.match(g, /r\.set\("price", 0\)/); assert.match(g, /r\.set\("status", "draft"\)/); assert.match(g, /gid", "v_vip3phoenix"/); assert.match(g, /vip: 3 \}/)
  assert.ok(existsSync(new URL('../server/seed/vip3_exclusive_gift.mp4', import.meta.url)))
  assert.ok(existsSync(new URL('../server/seed/vip3_exclusive_gift.webp', import.meta.url)))
})
