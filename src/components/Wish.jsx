// 🎯 أمنية الغرفة (هدف هدايا يومي، والموجودين بياخدوا كوينز لما يكمل)
// 📣 شريط الهدايا: أي هدية في أي غرفة بتظهر فوق للكل (مين بعت لمين)، والكبيرة بتفضل أطول
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { pb, live } from '../pb/client.js'
import { useAuth } from '../auth.jsx'
import { giftOf } from '../gifts.js'
import { ar } from '../utils.js'
import { useRoomAnnouncements, useRoomSpeedMode } from '../roomAnnouncements.js'
import { fmtC, fmtCs } from '../cu.js'

export const BIG_GIFT = 500 // من إيزيس وطالع

// حالة الأمنية + الهدايا اللي جات لكل واحد في الغرفة النهارده. tick() بعد أي هدية
export function useWish(room) {
  const [w, setW] = useState(null)
  const t = useRef(null)
  const load = useRef(() => {})
  load.current = () => pb.send(`/api/kemet/wish?room=${encodeURIComponent(room)}`, {}).then(setW).catch(() => {})
  useEffect(() => {
    if (!room) return
    load.current()
    const iv = setInterval(() => load.current(), 60000)
    return () => { clearInterval(iv); clearTimeout(t.current) }
  }, [room])
  const tick = () => { clearTimeout(t.current); t.current = setTimeout(() => load.current(), 700) }
  return { w, tick }
}

// لما مستوى يكمل وانت موجود: احتفال صغير
export function useWishDone(w, showToast) {
  const prev = useRef(null)
  useEffect(() => {
    if (!w) return
    if (prev.current !== null && w.level > prev.current && w.doneCoins) showToast(`🎯 أمنية الغرفة اتحققت! 🎉 كل الموجودين خدوا ${fmtC(w.doneCoins)} كوين 🪙`)
    prev.current = w.level
  }, [w?.level]) // eslint-disable-line react-hooks/exhaustive-deps
}

export function WishBar({ w, onGift, dark }) {
  if (!w) return null
  const all = w.level >= w.max
  const pct = all ? 100 : Math.min(100, Math.round((w.n / w.goal) * 100))
  return (
    <button type="button" className={`wish-bar ${dark ? 'wish-dark' : ''} ${all ? 'wish-all' : ''}`} onClick={onGift} disabled={all || !onGift}>
      <span className="wish-ic" aria-hidden="true">🎯</span>
      <span className="wish-body">
        <span className="wish-t">
          {all ? <b>خلّصتوا أماني النهارده كلها 👑</b> : <><b>أمنية الغرفة</b> <small>المستوى {ar(w.level + 1)}/{ar(w.max)}</small></>}
          {!all && <span className="wish-n">🪙 {fmtCs(w.n)}/{fmtCs(w.goal)}</span>}
        </span>
        <span className="wish-track"><i style={{ width: `${pct}%` }} /></span>
        {!all && <span className="wish-sub">لما تكمل: كل الموجودين ياخدوا {fmtC(w.reward)} كوين 🎁</span>}
      </span>
    </button>
  )
}

// عدد الكوينز اللي جات لكل واحد قاعد على كرسي
export function SeatGot({ n }) {
  if (!n) return null
  return <span className="vs-got">🎁 {fmtCs(n)}</span>
}

function where(g) {
  if (g.kind === 'live') return `/live/${g.room}`
  if (g.kind === 'voice') return `/voice/${g.room}`
  if (g.kind === 'room') return `/rooms/${g.room}`
  return ''
}

export function BigGiftBanner() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const loc = useLocation()
  const announcements = useRoomAnnouncements(user?.uid)
  const speedMode = useRoomSpeedMode(user?.uid) && loc.pathname.startsWith('/voice/')
  const mutedInRoom = loc.pathname.startsWith('/voice/') && !announcements
  const [cur, setCur] = useState(null)
  const q = useRef([])
  const timer = useRef(null)
  const shown = useRef(null)
  const path = useRef(loc.pathname)
  path.current = loc.pathname
  useEffect(() => {
    if (!user || mutedInRoom) return
    // الهدية الكبيرة بتفضل أطول، والصغيرة بتعدّي بسرعة علشان الشريط مايزحمش
    const next = () => {
      const g = q.current.shift() || null
      shown.current = g; setCur(g ? { ...g } : null)
      timer.current = g ? setTimeout(next, (g.price || 0) >= BIG_GIFT ? 6500 : 3500) : null
    }
    const same = (a, b) => a && b && a.by === b.by && a.to === b.to && a.gift === b.gift && a.room === b.room
    const off = live('gifts', '*', (ev) => {
      const g = ev.record
      if (ev.action !== 'create' || !g || !g.kind) return
      // لو انت في نفس المكان، الهدية بتظهر عندك أصلًا بالأنيميشن والأسامي
      if (where(g) === path.current) return
      const n = g.n || 1
      // نفس الهدية من نفس الشخص لنفس الشخص ورا بعض = شريط واحد بعدّاد
      if (same(shown.current, g)) { shown.current.n = (shown.current.n || 1) + n; setCur({ ...shown.current }); return }
      const last = q.current[q.current.length - 1]
      if (same(last, g)) { last.n = (last.n || 1) + n; last.price = (last.price || 0) + (g.price || 0); return }
      q.current.push({ ...g, n })
      // لو الطابور زحم: نشيل أقدم هدية صغيرة
      if (q.current.length > 8) { const i = q.current.findIndex((x) => (x.price || 0) < BIG_GIFT); q.current.splice(i >= 0 ? i : 0, 1) }
      if (!timer.current) next()
    }, { filter: "kind!=''" })
    return () => { off?.(); clearTimeout(timer.current); timer.current = null; q.current = []; shown.current = null; setCur(null) }
  }, [user?.uid, mutedInRoom]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!cur || mutedInRoom) return null
  const g = giftOf(cur.gift)
  const to = where(cur)
  const big = (cur.price || 0) >= BIG_GIFT
  return (
    <button type="button" key={cur.id} className={`biggift ${big ? '' : 'biggift-sm'} ${speedMode ? 'biggift-static' : ''}`} onClick={() => { if (to) navigate(to) }}>
      <span className="biggift-ic">{g?.img ? <img src={g.img} alt="" /> : g?.e || '🎁'}</span>
      <span className="biggift-t"><b>{cur.fromName || 'مجهول'}</b> أهدى {g?.name || 'هدية'}{cur.n > 1 ? <i className="biggift-n"> ×{ar(cur.n)}</i> : null} لـ <b>{cur.toName}</b></span>
      {to && <span className="biggift-go">{cur.kind === 'live' ? '🔴 شوف' : 'ادخل'} ›</span>}
    </button>
  )
}
