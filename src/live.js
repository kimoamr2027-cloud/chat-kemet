// 🔴 اللايف بالفيديو (سيرفر PocketBase + LiveKit)
import { useEffect, useState } from 'react'
import { pb, live, useMem } from './pb/client.js'

const IS_PB = import.meta.env.VITE_BACKEND === 'pb'
// اللايفات الشغالة دلوقتي
export function useLives() {
  const [list, setList] = useMem('lives', null)
  useEffect(() => {
    if (!IS_PB) { setList([]); return }
    let map = new Map()
    const emit = () => setList([...map.values()].filter((x) => x.status === 'live').sort((a, b) => b.viewers - a.viewers))
    pb.collection('lives').getList(1, 20, { filter: "status='live'", sort: '-created', skipTotal: true })
      .then((r) => { map = new Map(r.items.map((x) => [x.id, x])); emit() }).catch(() => setList([]))
    return live('lives', '*', (ev) => { map.set(ev.record.id, ev.record); emit() })
  }, [])
  return list
}
export function useLive(id) {
  const [rec, setRec] = useState(undefined)
  useEffect(() => {
    if (!IS_PB || !id) return
    let pending = true
    setRec(undefined)
    pb.collection('lives').getOne(id).then(r => { if (pending) setRec(r) }).catch(e => {
      if (pending && e.status === 404) setRec(null)
    })
    const stop = live('lives', id, (ev) => {
      pending = false
      setRec(ev.action === 'delete' ? null : ev.record)
    })
    return () => { pending = false; stop() }
  }, [id])
  return rec
}
export const LIVE_CATS = { chat: '💬 دردشة', music: '🎤 غُنا ومزيكا', games: '🎮 ألعاب', talent: '✨ مواهب', other: '🌟 تاني' }
export const startLive = (title, cat, pledge) => pb.send('/api/kemet/live/start', { method: 'POST', body: { title, cat, pledge: !!pledge } })
export const liveGuestAct = (id, action, uid, mode) => pb.send('/api/kemet/live/guest', { method: 'POST', body: { id, action, uid, mode } })
export const joinLive = (id) => pb.send('/api/kemet/live/join', { method: 'POST', body: { id }, requestKey: null })
// ⚡ تسخين اللايف: أول ما الإصبع يلمس كارت اللايف بنطلب التوكن ونحمّل مكتبة الفيديو، فالصفحة بتفتح والاتصال شبه جاهز
const warm = new Map() // id → { p, at }
export const preloadLiveKit = () => import('livekit-client').catch(() => {})
export function prewarmLive(id) {
  if (!IS_PB || !id) return
  preloadLiveKit()
  const w = warm.get(id)
  if (w && Date.now() - w.at < 20000) return
  const p = joinLive(id); p.catch(() => {})
  warm.set(id, { p, at: Date.now() })
}
// بياخد التوكن المسخّن لو لسه جديد (مرة واحدة بس)، وإلا بيطلب واحد جديد
export function takeJoin(id) {
  const w = warm.get(id); warm.delete(id)
  return w && Date.now() - w.at < 20000 ? w.p.catch(error => {
    if (error.status === 400) throw error
    return joinLive(id)
  }) : joinLive(id)
}
export const endLive = (id) => pb.send('/api/kemet/live/end', { method: 'POST', body: { id } })
export const setLiveBan = (uid, on) => pb.send('/api/kemet/live/ban', { method: 'POST', body: { uid, on } })
export const liveBanned = () => pb.send('/api/kemet/live/banned', { method: 'GET' })
export const reportLive = (id) => pb.send('/api/kemet/live/report', { method: 'POST', body: { id } })
export const LIVE_RULES = ['🚫 ممنوع العُري أو أي حاجة خادشة', '🚫 ممنوع الشتيمة والتحرش والتنمّر', '🚫 ممنوع أرقام التليفونات واللينكات وطلب فلوس برّه الشات', '🚫 ممنوع اللايف لحد تحت 18 سنة', '🚩 لو 3 أعضاء بلّغوا عن اللايف بيتقفل لوحده وتتمنع من اللايف يوم، والأدمن ممكن يمنعك على طول']

export const setLiveGoal = (id, data) => pb.send('/api/kemet/live/goal', { method: 'POST', body: { ...data, id } })
export const getLiveStats = (id) => pb.send('/api/kemet/live/stats', { query: { id }, requestKey: null })
