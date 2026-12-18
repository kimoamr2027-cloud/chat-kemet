// ⚡ جاكبوت هدايا الحظ (شكل النيون) + شريط مكاسب الحظ + إعدادات الأدمن
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { live } from '../pb/client.js'
import { useAuth } from '../auth.jsx'
import { useAvatar } from '../dm.js'
import { colorIndex } from '../rooms.js'
import { giftOf } from '../gifts.js'
import { ar } from '../utils.js'
import { Avatar } from './ui.jsx'
import { fmtCoins } from './Coins.jsx'
import { useRoomAnnouncements } from '../roomAnnouncements.js'
import { useJackpot, clock, JP_SPLIT, GAME_NAMES, jackpotAdmin, setJackpotAdmin } from '../jackpot.js'
import './jackpot.css'

function useTick(on) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!on) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [on])
  return now
}
const kLabel = (j) => (j?.rnd ? '⚡ ممكن ينزل في أي لحظة' : null)
const span = (mins) => (mins >= 60 ? `كل ${ar(mins / 60)} ساعة` : `كل ${ar(mins)} دقيقة`)

// 🔹 الشريط الصغير في الغرفة الصوتية (بيفتح التفاصيل)
export function JackpotPill() {
  const s = useJackpot()
  const [open, setOpen] = useState(false)
  const j = s?.h?.on ? s.h : s?.d
  const now = useTick(!!j?.end)
  if (!s || (!s.h?.on && !s.d?.on)) return null
  return (
    <>
      <button type="button" className="jp-pill" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <span className="jp-pill-t">⏳ جاكبوت</span>
        <b><i className="jp-coin" aria-hidden="true" />{fmtCoins(j?.pool || 0)}</b>
        <span className="jp-pill-time">{j?.end ? clock(j.end - now) : '⚡ أي لحظة'}</span>
        <span className="jp-pill-go" aria-hidden="true">›</span>
      </button>
      {open && <JackpotSheet s={s} onClose={() => setOpen(false)} />}
    </>
  )
}

function Top({ x, rank }) {
  const src = useAvatar(x?.uid || '')
  return (
    <div className={`jp-t ${rank === 1 ? 'one' : ''}`}>
      <span className="jp-f">
        {x ? (x.uid ? <Avatar text={(x.name || '؟').charAt(0)} c={colorIndex(x.uid)} size={rank === 1 ? 58 : 46} round src={src || undefined} /> : <span className="jp-anon">🎭</span>) : <span className="jp-empty">؟</span>}
      </span>
      <span className="jp-rank">TOP{ar(rank)}</span>
      <small>{x ? x.name || 'عضو' : '—'}</small>
      {x ? <em>{fmtCoins(x.amt)}</em> : <em>{ar(JP_SPLIT[rank - 1])}٪</em>}
    </div>
  )
}

// 🔸 التفاصيل: نفس شكل النيون اللي اخترته
export function JackpotSheet({ s, onClose }) {
  const [kind, setKind] = useState(s?.h?.on ? 'h' : 'd')
  const j = s?.[kind] || {}
  const now = useTick(!!j.end)
  const top = j.top || []
  // ترتيب العرض: ٥ ٣ ١ ٢ ٤ (الأول في النص)
  const order = [5, 3, 1, 2, 4]
  return (
    <div className="jp-back" role="dialog" aria-modal="true" aria-label="الجاكبوت" onClick={onClose}>
      <div className="jp-sheet" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="jp-x" aria-label="اقفل" onClick={onClose}>✕</button>
        <div className="jp-card">
          <span className="jp-spark s1" aria-hidden="true">✨</span><span className="jp-spark s2" aria-hidden="true">✨</span>
          <span className="jp-title">⏳ {kind === 'h' ? 'جاكبوت الحظ' : 'الجاكبوت اليومي'}</span>
          <div className="jp-pool"><i className="jp-coin" aria-hidden="true" />{fmtCoins(j.pool || 0)}</div>
          <div className="jp-time">{!j.on && !j.id ? 'واقف دلوقتي' : j.end ? clock(j.end - now) : kLabel(j) || '⚡ ممكن ينزل في أي لحظة'}</div>
          <div className="jp-tops">{order.map((r) => <Top key={r} rank={r} x={top[r - 1]} />)}</div>
          <div className="jp-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={kind === 'h'} className={kind === 'h' ? 'on' : ''} onClick={() => setKind('h')}>جاكبوت الحظ</button>
            <button type="button" role="tab" aria-selected={kind === 'd'} className={kind === 'd' ? 'on' : ''} onClick={() => setKind('d')}>يومي</button>
          </div>
        </div>
        <p className="jp-mine">هداياك المحظوظة في الجولة دي: <b>{fmtCoins(j.mine || 0)}</b>{(j.mine || 0) < (s?.min || 100) ? ` · محتاج ${fmtCoins((s?.min || 100) - (j.mine || 0))} كمان علشان تدخل` : ' · انت داخل ✅'}</p>
        <ul className="jp-rules">
          <li>🍀 كل هدية محظوظة بتحط {kind === 'h' ? '٢٪' : '١٪'} من تمنها في الجاكبوت (من السيستم، مش زيادة عليك)</li>
          <li>🏆 أعلى ٥ بيقسموه: ٤٠٪ · ٢٥٪ · ١٥٪ · ١٢٪ · ٨٪ كوينز حظ</li>
          <li>✅ لازم تبعت هدايا محظوظة بـ {fmtCoins(s?.min || 100)} عملة على الأقل في الجولة</li>
          <li>{j.rnd ? '🎲 ميعاد الصرف عشوائي ومحدش يعرفه' : '⏰ الصرف أول ما العداد يخلص'}</li>
        </ul>
        {s?.last?.length > 0 && (
          <div className="jp-last">
            <b>آخر الكسبانين</b>
            {s.last.slice(0, 5).map((w, i) => <div key={i}><span>{w.kind === 'h' ? '⚡' : '🌙'} {w.name || 'عضو'}</span><em>#{ar(w.rank)} · {fmtCoins(w.amount)} 🍀</em></div>)}
          </div>
        )}
      </div>
    </div>
  )
}

// 🍀 بانر الجاكبوت فوق لوحة الهدايا (تبويب «محظوظ»): المبلغ + العداد + أعلى ٥، ودوسة بتفتح التفاصيل
export function JackpotBanner() {
  const s = useJackpot()
  const [open, setOpen] = useState(false)
  const j = s?.h?.on ? s.h : s?.d
  const now = useTick(!!j?.end)
  if (!s || (!s.h?.on && !s.d?.on)) return null
  const top = j?.top || []
  return (
    <>
      <button type="button" className="jp-gb" onClick={() => setOpen(true)} aria-label="تفاصيل الجاكبوت">
        <span className="jp-gb-t">⏳ {s.h?.on ? 'جاكبوت الحظ' : 'الجاكبوت اليومي'}</span>
        <b className="jp-gb-pool"><i className="jp-coin" aria-hidden="true" />{fmtCoins(j?.pool || 0)}</b>
        <span className="jp-gb-time">{j?.end ? clock(j.end - now) : '⚡ أي لحظة'}</span>
        <span className="jp-tops jp-gb-tops">{[5, 3, 1, 2, 4].map((r) => <Top key={r} rank={r} x={top[r - 1]} />)}</span>
      </button>
      {open && <JackpotSheet s={s} onClose={() => setOpen(false)} />}
    </>
  )
}

// 📣 شريط مكاسب الحظ للكل (تحت شريط الهدايا)
export function LuckRibbon() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const loc = useLocation()
  const announcements = useRoomAnnouncements(user?.uid)
  const muted = loc.pathname.startsWith('/voice/') && !announcements
  const [cur, setCur] = useState(null)
  const q = useRef([])
  const timer = useRef(null)
  useEffect(() => {
    if (!user || muted) return
    const next = () => {
      const f = q.current.shift() || null
      setCur(f)
      timer.current = f ? setTimeout(next, 5000) : null
    }
    const off = live('luck_feed', '*', (ev) => {
      if (ev.action !== 'create' || !ev.record) return
      q.current.push(ev.record)
      if (q.current.length > 6) q.current.shift()
      if (!timer.current) next()
    })
    return () => { off?.(); clearTimeout(timer.current); timer.current = null; q.current = []; setCur(null) }
  }, [user?.uid, muted]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!cur || muted) return null
  const to = cur.room ? `/voice/${cur.room}` : ''
  const here = to && loc.pathname === to
  let ic = '⚡', text
  if (cur.kind === 'lg') {
    const g = giftOf(cur.gift)
    ic = g?.img ? <img src={g.img} alt="" /> : g?.e || '🍀'
    text = <><b>{cur.name || 'عضو'}</b> بعت {g?.name || 'هدية'} 🍀 وكسب <i>×{ar(cur.x)}</i> = <b>{fmtCoins(cur.amount)}</b></>
  } else if (cur.kind === 'game') {
    ic = '🎰'
    text = <><b>{cur.name || 'عضو'}</b> كسب <b>{fmtCoins(cur.amount)}</b> في {GAME_NAMES[cur.game] || 'لعبة حظ'} <i>×{ar(cur.x)}</i></>
  } else {
    text = <><b>{cur.name || 'عضو'}</b> كسب <b>{fmtCoins(cur.amount)}</b> من {cur.kind === 'd' ? 'الجاكبوت اليومي' : 'جاكبوت الحظ'} <i>#{ar(cur.rank)}</i></>
  }
  return (
    <button type="button" key={cur.id} className="luckrib" onClick={() => { if (to && !here) navigate(to) }}>
      <span className="luckrib-ic">{ic}</span>
      <span className="luckrib-t">{text}</span>
      {to && !here ? <span className="luckrib-go">ادخل ›</span> : <span className="luckrib-go">🎉</span>}
    </button>
  )
}

// ⚙️ الأدمن: تشغيل/إيقاف، المدة، الوضع العشوائي، ساعة اليومي، وسجل التغييرات
export function JackpotAdmin({ showToast }) {
  const [d, setD] = useState(null)
  const [busy, setBusy] = useState(false)
  const load = () => jackpotAdmin().then(setD).catch(() => setD({ error: true }))
  useEffect(() => { load() }, [])
  if (!d) return <p className="jpa-note">جاري التحميل…</p>
  if (d.error) return <p className="jpa-note">مقدرناش نجيب الإعدادات</p>
  const save = (body) => {
    setBusy(true)
    setJackpotAdmin(body).then(() => { showToast?.('اتحفظ ✅ وهيشتغل من الجولة الجاية'); return load() })
      .catch((e) => showToast?.(e?.response?.message || 'ماتحفظش، جرب تاني')).finally(() => setBusy(false))
  }
  const open = (k) => (d.open || []).find((r) => r.kind === k)
  return (
    <div className="jpa">
      <p className="jpa-note">⚠️ أي تغيير بيشتغل من <b>الجولة الجاية</b>، والجولة اللي شغالة بتكمل بميعادها. وكل تغيير بيتسجل باسمك.</p>
      <section className="jpa-box">
        <h3>⚡ جاكبوت الحظ</h3>
        <label className="jpa-row"><span>شغال</span><input type="checkbox" checked={!!d.h.on} disabled={busy} onChange={(e) => save({ h: { on: e.target.checked } })} /></label>
        <label className="jpa-row"><span>المدة</span>
          <select value={d.h.mins} disabled={busy} onChange={(e) => save({ h: { mins: +e.target.value } })}>
            {(d.mins || [30, 60, 120, 180]).map((m) => <option key={m} value={m}>{span(m)}</option>)}
          </select>
        </label>
        <label className="jpa-row"><span>🎲 ميعاد عشوائي (محدش يعرفه)</span><input type="checkbox" checked={!!d.h.rnd} disabled={busy} onChange={(e) => save({ h: { rnd: e.target.checked } })} /></label>
        {open('h') && <small className="jpa-cur">الجولة الحالية: {fmtCoins(open('h').pool)} · {span(open('h').mins)}{open('h').rnd ? ' · عشوائي' : ''}</small>}
      </section>
      <section className="jpa-box">
        <h3>🌙 الجاكبوت اليومي</h3>
        <label className="jpa-row"><span>شغال</span><input type="checkbox" checked={!!d.d.on} disabled={busy} onChange={(e) => save({ d: { on: e.target.checked } })} /></label>
        <label className="jpa-row"><span>🎲 ميعاد عشوائي</span><input type="checkbox" checked={!!d.d.rnd} disabled={busy} onChange={(e) => save({ d: { rnd: e.target.checked } })} /></label>
        {!d.d.rnd && (
          <label className="jpa-row"><span>ساعة الصرف (توقيت القاهرة)</span>
            <select value={d.d.hour} disabled={busy} onChange={(e) => save({ d: { hour: +e.target.value } })}>
              {Array.from({ length: 24 }, (_, i) => <option key={i} value={i}>{String(i).padStart(2, '0')}:00</option>)}
            </select>
          </label>
        )}
        {open('d') && <small className="jpa-cur">الجولة الحالية: {fmtCoins(open('d').pool)}{open('d').rnd ? ' · عشوائي' : ''}</small>}
      </section>
      <section className="jpa-box">
        <h3>📝 سجل التغييرات</h3>
        {!d.log?.length ? <small className="jpa-cur">مفيش تغييرات لسه</small> : d.log.map((l, i) => (
          <div key={i} className="jpa-log"><b>{l.name || l.by}</b><span>{l.ch}</span><small>{new Date(l.at).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo' })}</small></div>
        ))}
      </section>
    </div>
  )
}
