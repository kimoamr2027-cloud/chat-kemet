import { useEffect, useRef, useState } from 'react'
import { pb, live } from '../pb/client.js'
import { giftOf } from '../gifts.js'
import { cgiftInfo } from '../couplegifts.js'
import { LUCK_GAMES } from '../components/LuckGames.jsx'
import { ar } from '../utils.js'
import './voice-room-activity.css'

const LIMIT = 40
const sources = [
  ['gifts', 'gift', ''],
  ['cgifts', 'couple', 'room != ""'],
  ['miniplays', 'win', 'win > bet'],
]
const games = {
  dice: 'الزهر', wheel: 'عجلة الحظ', mora: 'حجر ورقة مقص', lgift: 'الهدية المحظوظة', fruit: 'فروت رويال',
  ...Object.fromEntries(LUCK_GAMES.map(({ k, name }) => [k, name])),
}

function addEvents(previous, incoming) {
  const merged = new Map(previous.map((item) => [item.key, item]))
  for (const item of incoming) if (item.fresh || !merged.has(item.key)) merged.set(item.key, item)
  return [...merged.values()].sort((a, b) => b.record.created.localeCompare(a.record.created)).slice(0, LIMIT)
}

export function useVoiceRoomActivity(room, onArrival) {
  const [global, setGlobal] = useState([])
  const [local, setLocal] = useState([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [retry, setRetry] = useState(0)
  const arrivals = useRef(new Set())
  const onArrivalRef = useRef(onArrival)
  onArrivalRef.current = onArrival

  useEffect(() => {
    if (!room) return
    let active = true
    setLoading(true)
    setFailed(false)
    const cleanups = sources.map(([collection, kind, filter]) => live(collection, '*', ({ action, record }) => {
      if (!active || action !== 'create' || (kind === 'couple' && !record.room) || (kind === 'win' && record.win <= record.bet)) return
      const key = `${collection}:${record.id}`
      if (arrivals.current.has(key)) return
      arrivals.current.add(key)
      if (arrivals.current.size > 200) arrivals.current.delete(arrivals.current.values().next().value)
      const item = { key, kind, record, fresh: Date.now() }
      setGlobal((old) => addEvents(old, [item]))
      if (kind !== 'win' && record.room === room) setLocal((old) => addEvents(old, [item]))
      onArrivalRef.current(kind, record.room)
    }, filter ? { filter } : undefined))

    function load(collection, kind, filter, setItems) {
      return pb.collection(collection).getList(1, LIMIT, { filter, sort: '-created', skipTotal: true, requestKey: null })
        .then(({ items }) => {
          if (active) setItems((old) => addEvents(old, items.map((record) => ({ key: `${collection}:${record.id}`, kind, record }))))
        })
    }
    const jobs = sources.flatMap(([collection, kind, filter]) => {
      const list = [load(collection, kind, filter, setGlobal)]
      if (kind !== 'win') list.push(load(collection, kind, pb.filter('room = {:room}', { room }), setLocal))
      return list
    })
    Promise.allSettled(jobs).then((results) => {
      if (!active) return
      setFailed(results.some((result) => result.status === 'rejected'))
      setLoading(false)
    })
    return () => { active = false; cleanups.forEach((cleanup) => cleanup()) }
  }, [room, retry])

  return { global, local, loading, failed, retry: () => setRetry((value) => value + 1) }
}

const tabs = [['all', 'الكل'], ['gifts', 'الهدايا'], ['chat', 'الدردشة']]

// 👆 سحب يمين/شمال على الشات أو النشاط بينقل بين «الكل» و«الهدايا» و«الدردشة»
// (الصفحة عربي: السحب لليمين يروح للتبويب اللي على الشمال، والسحب للشمال يرجع)
// (مكان بداية اللمسة محفوظ برّه الريندر: الشات بيتحدّث كتير وإحنا بنسحب)
const touch = { x: 0, y: 0, t: 0, on: false }
export function swipeTabs(selected, onSelect) {
  return {
    onTouchStart: (e) => { const t = e.touches[0]; if (!t || e.touches.length > 1) { touch.on = false; return } Object.assign(touch, { x: t.clientX, y: t.clientY, t: Date.now(), on: true }) },
    onTouchEnd: (e) => {
      if (!touch.on) return
      touch.on = false
      const t = e.changedTouches[0]
      if (!t) return
      const dx = t.clientX - touch.x, dy = t.clientY - touch.y
      if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5 || Date.now() - touch.t > 800) return
      const i = tabs.findIndex(([id]) => id === selected) + (dx > 0 ? 1 : -1)
      if (i >= 0 && i < tabs.length) onSelect(tabs[i][0])
    },
  }
}

export function VoiceActivityTabs({ selected, onSelect, muted, onToggleSound }) {
  return <div className="v-activity-toolbar" dir="rtl">
    <div className="v-activity-tabs" role="group" aria-label="نشاط الغرفة">
      {tabs.map(([id, label]) => <button type="button" key={id} aria-pressed={selected === id} onClick={() => onSelect(id)}>{label}</button>)}
    </div>
    <button type="button" className="v-activity-sound" aria-label="صوت تنبيهات النشاط" aria-pressed={!muted} onClick={onToggleSound}>
      <span aria-hidden="true">{muted ? '🔇' : '🔔'}</span>
    </button>
  </div>
}

function tilt(event) {
  if (event.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const { currentTarget: card, clientX, clientY } = event
  const { left, top, width, height } = card.getBoundingClientRect()
  card.style.setProperty('--tilt-x', `${((0.5 - (clientY - top) / height) * 5).toFixed(1)}deg`)
  card.style.setProperty('--tilt-y', `${(((clientX - left) / width - 0.5) * 6).toFixed(1)}deg`)
}

export function VoiceActivityFeed({ activity, selected, room, roomName, speedMode, swipe }) {
  const items = selected === 'gifts' ? activity.local : activity.global
  const [rooms, setRooms] = useState({})
  useEffect(() => {
    if (selected !== 'all') return
    const ids = [...new Set(items.map(({ record }) => record.room).filter((id) => id && id !== room && !(id in rooms)))]
    if (!ids.length) return
    let active = true
    const filter = ids.map((id) => pb.filter('id = {:id}', { id })).join(' || ')
    pb.collection('voice').getList(1, ids.length, { filter, fields: 'id,name', skipTotal: true, requestKey: null })
      .then(({ items: records }) => {
        if (!active) return
        setRooms((old) => ({ ...old, ...Object.fromEntries(ids.map((id) => [id, ''])), ...Object.fromEntries(records.map((record) => [record.id, record.name])) }))
      }).catch(() => {})
    return () => { active = false }
  }, [selected, items, room, rooms])

  return <div className="v-chat v-activity-feed" {...swipe} role="region" aria-label={selected === 'gifts' ? 'هدايا الغرفة' : 'النشاط العام'}>
    {items.map(({ key, kind, record, fresh }) => {
      const gift = kind === 'gift' ? giftOf(record.gift) : kind === 'couple' ? cgiftInfo(record.gift) : null
      const img = gift?.img || gift?.poster
      const location = record.room === room ? roomName : rooms[record.room]
      return <article key={key} className={`v-activity-card${fresh && Date.now() - fresh < 950 && !speedMode ? ' is-new' : ''}`}
        onPointerMove={speedMode ? undefined : tilt}
        onPointerLeave={(event) => { event.currentTarget.style.removeProperty('--tilt-x'); event.currentTarget.style.removeProperty('--tilt-y') }}>
        <span className="v-activity-icon" aria-hidden="true">{img ? <img src={img} alt="" /> : gift?.e || (kind === 'win' ? '🏆' : kind === 'couple' ? '💞' : '🎁')}</span>
        <div>
          {kind === 'win'
            ? <><strong>{record.name || 'عضو'}</strong> كسب <strong>{ar(record.win)}</strong> عملة</>
            : <><strong>{record.fromName || 'عضو'}</strong> أرسل <bdi>{gift?.name || 'هدية'}</bdi> <bdi>×{ar(record.n || 1)}</bdi> إلى <strong>{record.toName || 'عضو'}</strong></>}
          <small>{kind === 'win' ? [games[record.game] || 'مكسب لعبة', location].filter(Boolean).join(' · ') : location || 'غرفة صوتية'}</small>
        </div>
      </article>
    })}
    {!items.length && <p className="v-activity-empty">{activity.loading ? 'جاري تحميل النشاط…' : activity.failed ? 'تعذّر تحميل النشاط' : selected === 'gifts' ? 'لسه مفيش هدايا في الغرفة' : 'لسه مفيش نشاط'}</p>}
    {activity.failed && <button type="button" className="v-activity-retry" onClick={activity.retry}>إعادة التحميل</button>}
  </div>
}
