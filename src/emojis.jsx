// 🗿 كتالوج إيموشنات كيمت: المدمجة (public/stickers + السجل) + تعديلات/إضافات KEMET EMOJI STUDIO من السيرفر
// - الأنواع: static (صورة) / anim (متحرك) / sound (بصوت) / video (فيديو ستيكر)
// - الباقات: المدمجة (p100…p800) + «جديد» + أي باقة الأدمن عملها — الاسم والترتيب من config/emojipro
// - البحث بالاسم (عربي/إنجليزي) والاختصار وكلمات البحث والتصنيف والرقم
import { useSyncExternalStore } from 'react'
import { pb } from './pb/client.js'
import REG from './stickerRegistry.json'

const IS_PB = import.meta.env.VITE_BACKEND === 'pb'
const BASE = import.meta.env.BASE_URL

export const CATEGORIES = [
  ['love', 'حب', '❤️'], ['romance', 'رومانسية', '💑'], ['happy', 'سعادة', '😊'], ['laugh', 'ضحك', '😂'],
  ['friends', 'صحاب', '🤝'], ['sad', 'حزن', '😢'], ['angry', 'غضب', '😠'], ['celebrate', 'احتفال', '🎉'],
  ['magic', 'سحر', '✨'], ['pharaohs', 'فراعنة', '🗿'], ['kings', 'ملوك', '👑'], ['exclusive', 'حصري', '💎'],
]
const CAT_EN = { love: 'love', romance: 'romance', happy: 'happy', laugh: 'laugh lol haha', friends: 'friends', sad: 'sad cry', angry: 'angry', celebrate: 'party celebrate', magic: 'magic', pharaohs: 'pharaoh egypt', kings: 'king queen crown', exclusive: 'exclusive vip' }
export const KINDS = { static: ['صورة', '🖼'], anim: ['متحرك', '🎞'], sound: ['بصوت', '🔊'], video: ['فيديو', '🎬'] }
export const PACKS = REG.packs
export const SIMILAR = REG.similar
const BUILTIN = new Map(REG.items.map((x) => [x.id, x]))
export const isBuiltin = (sid) => BUILTIN.has(sid)
export const staticUrl = (sid) => `${BASE}stickers/${sid}.webp`
// الباقات الافتراضية (لو الأدمن ماغيّرش حاجة)
const DEF_PACKS = [...REG.packs.map((p) => ({ k: `p${p.p}`, name: p.name, emo: p.icon, icon: p.p })), { k: 'new', name: 'جديد', emo: '🆕', icon: 0 }]

let rows = [] // سجلات السيرفر (للأعضاء: المنشور + سجلات المدمج — وللأدمن في الاستوديو: كله)
let cfg = { packs: [], soundCd: 0 }
let ver = 0
let started = false
let admin = false
const subs = new Set()
const emit = () => { ver++; subs.forEach((f) => f()) }
function load() {
  if (!IS_PB || !pb.authStore.isValid) return Promise.resolve()
  const c = pb.collection('config').getOne('emojipro', { requestKey: null }).then((r) => { cfg = { packs: [], soundCd: 0, ...(r.data || {}) } }).catch(() => {})
  const list = admin
    ? pb.send('/api/kemet/emoji/all', { requestKey: null }).then((j) => { rows = j.rows.map((x) => ({ ...x, collectionId: x.col })); if (j.cfg) cfg = j.cfg })
    : pb.collection('emojis').getFullList({ sort: 'sid', requestKey: null }).then((r) => { rows = r })
  return Promise.all([c, list.catch(() => {})]).then(() => { build(); emit() })
}
export const reloadEmojis = load
// الاستوديو: بيطلب كل السجلات (حتى المسودات والسلة) من راوت الأدمن
export function adminMode(on) { if (admin === on) return; admin = on; load() }
function start() { if (started) return; started = true; load() }

const url = (r, f) => (f ? pb.files.getURL(r, f) : '')
// تطبيع للبحث: حروف صغيرة + من غير تشكيل + توحيد الألف والياء والتاء المربوطة
export const norm = (s) => String(s || '').toLowerCase().normalize('NFKC').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[:_]+/g, ' ').trim()

// الكتالوج النهائي
let catalog = new Map()
let packs = DEF_PACKS
function build() {
  const m = new Map()
  for (const [sid, x] of BUILTIN) m.set(sid, { sid, cats: x.c, pack: x.p, pk: `p${x.p}`, weak: !!x.w, hash: x.h, src: staticUrl(sid), orig: staticUrl(sid), status: x.x ? 'hidden' : 'published', retired: !!x.x, anim: null, builtin: true, kind: 'static', ord: 0, name: '', nameEn: '', short: '', kw: [] })
  for (const r of rows) {
    const b = m.get(r.sid)
    const file = url(r, r.file)
    const kind = r.kind || 'static'
    const e = {
      ...(b || { sid: r.sid, pack: 0, builtin: false, orig: file }),
      rec: r.id, status: r.status || 'published', name: r.name || '', nameEn: r.nameEn || '', short: r.short || '', kw: Array.isArray(r.kw) ? r.kw : [],
      cats: Array.isArray(r.cats) && r.cats.length ? r.cats : (b?.cats || []),
      anim: r.anim || null, src: file || b?.src || '', replaced: !!(b && file),
      kind, media: url(r, r.media), audio: url(r, r.audio), dur: r.dur || 0, ord: r.ord || 0,
      pk: r.pk || b?.pk || (r.sid >= 1000 ? 'new' : ''), created: r.created || '',
    }
    e.noisy = (kind === 'sound' && !!e.audio) || (kind === 'video' && !!e.media && !e.anim?.mute)
    m.set(r.sid, e)
  }
  for (const e of m.values()) {
    const cn = e.cats.map((c) => { const k = CATEGORIES.find((x) => x[0] === c); return k ? `${k[1]} ${CAT_EN[c] || ''}` : '' }).join(' ')
    e.hay = norm(`${e.name} ${e.nameEn} ${e.short} ${e.kw.join(' ')} ${cn}`)
  }
  catalog = m
  // الباقات: ترتيب الأدمن الأول، وبعدين الافتراضي اللي مش مذكور، وأي باقة مستخدمة ومالهاش إعدادات
  const conf = Array.isArray(cfg.packs) ? cfg.packs : []
  const out = conf.map((p) => ({ ...(DEF_PACKS.find((d) => d.k === p.k) || {}), ...p }))
  for (const d of DEF_PACKS) if (!out.some((p) => p.k === d.k)) out.push(d)
  for (const e of m.values()) if (e.pk && !out.some((p) => p.k === e.pk)) out.push({ k: e.pk, name: e.pk, emo: '📦', icon: 0 })
  packs = out
}
build()

export function useEmojis() {
  useSyncExternalStore((f) => { start(); subs.add(f); return () => subs.delete(f) }, () => ver, () => 0)
  return catalog
}
export function usePacks() { useEmojis(); return packs }
export const emojiCfg = () => cfg
export const emojiOf = (sid) => catalog.get(sid)
// ترتيب جوه الباقة: الترتيب اليدوي (ord) الأول وبعدين الرقم
export const byOrder = (a, b) => (a.ord || 1e9) - (b.ord || 1e9) || a.sid - b.sid
// اللي يظهر في لوحة الستيكرات
export const visible = (cat) => [...catalog.values()].filter((e) => e.status === 'published' && (!cat || e.cats.includes(cat)))
// 🔎 بحث: رقم، أو اسم/اختصار/كلمة/تصنيف (كل الكلمات لازم تتلاقى)
export function matches(e, q) {
  const s = String(q || '').trim()
  if (!s) return true
  if (/^#?\d+$/.test(s)) return String(e.sid).includes(s.replace('#', ''))
  const words = norm(s).split(/\s+/).filter(Boolean)
  return words.every((w) => e.hay.includes(w))
}

// ⭐ المفضلة + 🕘 آخر اللي استخدمته (على الجهاز بس)
const LS = { fav: 'kemet-emo-fav', recent: 'kemet-emo-recent', mute: 'kemet-emo-mute' }
const readLs = (k) => { try { const v = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(v) ? v.filter(Number.isInteger) : [] } catch { return [] } }
const writeLs = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* مش مهم */ } }
export const favs = () => readLs(LS.fav)
export function toggleFav(sid) { const f = favs(); writeLs(LS.fav, f.includes(sid) ? f.filter((x) => x !== sid) : [sid, ...f].slice(0, 60)); emit() }
export const recents = () => readLs(LS.recent)
export function pushRecent(sid) { writeLs(LS.recent, [sid, ...recents().filter((x) => x !== sid)].slice(0, 24)); emit() }
export const soundMuted = () => { try { return localStorage.getItem(LS.mute) === '1' } catch { return false } }
export function setSoundMuted(on) { try { localStorage.setItem(LS.mute, on ? '1' : '0') } catch { /* مش مهم */ } stopEmoSound(); emit() }

// 🔊 تشغيل صوت إيموشن: صوت واحد بس في نفس الوقت (لو فيه شغّال، الجديد بيتعرض من غير صوت)
// مابيدخلش المايك أبدًا — بيشتغل على الجهاز بس
let cur = null
// 🔁 الصوت بيتحمّل مرة واحدة ويتخزن، فالمرة اللي بعدها بيشتغل على طول من غير تأخير
const audioCache = new Map()
function audioFor(u) {
  let a = audioCache.get(u)
  if (!a) { a = new Audio(u); a.preload = 'auto'; audioCache.set(u, a); if (audioCache.size > 40) audioCache.delete(audioCache.keys().next().value) }
  return a
}
// تحميل مسبق لأصوات الإيموشنات (لما لوحة الإيموشنات تتفتح) علشان أول مرة كمان تبقى سريعة
// 🎬 الإيموشنات الصوتية والفيديو بتتحمّل أول ما تدخل الغرفة (المتصفح بيخزنها)، فلما حد يبعت واحد يشتغل على طول
const warmed = new Set()
export function preloadNoisyEmojis(max = 40) {
  if (soundMuted()) return
  const all = [...catalog.values()].filter((e) => e.status === 'published' && e.noisy)
  const first = new Set([...recents(), ...favs()])
  all.sort((a, b) => (first.has(b.sid) - first.has(a.sid)) || byOrder(a, b))
  for (const e of all.slice(0, max)) {
    if (e.kind === 'sound' && e.audio) { audioFor(e.audio); continue }
    if (e.kind === 'video' && e.media && !warmed.has(e.media)) {
      warmed.add(e.media)
      try { fetch(e.media, { priority: 'low' }).then((r) => r.blob()).catch(() => {}) } catch { /* */ }
    }
  }
}
export function preloadEmoSounds(list) {
  if (soundMuted()) return
  for (const e of (list || []).slice(0, 24)) if (e?.kind === 'sound' && e.audio) audioFor(e.audio)
}
export function stopEmoSound() { try { cur?.pause() } catch { /* */ } cur = null }
export function playEmoSound(e, { force = false } = {}) {
  if (!e || e.kind !== 'sound' || !e.audio || soundMuted()) return false
  if (cur && !cur.paused && !cur.ended && !force) return false
  stopEmoSound()
  const a = audioFor(e.audio)
  const t0 = e.anim?.t0 || 0, t1 = e.anim?.t1 || 0
  a.volume = Math.min(1, Math.max(0.05, e.anim?.gain || 1))
  try { a.currentTime = t0 } catch { /* */ }
  a.ontimeupdate = t1 ? () => { if (a.currentTime >= t1) a.pause() } : null
  a.play().catch(() => {})
  cur = a
  return true
}
// للفيديو: هل ينفع يشتغل بصوت دلوقتي؟ (ومسك «الدور» علشان مايشتغلش صوتين مع بعض)
export function claimSound(el) {
  if (soundMuted() || (cur && !cur.paused && !cur.ended && cur !== el)) return false
  stopEmoSound(); cur = el; return true
}

// 🔇 زرار سريع في الغرفة/البث/الخاص: يكتم أصوات الإيموشنات والهدايا على جهازك بس (مابيأثرش على صوت المايكات)
export function useSoundMuted() {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, soundMuted, () => false)
}
export function EmoMuteBtn({ className = '' }) {
  const muted = useSoundMuted()
  const label = muted ? 'شغّل أصوات الإيموشنات والهدايا' : 'اكتم أصوات الإيموشنات والهدايا'
  return <button type="button" className={`emo-mute-btn ${muted ? 'on' : ''} ${className}`} aria-pressed={muted} aria-label={label} title={label} onClick={() => setSoundMuted(!muted)}>{muted ? '🔇' : '🔊'}</button>
}
