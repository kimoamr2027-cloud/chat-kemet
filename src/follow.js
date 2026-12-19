// 👥 المتابعة (عضو أو حفلة)
import { useCallback, useEffect } from 'react'
import { pb, useMem } from './pb/client.js'

export const followUser = (to, on) => pb.send('/api/kemet/follow', { method: 'POST', body: { to, on } })
export const followParty = (party, on) => pb.send('/api/kemet/follow', { method: 'POST', body: { party, on } })
export const followList = (u, kind) => pb.send(`/api/kemet/follow/list?u=${encodeURIComponent(u)}&kind=${kind}`, { requestKey: null })

// { followers, following, me } — و reload بعد ما تدوس تابِع
export function useFollowStats({ u, party }) {
  const [s, setS] = useMem(`fstats:${u || ''}:${party || ''}`, null)
  const load = useCallback(() => {
    if (!u && !party) return
    pb.send(`/api/kemet/follow/stats?${party ? `party=${encodeURIComponent(party)}` : `u=${encodeURIComponent(u)}`}`, { requestKey: null }).then(setS).catch(() => {})
  }, [u, party])
  useEffect(() => { load() }, [load])
  return [s, setS, load]
}

// الحفلات اللي بتابعها
export function useFollowedParties() {
  const [ids, setIds] = useMem('followed-parties', [])
  useEffect(() => { pb.send('/api/kemet/follow/parties', { requestKey: null }).then(setIds).catch(() => {}) }, [])
  return ids
}
