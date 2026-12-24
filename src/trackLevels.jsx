// 💰✨ شارات مستوى الثروة والسحر جنب الأسامي (في الدردشة واللايف والرسايل)
// بنجمع الأعضاء اللي ظاهرين ونسأل السيرفر مرة واحدة (والسيرفر بيحفظ النتيجة ٥ دقايق)
import { useSyncExternalStore } from 'react'
import { pb } from './pb/client.js'
import { BadgeArtwork } from './components/profile/LevelTracks.jsx'
import './components/room-chat-ranks.css'

const IS_PB = import.meta.env.VITE_BACKEND === 'pb'
const TTL = 5 * 60000
const cache = new Map(), want = new Set(), subs = new Set()
let timer = null, ver = 0
function flush() {
  timer = null
  if (!pb.authStore.isValid) return
  const ids = [...want].slice(0, 50)
  ids.forEach((x) => want.delete(x))
  if (!ids.length) return
  pb.send(`/api/kemet/level-tracks?ids=${encodeURIComponent(ids.join(','))}`, { method: 'GET', requestKey: null }).then((r) => {
    const at = Date.now()
    for (const id of ids) cache.set(id, { v: (r && r[id]) || [0, 0], at })
    ver++; subs.forEach((f) => f())
    if (want.size) timer = setTimeout(flush, 80)
  }).catch(() => { for (const id of ids) cache.set(id, { v: [0, 0], at: Date.now() - TTL + 60000 }) })
}
function ask(uid) {
  if (!IS_PB || !uid) return
  const c = cache.get(uid)
  if (c && Date.now() - c.at < TTL) return
  if (!c) cache.set(uid, { v: [0, 0], at: 0 })
  want.add(uid)
  if (!timer) timer = setTimeout(flush, 80)
}
const subscribe = (f) => { subs.add(f); return () => subs.delete(f) }

// مستوى ١ مابيظهرش (علشان الأسامي ماتتزحمش)
export function TrackChips({ uid }) {
  useSyncExternalStore(subscribe, () => ver, () => 0)
  ask(uid)
  const [w, c] = cache.get(uid)?.v || [0, 0]
  if (!uid || (w < 2 && c < 2)) return null
  return (
    <span className="room-chat-ranks track-chips" dir="ltr">
      {w >= 2 && <span className="room-chat-rank rank-wealth" title={`مستوى الثروة ${w}`}><BadgeArtwork track="wealth" level={w} /> Lv {w}</span>}
      {c >= 2 && <span className="room-chat-rank rank-charm" title={`مستوى السحر ${c}`}><BadgeArtwork track="charm" level={c} /> S {c}</span>}
    </span>
  )
}
