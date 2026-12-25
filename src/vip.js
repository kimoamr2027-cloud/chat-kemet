// VIP كيمت: ٦ مستويات (+ VIP7 وVIP8 مقفولين لحد ما الإدارة تفتحهم) بتتشرى بالكوينز لمدة ٣٠ يوم (الأسعار الحقيقية على السيرفر: server/pb_hooks/viplib.js)
// كل التطبيق بيقرا قايمة واحدة بس (الـ VIP الشغالين) علشان يفضل خفيف
import { useSyncExternalStore } from 'react'
import { pb, live } from './pb/client.js'
import { royalKit, royalArt } from './vipRoyalKits.js'

export const VIP_KIT_INFO = [
  { name: 'البجعة الملكية', folder: 'swan', icon: '🦢' },
  { name: 'الطاووس اللؤلؤي', folder: 'peacock', icon: '🦚' },
  { name: 'الذئب البنفسجي', folder: 'wolf', icon: '🐺' },
  { name: 'التنين المائي', folder: 'dragon', icon: '🐉' },
  { name: 'العنقاء الذهبية', folder: 'phoenix', icon: '🔥' },
  { name: 'التنين الأحمر', folder: 'dragon-red', icon: '🐲' },
  // VIP7 وVIP8: رسوماتهم بترفعها الإدارة من «استوديو VIP» — ولحد ما تترفع بيستخدموا رسومات VIP6
  { name: 'فرعون الشمس', folder: 'dragon-red', icon: '☀️' },
  { name: 'حورس الأبدي', folder: 'dragon-red', icon: '🦅' },
]

export const VIP_LEVELS = [
  { level: 1, price: 1000, c: '#B8763A', c2: '#F0B47A', c3: '#9A5A1E', d1: '#2A1608', d2: '#4A2A10' },
  { level: 2, price: 2000, c: '#9AA6B8', c2: '#E8EEF6', c3: '#5E6F88', d1: '#161B24', d2: '#2A3240' },
  { level: 3, price: 3500, c: '#D4A23C', c2: '#FFE08A', c3: '#B07A12', d1: '#2A1A04', d2: '#4A3009' },
  { level: 4, price: 5000, c: '#2FA88A', c2: '#9BF0D6', c3: '#147A60', d1: '#06231C', d2: '#0E3F33' },
  { level: 5, price: 8000, c: '#3D6BFF', c2: '#B9CCFF', c3: '#2447C8', d1: '#0A1440', d2: '#182A78' },
  { level: 6, price: 12000, c: '#E5392F', c2: '#FFD27A', c3: '#B0201A', d1: '#2A0606', d2: '#5A1010' },
  { level: 7, price: 18000, c: '#F5C542', c2: '#FFF3B0', c3: '#C98A0B', d1: '#241A02', d2: '#4A3604', extra: true },
  { level: 8, price: 25000, c: '#B57BFF', c2: '#F0E0FF', c3: '#7A3FD6', d1: '#1A0A33', d2: '#341466', extra: true },
].map((tier, index) => {
  const royal = royalKit(tier.level)
  const kit = royal ? { name: royal.name, folder: VIP_KIT_INFO[index].folder, icon: ['🦁', '🐍', '🐺', '🔥', '🦅', '🐉', '☀️', '🦅'][index] } : VIP_KIT_INFO[index]
  const badge = royal ? royalArt(tier.level, 'badge') : `${import.meta.env.BASE_URL}vip/${kit.folder}/badge.webp`
  const o = { ...tier, ...kit, perk: 'شارة وإطارات للبروفايل والروم والدردشة، وكرسي مايك وشريط دخول' }
  // الشارة: لو الأدمن نشر شارة جديدة للمستوى ده من اللوحة بتتعرض هي
  const cur = () => (royal ? royalArt(tier.level, 'badge') : badge)
  Object.defineProperty(o, 'badge', { get: cur, enumerable: true })
  Object.defineProperty(o, 'badgeL', { get: cur, enumerable: true })
  return o
})
export const vipInfo = (lv) => VIP_LEVELS[lv - 1] || null
// ستايل الألوان بتاعة المستوى (CSS variables)
export const vipVars = (lv) => { const v = vipInfo(lv); return v ? { '--vc': v.c, '--vc2': v.c2, '--vc3': v.c3, '--vd1': v.d1, '--vd2': v.d2 } : undefined }

const IS_PB = import.meta.env.VITE_BACKEND === 'pb'
const EMPTY = {}
let state = EMPTY
let started = false
const subs = new Set()
const emit = (s) => { state = s; subs.forEach((f) => f()) }

function start() {
  if (started || !IS_PB) return
  started = true
  let soon = null
  const load = async () => {
    try {
      const list = await pb.collection('vips').getFullList({ filter: `until > ${Date.now()}`, fields: 'id,level,until,hiddenPieces,owned', batch: 500 })
      emit(Object.fromEntries(list.map((x) => [x.id, { level: x.level, until: x.until, hiddenPieces: x.hiddenPieces, owned: x.owned || {} }])))
    } catch { started = false }
  }
  load()
  live('vips', '*', () => { clearTimeout(soon); soon = setTimeout(load, 800) })
}
function subscribe(f) {
  start()
  subs.add(f)
  return () => subs.delete(f)
}
export function useVips() {
  return useSyncExternalStore(subscribe, () => state, () => EMPTY)
}
// مستوى العضو دلوقتي (٠ = مش VIP)
export const vipLevelOf = (all, uid) => { const v = uid && all[uid]; return v && v.until > Date.now() ? v.level : 0 }
export function useVip(uid) {
  const all = useVips()
  return vipLevelOf(all, uid)
}
export const VIP_PIECES = ['badge', 'seat', 'round', 'square', 'message', 'entry', 'emblem', 'theme']
export function vipPieceOn(all, uid, piece) {
  const bit = VIP_PIECES.indexOf(piece)
  return bit >= 0 && vipLevelOf(all, uid) > 0 && !(all[uid].hiddenPieces & (1 << bit))
}
export async function setVipPiece(uid, level, piece, enabled) {
  const result = await pb.send('/api/kemet/vip/pieces', { method: 'POST', body: { level, piece, enabled } })
  if (vipLevelOf(state, uid) === level) {
    emit({ ...state, [uid]: { ...state[uid], hiddenPieces: result.hiddenPieces } })
  }
}
export const vipOf = (uid) => (uid && state[uid]) || null

// 🎒 الباقات اللي معايا وشغالة [{ level, until }] (الأعلى الأول)
export const vipOwnedOf = (all, uid) => {
  const v = uid && all[uid]
  if (!v) return []
  const o = { ...(v.owned || {}) }
  if (v.level && v.until > Date.now() && !(o[v.level] >= v.until)) o[v.level] = v.until
  return Object.entries(o).map(([k, u]) => ({ level: Number(k), until: Number(u) })).filter((x) => x.until > Date.now()).sort((a, b) => b.level - a.level)
}
export const VIP_ALL_HIDDEN = 255
export async function wearVip(uid, level) {
  const r = await pb.send('/api/kemet/vip/wear', { method: 'POST', body: { level } })
  emit({ ...state, [uid]: { ...state[uid], level: r.level, until: r.until, hiddenPieces: r.hiddenPieces, owned: r.owned } })
}
export async function hideVip(uid, hidden) {
  const r = await pb.send('/api/kemet/vip/hide', { method: 'POST', body: { hidden } })
  emit({ ...state, [uid]: { ...state[uid], hiddenPieces: r.hiddenPieces } })
}
// 🔒 VIP7 وVIP8 مفتوحين للشراء؟ (١–٦ دايماً مفتوحين)
let extra = { on7: false, on8: false }, extraStarted = false
const extraSubs = new Set()
export function loadVipExtra() {
  if (!IS_PB) return Promise.resolve(extra)
  return pb.send('/api/kemet/vip/extra', {}).then((d) => { extra = { on7: !!d.on7, on8: !!d.on8 }; extraSubs.forEach((f) => f()); return extra }).catch(() => extra)
}
export function useVipExtra() {
  if (!extraStarted) { extraStarted = true; loadVipExtra() }
  return useSyncExternalStore((f) => { extraSubs.add(f); return () => extraSubs.delete(f) }, () => extra, () => extra)
}
export const saveVipExtra = (body) => pb.send('/api/kemet/vip/extra', { method: 'POST', body }).then((d) => { extra = { on7: !!d.on7, on8: !!d.on8 }; extraSubs.forEach((f) => f()); return extra })
export const vipLevelOpen = (ex, lv) => lv <= 6 || !!ex?.['on' + lv]
export const buyVip = (level, to) => pb.send('/api/kemet/vip/buy', { method: 'POST', body: { level, to: to || '' } })
export const grantVip = (uid, level, days = 30) => pb.send('/api/kemet/vip/grant', { method: 'POST', body: { uid, level, days } })
