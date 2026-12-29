// 👑 مركز إدارة VIP (من جهة الأعضاء): القطع المنشورة من قاعدة البيانات + اختيارات كل عضو
// - المستوى اللي ليه قطع في القاعدة (زي VIP1) بياخد كل شكله منها: لو تصنيف مالوش قطعة منشورة بيبان بالشكل العادي (من غير زخارف)
// - المستويات اللي مالهاش قطع لسه (VIP2–10) بتفضل بأشكالها القديمة زي ما هي
// - قبل ما القايمة توصل (أو لو السيرفر مش PocketBase) بنستخدم نسخة VIP1 اللي جوه التطبيق (نفس اللي في القاعدة)
import { useEffect, useSyncExternalStore } from 'react'
import { pb, live, PB_URL } from './pb/client.js'
import { VIP_SEED } from './vipItemsSeed.js'

const IS_PB = import.meta.env.VITE_BACKEND === 'pb'
const BASE = import.meta.env.BASE_URL
const VER = 'e2'

export const VIP_CATS = [
  ['frame', 'إطار الصورة'], ['badge', 'الشارة'], ['bubble', 'فقاعة الرسائل'], ['banner', 'بانر الاسم'],
  ['seat', 'كرسي المايك'], ['wave', 'هالة المايك'], ['entrance', 'تأثير الدخول'], ['upgrade', 'تأثير الترقية'],
  ['crown', 'التاج'], ['mic', 'المايك الملكي'], ['headphones', 'السماعات'], ['emblem', 'الشعار'],
  ['card', 'بطاقة العضوية'], ['cover', 'غلاف البروفايل'], ['info_frame', 'إطار بطاقة المعلومات'],
]
export const VIP_CAT_NAME = Object.fromEntries(VIP_CATS)
// القطع اللي بتتحط فوق صورة العضو أو جنب اسمه (أكتر من واحدة في نفس الوقت)
export const DECOR_CATS = ['crown', 'mic', 'headphones']
// أماكن الظهور
export const VIP_PLACES = [['profile', 'البروفايل'], ['seat', 'كرسي الغرفة'], ['chat', 'الشات'], ['card', 'بطاقة العضو'], ['room', 'الغرفة (دخلة)'], ['screen', 'الشاشة كلها'], ['vip', 'صفحة VIP'], ['composer', 'خانة الكتابة']]

let items = []
let byId = {}
let byKey = {}
let managed = new Set()
let ready = false
let started = false
const subs = new Set()
const emit = () => subs.forEach((f) => f())

function index(list) {
  const k = {}, id = {}, m = new Set()
  for (const it of list) {
    id[it.id] = it; m.add(it.level)
    ;(k[`${it.level}:${it.cat}`] ||= []).push(it)
  }
  for (const key in k) k[key].sort((a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0) || (a.sort || 0) - (b.sort || 0))
  items = list; byId = id; byKey = k; managed = m
}
index(VIP_SEED)

const norm = (r) => ({ id: r.id, level: r.level, cat: r.cat, name: r.name, isDefault: !!r.isDefault, sort: r.sort || 0, access: r.access, price: r.price || 0, days: r.days || 0, offer: r.offer || {}, media: r.media || {}, cfg: r.cfg || {}, updated: r.updated })
export function loadVipItems() {
  if (!IS_PB) return Promise.resolve()
  return pb.collection('vip_items').getFullList({ requestKey: null, sort: 'level,cat,sort' }).then((rows) => {
    index(rows.map(norm)); ready = true; emit()
  }).catch(() => { /* بنكمّل بالنسخة اللي جوه التطبيق */ })
}
function start() {
  if (started || !IS_PB) return
  started = true
  let soon = null
  loadVipItems()
  live('vip_items', '*', () => { clearTimeout(soon); soon = setTimeout(loadVipItems, 600) })
}
const subscribe = (f) => { start(); subs.add(f); return () => subs.delete(f) }
export const useVipItems = () => { useSyncExternalStore(subscribe, () => items, () => items); return items }
export const vipItemsReady = () => ready

// لينك الملف: «b:» من ملفات الموقع، «m:» مرفوع من اللوحة
export function mediaUrl(ref) {
  if (!ref) return ''
  if (ref.startsWith('b:')) return `${BASE}${ref.slice(2)}?v=${VER}`
  const m = /^m:([a-z0-9]{15})\/(.+)$/.exec(ref)
  return m ? `${PB_URL}/api/files/vip_media/${m[1]}/${m[2]}` : ''
}
// المستوى ده متدار من مركز الإدارة؟ (ليه قطع في القاعدة)
export const isManaged = (level) => (start(), managed.has(level))
export const itemById = (id) => byId[id] || null
export const itemsOf = (level, cat) => byKey[`${level}:${cat}`] || []

// ── اختيارات الأعضاء (الدخلة اللي مختارها، إلخ) ──
const prefs = {}        // uid → { sel, at }
const waiting = new Set()
let batch = null, prefLive = false
const prefSubs = new Set()
const prefEmit = () => prefSubs.forEach((f) => f())
function fetchPrefs() {
  const uids = [...waiting].slice(0, 40)
  uids.forEach((u) => waiting.delete(u))
  batch = waiting.size ? setTimeout(fetchPrefs, 30) : null
  if (!uids.length) return
  const filter = uids.map((u) => `uid=${JSON.stringify(u)}`).join(' || ')
  pb.collection('vip_prefs').getFullList({ filter, requestKey: null }).then((rows) => {
    const now = Date.now()
    for (const u of uids) prefs[u] = { sel: {}, at: now }
    for (const r of rows) prefs[r.uid] = { sel: r.sel || {}, at: now }
    prefEmit()
  }).catch(() => { for (const u of uids) prefs[u] = { sel: {}, at: Date.now() } })
}
function wantPrefs(uid) {
  if (!IS_PB || !uid) return
  if (!prefLive) {
    prefLive = true
    live('vip_prefs', '*', (ev) => { const r = ev.record; if (r?.uid) { prefs[r.uid] = { sel: ev.action === 'delete' ? {} : r.sel || {}, at: Date.now() }; prefEmit() } })
  }
  const p = prefs[uid]
  if (p && Date.now() - p.at < 5 * 60000) return
  if (!p) prefs[uid] = { sel: {}, at: Date.now() - 5 * 60000 + 3000 }
  waiting.add(uid)
  if (!batch) batch = setTimeout(fetchPrefs, 30)
}
export const prefsOf = (uid) => prefs[uid]?.sel || null
export function usePrefs(uid) {
  useSyncExternalStore((f) => { prefSubs.add(f); return () => prefSubs.delete(f) }, () => prefs[uid], () => undefined)
  useEffect(() => { wantPrefs(uid) }, [uid])
  return prefs[uid]?.sel || null
}
export const setMyPrefs = (uid, sel) => { prefs[uid] = { sel: sel || {}, at: Date.now() }; prefEmit() }
// بنستنى اختيار العضو (للدخلة) لحد ٧٠٠ مللي ثانية
export function prefsReady(uid, ms = 700) {
  wantPrefs(uid)
  return new Promise((res) => {
    const t0 = Date.now()
    const tick = () => { const p = prefs[uid]; if ((p && !waiting.has(uid) && !batch) || Date.now() - t0 > ms) res(prefsOf(uid)); else setTimeout(tick, 40) }
    tick()
  })
}

// الاختيار لسه صالح؟ (المدفوع بمدته، واللي مع العضوية لازم المستوى يكون كفاية)
const selOk = (s, level) => !!s?.id && (s.until > 0 ? s.until > Date.now() : s.acc !== 'included' || level >= (s.lv || 1))
// القطعة اللي تتعرض: اختيار العضو (لو صالح) → الافتراضية → أول واحدة
export function pickItem(level, cat, sel) {
  const s = sel?.[cat]
  if (s && selOk(s, level)) { const it = byId[s.id]; if (it && it.cat === cat) return it }
  const list = byKey[`${level}:${cat}`]
  return list?.[0] || null
}
export function useVipItem(level, cat, uid) {
  useVipItems()
  const sel = usePrefs(uid)
  return pickItem(level, cat, sel)
}
// الصورة المناسبة: متحركة أو ثابتة
export const itemArt = (it, motion = true) => (it ? mediaUrl(motion ? it.media.anim || it.media.still : it.media.still || it.media.anim) : '')
// القطعة بتظهر في المكان ده؟ (لو مفيش أماكن متحددة = في كل مكان)
export const showsIn = (it, place) => !!it && (!Array.isArray(it.cfg.places) || !it.cfg.places.length || it.cfg.places.includes(place))
export const speedOf = (it) => Math.min(3, Math.max(0.25, Number(it?.cfg?.speed) || 1))
export const volumeOf = (it, d = 60) => Math.min(100, Math.max(0, it?.cfg?.volume ?? d)) / 100

// السعر بعد الخصم (لو العرض شغال)
export function priceNow(it, now = Date.now()) {
  const o = it?.offer || {}
  if (o.pct >= 1 && o.pct <= 90 && !(o.from && now < o.from) && !(o.to && now > o.to)) return Math.max(1, Math.round(it.price * (100 - o.pct) / 100))
  return it?.price || 0
}

// ── ربط بأسامي ملفات الحزمة القديمة (royalArt) ──
const NAME_CAT = { round_avatar: 'frame', square_avatar: 'frame', badge: 'badge', message_bubble: 'bubble', name_banner: 'banner', mic_seat: 'seat', mic_wave: 'wave', entrance: 'entrance', upgrade: 'upgrade', emblem: 'emblem', membership_card: 'card', profile_cover: 'cover', info_frame: 'info_frame', crown: 'crown', royal_mic: 'mic', headphones: 'headphones', entry_bar: 'entrance' }
// null = المستوى مش متدار (استخدم الملف القديم)، '' = مفيش قطعة (اعرض الشكل العادي)
export function managedArt(level, name, motion) {
  if (!isManaged(level)) return null
  const cat = NAME_CAT[name]
  if (!cat) return null
  const it = itemsOf(level, cat)[0]
  if (!it) return ''
  if (name === 'entry_bar') return mediaUrl(it.media.bar)
  return itemArt(it, motion)
}
