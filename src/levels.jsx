// ⭐ مستوى العضو: النقط من السيرفر، والتطبيق بيجمع الأسامي اللي ظاهرة ويسأل عنهم مرة واحدة
import { useSyncExternalStore } from 'react'
import { pb } from './pb/client.js'
import { ar } from './utils.js'

const IS_PB = import.meta.env.VITE_BACKEND === 'pb'
const TTL = 5 * 60000
const cache = new Map() // uid → { xp, at }
const want = new Set()
const subs = new Set()
let timer = null
let ver = 0

export const levelOf = (xp) => Math.min(99, Math.floor(Math.sqrt(Math.max(0, xp || 0) / 100)) + 1)
export const xpFor = (lv) => 100 * (lv - 1) * (lv - 1)
export const tierOf = (lv) => (lv >= 50 ? 5 : lv >= 30 ? 4 : lv >= 20 ? 3 : lv >= 10 ? 2 : 1)

function flush() {
  timer = null
  if (!pb.authStore.isValid) return
  const ids = [...want].slice(0, 100)
  ids.forEach((x) => want.delete(x))
  if (!ids.length) return
  pb.send(`/api/kemet/levels?ids=${encodeURIComponent(ids.join(','))}`, { method: 'GET', requestKey: null }).then((r) => {
    const at = Date.now()
    for (const id of ids) cache.set(id, { xp: (r && r[id]) || 0, at })
    ver++; subs.forEach((f) => f())
    if (want.size) timer = setTimeout(flush, 60)
  }).catch(() => { for (const id of ids) cache.set(id, { xp: 0, at: Date.now() - TTL + 30000 }) })
}
function ask(uid) {
  if (!IS_PB || !uid) return
  const c = cache.get(uid)
  if (c && Date.now() - c.at < TTL) return
  if (!c) cache.set(uid, { xp: 0, at: 0 })
  want.add(uid)
  if (!timer) timer = setTimeout(flush, 60)
}
const subscribe = (f) => { subs.add(f); return () => subs.delete(f) }
// تحديث مستوايا بعد ما أعمل حاجة (هدية مثلًا)
export const refreshLevel = (uid) => { cache.delete(uid); ask(uid) }

export function useLevel(uid) {
  useSyncExternalStore(subscribe, () => ver, () => 0)
  ask(uid)
  const xp = cache.get(uid)?.xp || 0
  const lv = levelOf(xp)
  return { xp, lv, next: xpFor(lv + 1), from: xpFor(lv) }
}

export function LvChip({ uid, always }) {
  const { lv } = useLevel(uid)
  if (!uid || (lv < 2 && !always)) return null
  return <span className={`lv-chip lv-t${tierOf(lv)}`} title={`مستوى ${lv}`}>Lv{ar(lv)}</span>
}

// ⭐ شريط مستوايا في «أنا»
export function LevelBar({ uid, onInfo }) {
  const { xp, lv, next, from } = useLevel(uid)
  const pct = lv >= 99 ? 100 : Math.min(100, Math.round(((xp - from) / Math.max(1, next - from)) * 100))
  return (
    <button type="button" className="lv-bar" onClick={onInfo}>
      <span className={`lv-chip lv-t${tierOf(lv)}`}>Lv{ar(lv)}</span>
      <span className="lv-track"><i style={{ width: `${pct}%` }} /></span>
      <small>{lv >= 99 ? 'أعلى مستوى 👑' : `فاضل ${ar(next - xp)} نقطة`}</small>
      <em aria-hidden="true">؟</em>
    </button>
  )
}
