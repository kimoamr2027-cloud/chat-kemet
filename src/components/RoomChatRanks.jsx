import { useEffect, useRef, useState } from 'react'
import { pb } from '../pb/client.js'
import { trackLevel } from './profile/LevelTracks.jsx'
import './room-chat-ranks.css'

export function useRoomChatRanks(lines) {
  const key = [...new Set(lines.filter((line) => !line.sys && line.uid).map((line) => line.uid))].sort().join(',')
  const cache = useRef(new Map())
  const [levels, setLevels] = useState({})
  useEffect(() => {
    if (!key || !pb.authStore.isValid) return
    let active = true
    const ids = key.split(',')
    const visible = new Set(ids)
    for (const uid of cache.current.keys()) {
      if (!visible.has(uid)) cache.current.delete(uid)
    }
    for (const uid of ids) {
      if (!cache.current.has(uid)) {
        const request = pb.send(`/api/kemet/my-level-tracks?uid=${encodeURIComponent(uid)}`, {
          method: 'GET',
          requestKey: null,
        }).catch(() => null)
        cache.current.set(uid, request)
      }
    }
    Promise.all(ids.map(async (uid) => [uid, await cache.current.get(uid)])).then((entries) => {
      if (active) setLevels(Object.fromEntries(entries))
    })
    return () => { active = false }
  }, [key])
  return levels
}

export default function RoomChatRanks({ points, vip }) {
  const wealth = points && (points.wealthLevel ?? trackLevel(points.wealth))
  const charm = points && (points.charmLevel ?? trackLevel(points.charm))
  const badges = [
    { kind: 'wealth', value: wealth, label: 'Lv', name: 'الثروة' },
    { kind: 'charm', value: charm, label: 'S', name: 'السحر' },
    { kind: 'vip', value: vip, label: 'VIP', name: 'VIP' },
  ].filter(({ value }) => value > 0)
  if (!badges.length) return null
  return <span className="room-chat-ranks" dir="ltr">
    {badges.map(({ kind, value, label, name }) => (
      <span key={kind} className={'room-chat-rank rank-' + kind} aria-label={name + ' ' + value}>
        <img src={import.meta.env.BASE_URL + 'vip/chat-ranks/' + kind + '.webp'} alt="" />
        <b>{label} {value}</b>
      </span>
    ))}
  </span>
}
