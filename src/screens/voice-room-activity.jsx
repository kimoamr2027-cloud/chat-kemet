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

// 👆 سحب بالإيد يمين/شمال على الشات أو النشاط أو شريط التبويبات بينقل بين «الكل» و«الهدايا» و«الدردشة»
// الصفحة عربي: «الهدايا» على شمال «الكل»، فالسحب لليمين بيروح للي بعده والسحب للشمال بيرجع
// المحتوى بيتحرك مع الصباع، والخط اللي تحت التبويب بيمشي معاه، ولما تسيب: يا ينقل يا يرجع مكانه
// (حالة اللمسة برّه الريندر: الشات بيتحدّث كتير وإحنا بنسحب)
const touch = { x: 0, y: 0, t: 0, on: false, axis: '', el: null, dx: 0 }
const setDrag = (f) => document.documentElement.style.setProperty('--v-tab-drag', String(f))
function paint(el, dx) {
  if (!el) return
  el.style.transition = 'none'
  el.style.transform = dx ? `translateX(${dx}px)` : ''
  el.style.opacity = dx ? String(Math.max(0.45, 1 - Math.abs(dx) / 500)) : ''
}
function settle(el, from) {
  if (!el) return
  el.style.transition = 'transform .22s ease-out, opacity .22s ease-out'
  if (from) { el.style.transform = `translateX(${from}px)`; el.style.opacity = '0.4'; void el.offsetWidth; el.style.transition = 'transform .24s ease-out, opacity .24s ease-out' }
  el.style.transform = ''; el.style.opacity = ''
}
export function swipeTabs(selected, onSelect, moveContent = true) {
  const idx = tabs.findIndex(([id]) => id === selected)
  return {
    onTouchStart: (e) => {
      const t = e.touches[0]
      if (!t || e.touches.length > 1) { touch.on = false; return }
      Object.assign(touch, { x: t.clientX, y: t.clientY, t: Date.now(), on: true, axis: '', dx: 0, el: moveContent ? e.currentTarget : null })
    },
    onTouchMove: (e) => {
      if (!touch.on) return
      const t = e.touches[0]
      if (!t) return
      const dx = t.clientX - touch.x, dy = t.clientY - touch.y
      if (!touch.axis) {
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return
        touch.axis = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y'
      }
      if (touch.axis !== 'x') return
      const w = (e.currentTarget.offsetWidth || 360)
      // في الأطراف (مفيش تبويب بعده) الحركة بتبقى تقيلة
      const edge = (dx > 0 && idx === tabs.length - 1) || (dx < 0 && idx === 0)
      touch.dx = edge ? dx / 3 : dx
      paint(touch.el, touch.dx)
      setDrag(Math.max(-1, Math.min(1, touch.dx / w)))
    },
    onTouchEnd: () => {
      if (!touch.on) return
      touch.on = false
      const el = touch.el, dx = touch.dx
      setDrag(0)
      if (touch.axis !== 'x') return
      const fast = Math.abs(dx) / Math.max(1, Date.now() - touch.t) > 0.35
      const i = idx + (dx > 0 ? 1 : -1)
      if ((Math.abs(dx) > 60 || (fast && Math.abs(dx) > 25)) && i >= 0 && i < tabs.length) {
        if (el) { el.style.transform = ''; el.style.opacity = ''; el.style.transition = '' }
        onSelect(tabs[i][0])
        // التبويب الجديد بيدخل من الناحية التانية
        requestAnimationFrame(() => {
          const next = document.querySelector('.v-room-chat:not([hidden]), .v-activity-feed')
          settle(next, dx > 0 ? -60 : 60)
        })
      } else settle(el)
    },
    onTouchCancel: () => { touch.on = false; setDrag(0); settle(touch.el) },
  }
}

export function VoiceActivityTabs({ selected, onSelect, muted, onToggleSound, open = true, onToggle, fresh }) {
  const idx = Math.max(0, tabs.findIndex(([id]) => id === selected))
  const toggle = onToggle && <button type="button" className={`v-activity-toggle${fresh ? ' has-dot' : ''}`} aria-expanded={open}
    aria-label={open ? 'اقفل الكل والهدايا والدردشة' : 'افتح الكل والهدايا والدردشة'} onClick={onToggle}>
    {/* 👁 عين: دوسة تخفي ودوسة تظهر (من غير أسهم) */}
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.8" />
      {!open && <path d="M4 4l16 16" />}
    </svg>
  </button>
  if (!open) return <div className="v-activity-toolbar v-activity-closed" dir="rtl">{toggle}</div>
  return <div className="v-activity-toolbar" dir="rtl">
    {toggle}
    <div className="v-activity-tabs" role="group" aria-label="نشاط الغرفة" style={{ '--v-tab-i': idx }} {...swipeTabs(selected, onSelect, false)}>
      {tabs.map(([id, label]) => <button type="button" key={id} aria-pressed={selected === id} onClick={() => onSelect(id)}>{label}</button>)}
      <i className="v-activity-ind" aria-hidden="true" />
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
