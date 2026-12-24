import { useEffect, useRef, useState } from 'react'
import { live, pb } from '../pb/client.js'
import { ar } from '../utils.js'
import './room-game-card.css'

const GAMES = [
  { id: 'ice-battle', api: 'ice', prefix: 'icelb_', icon: '🐧' },
  { id: 'crazy-bomb', api: 'bomb', prefix: 'bomblb_', icon: '💣' },
]

const endpoint = (game) => '/api/kemet/' + game.api + '/lobby'

export function useRoomGameLobbies(room) {
  const [snapshot, setSnapshot] = useState(null)
  useEffect(() => {
    if (!room) return
    let active = true
    const stops = GAMES.map((game) => {
      let loading = false
      let pending = false
      async function refresh() {
        if (!active) return
        if (loading) { pending = true; return }
        loading = true
        try {
          const { lb } = await pb.send(endpoint(game), { query: { room }, requestKey: null })
          if (active) setSnapshot((old) => ({
            room,
            ...(old?.room === room ? old : {}),
            [game.id]: lb,
          }))
        } catch {
          // A reconnect or the next refresh can recover missing state.
        } finally {
          loading = false
          if (pending && active) { pending = false; refresh() }
        }
      }
      const stop = live('config', game.prefix + room, refresh)
      const onVisible = () => { if (document.visibilityState === 'visible') refresh() }
      const timer = setInterval(onVisible, 15000)
      document.addEventListener('visibilitychange', onVisible)
      window.addEventListener('online', refresh)
      refresh()
      return () => {
        stop()
        clearInterval(timer)
        document.removeEventListener('visibilitychange', onVisible)
        window.removeEventListener('online', refresh)
      }
    })
    return () => { active = false; stops.forEach((stop) => stop()) }
  }, [room])

  return room && snapshot?.room === room ? GAMES.flatMap((game) => {
    const lobby = snapshot[game.id]
    return lobby?.id && ['lobby', 'live'].includes(lobby.status) && Number.isFinite(lobby.created)
      ? [{ ...game, lobby }] : []
  }) : []
}

export function mergeRoomGameLines(lines, games) {
  const result = [...lines]
  const cards = games.map((game) => ({
    id: game.id + ':' + game.lobby.id, at: game.lobby.created, roomGame: game,
  })).sort((a, b) => a.at - b.at)

  for (const card of cards) {
    const next = result.findIndex((line) => {
      const at = typeof line.at === 'number' ? line.at : Date.parse(String(line.at || '').replace(' ', 'T'))
      return at > card.at
    })
    result.splice(next === -1 ? result.length : next, 0, card)
  }
  return result
}

export default function RoomGameChatCard({ entry, game, room, me, canJoin, onOpen, showToast }) {
  const [busy, setBusy] = useState(false)
  const submitting = useRef(false)
  const { lobby, icon } = entry
  const max = lobby.max
  const seats = lobby.seats.slice(0, max)
  const count = seats.filter(Boolean).length
  const seated = seats.some((seat) => seat?.u === me)
  const started = lobby.status === 'live'
  const full = count >= max
  const joinable = !started && !full && !seated
  const status = started ? 'اللعبة بدأت' : full ? 'اكتمل العدد' : 'مفتوح للانضمام'
  const title = game.name.ar

  async function open() {
    if (!canJoin || submitting.current) return
    if (seated) { onOpen(game); return }
    if (!joinable) return
    submitting.current = true
    setBusy(true)
    try {
      await pb.send(endpoint(entry), {
        method: 'POST', body: { action: 'join', room, id: lobby.id }, requestKey: null,
      })
      onOpen(game)
    } catch (error) {
      showToast(error?.response?.message || 'تعذّر الانضمام للعبة')
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  return (
    <article className="room-game-card" data-game={entry.api} aria-label={title} dir="rtl">
      <header><strong>{icon} {title}</strong><span aria-live="polite">{status}</span></header>
      <p>المضيف <bdi>{lobby.hostName}</bdi></p>
      <footer>
        <span>{ar(count)} من {ar(max)} لاعبين</span>
        {!started && <span>{ar(Math.max(0, max - count))} أماكن فاضية</span>}
        {canJoin && (joinable || seated) && (
          <button type="button" disabled={busy} onClick={open}>
            {busy ? 'بننضم…' : seated ? 'افتح اللعبة' : 'انضم'}
          </button>
        )}
      </footer>
    </article>
  )
}
