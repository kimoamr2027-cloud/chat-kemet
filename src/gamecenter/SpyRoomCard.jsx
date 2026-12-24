import { useEffect, useRef, useState } from 'react'
import { live, pb } from '../pb/client.js'
import { ar } from '../utils.js'
import '../components/mora-chat.css'

const LOBBY_WINDOW = 20 * 60 * 1000

export function spyLobbyCard(lobby, me, now) {
  if (!lobby?.id || !['lobby', 'live', 'done', 'cancelled'].includes(lobby.status)) return null
  if (lobby.status === 'lobby' && now >= lobby.created + LOBBY_WINDOW) return null
  const seats = (lobby.seats || []).filter(Boolean)
  const joined = seats.some((seat) => seat.u === me)
  const invited = (lobby.inv || []).includes(me)
  if (lobby.priv && !joined && !invited && lobby.host !== me) return null
  const max = Math.max(0, Number(lobby.max) || 0)
  return {
    id: lobby.id, host: lobby.host, hostName: lobby.hostName, created: lobby.created,
    status: lobby.status, joined, invited, count: seats.length, max,
    remaining: Math.max(0, max - seats.length),
  }
}

export function insertSpyLine(lines, lobby) {
  if (!lobby) return lines
  const line = { id: 'spy:' + lobby.id, at: lobby.created, spy: lobby }
  const index = lines.findIndex((item) => {
    const at = typeof item.at === 'number' ? item.at : Date.parse(String(item.at || '').replace(' ', 'T'))
    return Number.isFinite(at) && at > line.at
  })
  return index < 0 ? [...lines, line] : [...lines.slice(0, index), line, ...lines.slice(index)]
}

export function useSpyRoomLobby(room, me) {
  const [snapshot, setSnapshot] = useState(null)
  useEffect(() => {
    if (!room) return
    let active = true, generation = 0
    function refresh() {
      const current = ++generation
      pb.send('/api/kemet/spy/me', { query: { room }, requestKey: null })
        .then((data) => {
          if (active && current === generation) {
            setSnapshot({ room, card: spyLobbyCard(data.lb, me, data.now || Date.now()) })
          }
        }).catch(() => {})
    }
    const unsubscribe = live('config', 'spylb_' + room, refresh)
    const interval = setInterval(() => { if (document.visibilityState === 'visible') refresh() }, 45000)
    window.addEventListener('focus', refresh)
    refresh()
    return () => {
      active = false
      unsubscribe()
      clearInterval(interval)
      window.removeEventListener('focus', refresh)
    }
  }, [room, me])
  return room && snapshot?.room === room ? snapshot.card : null
}

const stateText = { lobby: 'في انتظار اللاعبين', live: 'الماتش بدأ', done: 'الماتش خلص', cancelled: 'الماتش اتلغى' }

export function SpyRoomCard({ lobby, room, canOpen, openGame, showToast }) {
  const [busy, setBusy] = useState(false)
  const [declined, setDeclined] = useState(false)
  const lock = useRef(false)
  if (declined) return null
  const canJoin = lobby.status === 'lobby' && lobby.remaining > 0
  const send = (action) => pb.send('/api/kemet/spy/lobby', { method: 'POST', body: { action, room, id: lobby.id }, requestKey: null })
  async function act(action) {
    if (!canOpen || lock.current) return
    lock.current = true
    setBusy(true)
    try {
      if (action === 'decline') { await send('decline'); setDeclined(true) }
      else await openGame(lobby.joined ? undefined : () => send('join'))
    } catch (error) {
      showToast(error?.response?.message || 'مقدرناش نحدّث الدعوة')
    } finally { lock.current = false; setBusy(false) }
  }
  return <article className="mora-chat-card" aria-label="دعوة مين الجاسوس؟">
    <header><strong>🕵️ مين الجاسوس؟</strong><span>{stateText[lobby.status]}</span></header>
    {lobby.hostName && <span>المضيف <bdi>{lobby.hostName}</bdi></span>}
    {lobby.status === 'lobby' && <div className="mora-chat-terms">
      <span>المنضمين {ar(lobby.count)} من {ar(lobby.max)}</span>
      <span>{lobby.remaining ? 'الأماكن الباقية ' + ar(lobby.remaining) : 'الماتش كامل'}</span>
    </div>}
    {canOpen && ((lobby.joined && ['lobby', 'live', 'done'].includes(lobby.status)) || canJoin) && <div className="mora-chat-hands">
      <button className="pill-btn pill-gold" type="button" disabled={busy} onClick={() => act('open')}>{busy ? 'جاري الفتح…' : lobby.joined ? 'افتح اللعبة' : 'انضم للماتش'}</button>
      {lobby.invited && !lobby.joined && <button className="pill-btn" type="button" disabled={busy} onClick={() => act('decline')}>رفض الدعوة</button>}
    </div>}
  </article>
}
