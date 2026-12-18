// 👑 صلاحيات فريق الإدارة (من مركز القيادة) + مفاتيح الطوارئ العامة
import { useEffect, useState } from 'react'
import { pb } from './pb/client.js'

let cache = null
export function useMyStaff(uid) {
  const [s, setS] = useState(() => (cache && cache.uid === uid ? cache.v : { loaded: false, full: false, perms: [] }))
  useEffect(() => {
    if (!uid) return
    let on = true
    pb.send('/api/kemet/me/staff', { method: 'GET' })
      .then((r) => { const v = { loaded: true, full: !!r.full, perms: r.perms || [], role: r.role || '' }; cache = { uid, v }; if (on) setS(v) })
      .catch(() => { if (on) setS({ loaded: true, full: false, perms: [] }) })
    return () => { on = false }
  }, [uid])
  return s
}

// مفاتيح عامة (وضع الصيانة مثلاً) — بتتحدّث كل دقيقتين
export function useSwitches() {
  const [s, setS] = useState({})
  useEffect(() => {
    let on = true
    const load = () => pb.send('/api/kemet/switches', { method: 'GET' }).then((r) => on && setS(r || {})).catch(() => {})
    load()
    const t = setInterval(load, 120000)
    return () => { on = false; clearInterval(t) }
  }, [])
  return s
}

// شارات الفريق الظاهرة للناس (المالك بيختار من مركز القيادة) — بتتجاب مرة كل ٥ دقايق لكل التطبيق
export const STAFF_ROLE_NAME = { manager: 'مدير عام', admin: 'أدمن', mod: 'مشرف', support: 'دعم فني' }
let badges = {}
let badgesAt = 0
let loading = null
const subs = new Set()
function loadBadges() {
  if (loading || (badgesAt && Date.now() - badgesAt < 300000) || !pb.authStore.isValid) return
  loading = pb.send('/api/kemet/staff/badges', { method: 'GET', requestKey: null })
    .then((r) => { badges = r || {}; badgesAt = Date.now(); subs.forEach((f) => f(badges)) })
    .catch(() => { badgesAt = Date.now() })
    .finally(() => { loading = null })
}
export function useStaffBadge(uid) {
  const [m, setM] = useState(badges)
  useEffect(() => { subs.add(setM); loadBadges(); return () => subs.delete(setM) }, [])
  return uid ? m[uid] || null : null
}
