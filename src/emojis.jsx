// 🗿 كتالوج إيموشنات كيمت: المدمجة (public/stickers + السجل) + تعديلات/إضافات KEMET EMOJI STUDIO من السيرفر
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
export const PACKS = REG.packs
export const SIMILAR = REG.similar
const BUILTIN = new Map(REG.items.map((x) => [x.id, x]))
export const isBuiltin = (sid) => BUILTIN.has(sid)
export const staticUrl = (sid) => `${BASE}stickers/${sid}.webp`

let rows = [] // سجلات السيرفر (المنشور + المدمج المخفي — وللأدمن كله)
let ver = 0
let started = false
const subs = new Set()
const emit = () => { ver++; subs.forEach((f) => f()) }
function load() {
  if (!IS_PB || !pb.authStore.isValid) return
  pb.collection('emojis').getFullList({ sort: 'sid', requestKey: null }).then((r) => { rows = r; build(); emit() }).catch(() => {})
}
export const reloadEmojis = load
function start() { if (started) return; started = true; load() }

// الكتالوج النهائي
let catalog = new Map()
function build() {
  const m = new Map()
  for (const [sid, x] of BUILTIN) m.set(sid, { sid, cats: x.c, pack: x.p, weak: !!x.w, hash: x.h, src: staticUrl(sid), orig: staticUrl(sid), status: x.x ? 'hidden' : 'published', retired: !!x.x, anim: null, builtin: true })
  for (const r of rows) {
    const b = m.get(r.sid)
    const file = r.file ? pb.files.getURL(r, r.file) : ''
    const e = {
      ...(b || { sid: r.sid, pack: 0, builtin: false, orig: file }),
      rec: r.id, status: r.status || 'published', name: r.name || '',
      cats: Array.isArray(r.cats) && r.cats.length ? r.cats : (b?.cats || []),
      anim: r.anim || null, src: file || b?.src || '', replaced: !!(b && file),
    }
    m.set(r.sid, e)
  }
  catalog = m
}
build()

export function useEmojis() {
  useSyncExternalStore((f) => { start(); subs.add(f); return () => subs.delete(f) }, () => ver, () => 0)
  return catalog
}
export const emojiOf = (sid) => catalog.get(sid)
// اللي يظهر في لوحة الستيكرات
export const visible = (cat) => [...catalog.values()].filter((e) => e.status === 'published' && (!cat || e.cats.includes(cat)))
