import { useEffect, useRef, useState } from 'react'
import { pb } from '../pb/client.js'
import { hasVipKit, vipKitArt } from './SwanVip.jsx'
import { vipInfo } from '../vip.js'
import { BadgeArtwork, trackLevel } from './profile/LevelTracks.jsx'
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
  const charm = points && (points.charmLevel ?? trackLevel(points.charm, 150, 'charm'))
  const badge = vip !== 1 && hasVipKit(vip) ? vipKitArt('badge', vip) : vipInfo(vip)?.badge
  if (!(wealth > 0 || charm > 0 || badge)) return null
  return <span className="room-chat-ranks" dir="ltr">
    {wealth > 0 && <span className="room-chat-rank rank-wealth" title="الثروة">
      <BadgeArtwork track="wealth" level={wealth} /> Lv {wealth}
    </span>}
    {charm > 0 && <span className="room-chat-rank rank-charm" title="السحر">
      <BadgeArtwork track="charm" level={charm} /> S {charm}
    </span>}
    {badge && <img className="room-chat-vip" src={badge} alt={`VIP ${vip}`} />}
  </span>
}
