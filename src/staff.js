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
