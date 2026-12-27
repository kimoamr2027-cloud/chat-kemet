// 👨‍👩‍👧 العائلات: الطلبات للسيرفر + شارة العائلة جنب الاسم (التطبيق بيجمع الأسامي اللي ظاهرة ويسأل عنهم مرة واحدة)
import { useSyncExternalStore } from 'react'
import { pb } from './pb/client.js'

const IS_PB = import.meta.env.VITE_BACKEND === 'pb'
const TTL = 5 * 60000
const cache = new Map() // uid → { f: {id,name,emoji,top} | null, at }
const want = new Set()
const subs = new Set()
let timer = null
let ver = 0

function flush() {
  timer = null
  if (!pb.authStore.isValid) return
  const ids = [...want].slice(0, 100)
  ids.forEach((x) => want.delete(x))
  if (!ids.length) return
  pb.send(`/api/kemet/family/of?uids=${encodeURIComponent(ids.join(','))}`, { method: 'GET', requestKey: null }).then((r) => {
    const at = Date.now()
    for (const id of ids) cache.set(id, { f: (r && r[id]) || null, at })
    ver++; subs.forEach((f) => f())
    if (want.size) timer = setTimeout(flush, 60)
  }).catch(() => { for (const id of ids) cache.set(id, { f: null, at: Date.now() - TTL + 30000 }) })
}
function ask(uid) {
  if (!IS_PB || !uid) return
  const c = cache.get(uid)
  if (c && Date.now() - c.at < TTL) return
  if (!c) cache.set(uid, { f: null, at: 0 })
  want.add(uid)
  if (!timer) timer = setTimeout(flush, 60)
}
const subscribe = (f) => { subs.add(f); return () => subs.delete(f) }
// بعد ما أدخل أو أخرج من عائلة
export const refreshFamilyOf = (uid) => { cache.delete(uid); ask(uid); ver++; subs.forEach((f) => f()) }

export function useFamilyOf(uid) {
  useSyncExternalStore(subscribe, () => ver, () => 0)
  ask(uid)
  return cache.get(uid)?.f || null
}

// الشارة الصغيرة جنب الاسم (بتفتح صفحة العائلة)
export function FamChip({ uid }) {
  const f = useFamilyOf(uid)
  if (!f) return null
  // span مش لينك، علشان الاسم ساعات بيبقى جوه لينك تاني
  const go = (e) => { e.preventDefault(); e.stopPropagation(); window.location.hash = `#/family/${f.id}` }
  return (
    <span role="link" tabIndex={0} className={`fam-chip ${f.top ? 'fam-top' : ''}`} title={`عائلة ${f.name}${f.top ? ' · عائلة الأسبوع 🏆' : ''}`} onClick={go} onKeyDown={(e) => e.key === 'Enter' && go(e)}>
      <span aria-hidden="true">{f.emoji}</span><b>{f.name}</b>
    </span>
  )
}

export const familiesList = (q) => pb.send(`/api/kemet/families${q ? `?q=${encodeURIComponent(q)}` : ''}`, { method: 'GET', requestKey: null })
export const familyOne = (id) => pb.send(`/api/kemet/family/one?id=${encodeURIComponent(id)}`, { method: 'GET', requestKey: null })
export const familyCreate = (body) => pb.send('/api/kemet/family/create', { method: 'POST', body })
export const familyAct = (body) => pb.send('/api/kemet/family/act', { method: 'POST', body })
export const ROLE_AR = { owner: '👑 القائد', vice: '⭐ نائب', member: 'عضو' }
export const EMOJIS = ['🦅', '🦁', '🐪', '🌙', '⭐', '🔥', '💎', '🌹', '🏺', '☥', '🐍', '🦂', '🌴', '🐉', '⚡', '👑', '🎯', '🦋', '🐺', '🌊']
