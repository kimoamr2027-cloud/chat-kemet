// 👑 داعم الأسبوع: أكبر واحد بعت هدايا من أول الأسبوع (السيرفر بيحسبه، والتطبيق بيسأل كل ١٠ دقايق)
import { useSyncExternalStore } from 'react'
import { pb } from './pb/client.js'

const IS_PB = import.meta.env.VITE_BACKEND === 'pb'
let state = null
let started = false
const subs = new Set()
function load() {
  if (!pb.authStore.isValid) return
  pb.send('/api/kemet/weektop', { method: 'GET', requestKey: null }).then((r) => { state = r?.uid ? r : null; subs.forEach((f) => f()) }).catch(() => {})
}
function start() {
  if (started || !IS_PB) return
  started = true
  load()
  setInterval(() => { if (document.visibilityState === 'visible') load() }, 10 * 60000)
}
const subscribe = (f) => { start(); subs.add(f); return () => subs.delete(f) }
export const useWeekTop = () => useSyncExternalStore(subscribe, () => state, () => null)
export const WeekChip = () => <span className="week-chip" title="داعم الأسبوع">👑 داعم الأسبوع</span>
