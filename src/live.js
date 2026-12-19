// 🔴 اللايف بالفيديو (سيرفر PocketBase + LiveKit)
import { useEffect, useState } from 'react'
import { pb, live } from './pb/client.js'

const IS_PB = import.meta.env.VITE_BACKEND === 'pb'
const localLiveEnds = new EventTarget()

// Live updates that arrive during a fetch must win over its older snapshot.
export function useLives() {
  const [list, setList] = useState(null)
  useEffect(() => {
    if (!IS_PB) { setList([]); return }
    let active = true
    let records = new Map()
    let pending = null
    const emit = () => setList([...records.values()].sort((a, b) => (b.viewers || 0) - (a.viewers || 0)))
    const update = (id, record) => {
      if (record?.status === 'live') records.set(id, record)
      else records.delete(id)
      pending?.set(id, record?.status === 'live' ? record : null)
      emit()
    }
    async function refresh() {
      if (!active || pending || document.hidden) return
      pending = new Map()
      try {
        const { items } = await pb.collection('lives').getList(1, 20, { filter: "status='live'", sort: '-created', skipTotal: true, requestKey: null })
        if (!active) return
        records = new Map(items.map((item) => [item.id, item]))
        for (const [id, record] of pending) {
          if (record) records.set(id, record)
          else records.delete(id)
        }
        emit()
      } catch {
        if (active) setList((current) => current ?? [])
      } finally {
        pending = null
      }
    }
    const off = live('lives', '*', ({ action, record }) => {
      if (active) update(record.id, action === 'delete' ? null : record)
    })
    const onEnd = ({ detail }) => update(detail, null)
    localLiveEnds.addEventListener('end', onEnd)
    window.addEventListener('online', refresh)
    window.addEventListener('pageshow', refresh)
    document.addEventListener('visibilitychange', refresh)
    refresh()
    const timer = setInterval(refresh, 45000)
    return () => {
      active = false
      clearInterval(timer)
      off()
      localLiveEnds.removeEventListener('end', onEnd)
      window.removeEventListener('online', refresh)
      window.removeEventListener('pageshow', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  return list
}
export function useLive(id) {
  const [state, setState] = useState(null)
  useEffect(() => {
    if (!IS_PB || !id) return
    let active = true
    let revision = 0
    const put = (record) => setState({ id, record })
    async function refresh() {
      const before = ++revision
      try {
        const record = await pb.collection('lives').getOne(id, { requestKey: null })
        if (active && before === revision) put(record)
      } catch (error) {
        if (active && before === revision && error?.status === 404) put(null)
      }
    }
    const off = live('lives', id, ({ action, record }) => {
      if (!active) return
      revision += 1
      put(action === 'delete' ? null : record)
    })
    window.addEventListener('online', refresh)
    refresh()
    return () => {
      active = false
      window.removeEventListener('online', refresh)
      off()
    }
  }, [id])
  return state?.id === id ? state.record : undefined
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
  return w && Date.now() - w.at < 20000 ? w.p.catch(() => joinLive(id)) : joinLive(id)
}
export async function endLive(id) {
  const result = await pb.send('/api/kemet/live/end', { method: 'POST', body: { id } })
  warm.delete(id)
  localLiveEnds.dispatchEvent(new CustomEvent('end', { detail: id }))
  return result
}
export const setLiveBan = (uid, on) => pb.send('/api/kemet/live/ban', { method: 'POST', body: { uid, on } })
export const liveBanned = () => pb.send('/api/kemet/live/banned', { method: 'GET' })
export const reportLive = (id) => pb.send('/api/kemet/live/report', { method: 'POST', body: { id } })
export const LIVE_RULES = ['🚫 ممنوع العُري أو أي حاجة خادشة', '🚫 ممنوع الشتيمة والتحرش والتنمّر', '🚫 ممنوع أرقام التليفونات واللينكات وطلب فلوس برّه الشات', '🚫 ممنوع اللايف لحد تحت 18 سنة', '🚩 لو 3 أعضاء بلّغوا عن اللايف بيتقفل لوحده وتتمنع من اللايف يوم، والأدمن ممكن يمنعك على طول']

export const setLiveGoal = (id, data) => pb.send('/api/kemet/live/goal', { method: 'POST', body: { ...data, id } })
export const getLiveStats = (id) => pb.send('/api/kemet/live/stats', { query: { id }, requestKey: null })
