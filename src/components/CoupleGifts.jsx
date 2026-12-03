// 💞 هدايا الكابلز: العضو بيبعت فيديو للي مرتبط بيه، والفيديو فيه صورة واسم الاتنين
import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth.jsx'
import { pb } from '../pb/client.js'
import { useUser } from '../dm.js'
import { useCouple } from '../perks.js'
import { CGIFTS, cgiftInfo } from '../couplegifts.js'
import { fmtCoins } from './Coins.jsx'
import { colorIndex } from '../rooms.js'
import { tint, ar } from '../utils.js'
import { Link } from 'react-router-dom'
import { createPortal } from 'react-dom'
import { Sheet } from './ui.jsx'
import { track } from './Entries.jsx'

const IS_PB = import.meta.env.VITE_BACKEND === 'pb'
const errMsg = (e) => e?.response?.message || 'حصلت مشكلة، جرب تاني'
// الهدايا اللي اشتغلت خلاص جوه غرفة — علشان ماتشتغلش تاني للي اتبعتتله
const shown = new Set()
const markSeen = (id) => pb.send('/api/kemet/cgift/seen', { method: 'POST', body: { id }, requestKey: null }).catch(() => {})

// مين في الدايرة الشمال (الراجل في الفيديو) ومين في اليمين
export function seatPair(a, b) {
  if (a?.gender === 'female' && b?.gender !== 'female') return [b, a]
  if (b?.gender === 'male' && a?.gender !== 'male') return [b, a]
  return [a, b]
}

function Face({ p, ar, elRef }) {
  const [bg, fg] = tint(colorIndex(p?.uid || ''))
  return (
    <span ref={elRef} className="ent-face trk" style={{ aspectRatio: ar ? String(ar) : undefined, background: p?.avatar ? undefined : bg, color: fg }}>
      {p?.avatar ? <img src={p.avatar} alt="" /> : String(p?.name || '؟').charAt(0)}
    </span>
  )
}

// الفيديو بصورتين واسمين — people: [شمال, يمين] كل واحد { uid, name, avatar }
export function CoupleVideo({ id, people, onDone }) {
  const g = cgiftInfo(id)
  const vid = useRef(null)
  const f0 = useRef(null), f1 = useRef(null), p0 = useRef(null), p1 = useRef(null)
  useEffect(() => {
    if (!g) { onDone?.(); return undefined }
    const v = vid.current
    if (v) { v.muted = false; v.volume = 0.9; v.play().catch(() => { v.muted = true; v.play().catch(() => onDone?.()) }) }
    const t = setTimeout(() => onDone?.(), g.ms + 2500) // لو الفيديو علّق
    let raf = 0
    const tick = () => {
      const x = vid.current
      if (x && !x.paused) {
        const ms = x.currentTime * 1000
        track(f0.current, g.faces[0].path, ms); track(f1.current, g.faces[1].path, ms)
        track(p0.current, g.plates[0].path, ms, g.plates[0].fs || 0.15); track(p1.current, g.plates[1].path, ms, g.plates[1].fs || 0.15)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => { clearTimeout(t); cancelAnimationFrame(raf) }
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!g) return null
  return (
    <div className="ent-fx cg-fx" onClick={() => onDone?.()}>
      <div className="ent-box">
        <video ref={vid} src={g.video} playsInline preload="auto" onEnded={() => onDone?.()} onError={() => onDone?.()} />
        <Face p={people[0]} ar={g.faces[0].ar} elRef={f0} />
        <Face p={people[1]} ar={g.faces[1].ar} elRef={f1} />
        {[0, 1].map((i) => (
          <b key={i} ref={i ? p1 : p0} className={`ent-name trk ${g.plates[i].ink ? `ink-${g.plates[i].ink}` : ''}`}>{String(people[i]?.name || '').slice(0, 16)}</b>
        ))}
      </div>
    </div>
  )
}

// 🛍 خانة «هدايا الكابلز» في المتجر
export function CoupleShop({ wallet, admin, showToast, Coin }) {
  const { user, profile } = useAuth()
  const couple = useCouple(user.uid)
  const partner = useUser(couple?.partner || null)
  const [pick, setPick] = useState(CGIFTS[0].id)
  const [show, setShow] = useState(false)
  const [ask, setAsk] = useState(false)
  const [busy, setBusy] = useState(false)
  const g = cgiftInfo(pick)
  const me = { uid: user.uid, name: profile?.name || 'انت', avatar: profile?.avatar, gender: profile?.gender }
  const him = couple ? { uid: couple.partner, name: partner?.name || couple.partnerName || '؟', avatar: partner?.avatar, gender: partner?.gender } : { uid: 'x', name: 'حبيبك', gender: me.gender === 'female' ? 'male' : 'female' }
  const people = seatPair(me, him)
  async function send() {
    if (!admin && (wallet?.coins ?? 0) < g.price) { setAsk(false); return showToast('رصيدك مش مكفي 🪙') }
    setBusy(true)
    try {
      await pb.send('/api/kemet/cgift/send', { method: 'POST', body: { id: pick } })
      setAsk(false); setShow(true)
      showToast(`💞 وصلت «${g.name}» لـ ${him.name}`)
    } catch (e) { showToast(errMsg(e)) }
    setBusy(false)
  }
  return (
    <div className="store">
      <div className="cg-head">
        <b>💞 هدايا الكابلز</b>
        <small>{couple ? `هدية فيها صورتك وصورة ${him.name} وأساميكم، بتشتغل عندكم انتو الاتنين` : 'لازم تكون مرتبط بحد 💍 علشان تبعت هدية كابلز — تقدر تجرّب شكلها دلوقتي'}</small>
      </div>
      <div className="ent-grid">
        {CGIFTS.map((x) => (
          <button key={x.id} type="button" className={`ent-item ${pick === x.id ? 'on' : ''}`} onClick={() => setPick(x.id)}>
            <img src={x.poster} alt="" loading="lazy" />
            <b>{x.name}</b>
            <span><Coin size="sm" /> {fmtCoins(x.price)}</span>
          </button>
        ))}
      </div>
      <button type="button" className="ent-try" onClick={() => setShow(true)}>▶️ شوف الهدية بصوركم</button>
      {couple
        ? <button type="button" className="btn-primary" disabled={busy} onClick={() => setAsk(true)}>💞 ابعتها لـ {him.name} — <Coin size="sm" /> {admin ? 'ببلاش' : fmtCoins(g.price)}</button>
        : <small className="store-note">اربط مع حد من «💍 خواتم» الأول، وبعدها تقدر تبعتله الهدايا دي.</small>}
      {ask && (
        <div className="ent-ask" role="dialog">
          <p>تبعت «{g.name}» لـ {him.name} بـ {admin ? 'ببلاش' : `${fmtCoins(g.price)} كوين`}؟</p>
          <div><button type="button" className="btn-primary" disabled={busy} onClick={send}>أيوه ابعت 💞</button><button type="button" className="gift-cancel" onClick={() => setAsk(false)}>لأ</button></div>
        </div>
      )}
      <small className="store-note">الهدية بتشتغل عندك أول ما تبعتها، وعند {couple ? him.name : 'اللي انت مرتبط بيه'} أول ما يفتح كيمت، وبيوصله إشعار.</small>
      {show && <CoupleVideo key={pick + Date.now()} id={pick} people={people} onDone={() => setShow(false)} />}
    </div>
  )
}

// 📬 لما توصلك هدية كابلز: بتشتغل لوحدها مرة واحدة (أول ما تفتح أو لحظة ما توصل)
export function CoupleGiftKeeper() {
  const { user, profile } = useAuth()
  const [q, setQ] = useState([])
  const uid = user?.uid
  useEffect(() => {
    if (!IS_PB || !uid) return undefined
    let dead = false
    const load = () => pb.collection('cgifts').getFullList({ filter: pb.filter('to = {:u} && seen = false', { u: uid }), sort: 'created', requestKey: null })
      .then((rs) => { if (!dead) setQ(rs.map((r) => ({ id: r.id, gift: r.gift, from: r.from, fromName: r.fromName }))) }).catch(() => {})
    load()
    let un = null
    pb.collection('cgifts').subscribe('*', (ev) => { if (ev.record?.to === uid) load() }).then((u) => { if (dead) u(); else un = u }).catch(() => {})
    return () => { dead = true; if (un) un() }
  }, [uid])
  const cur = q.find((x) => !shown.has(x.id))
  const from = useUser(cur?.from || null)
  if (!cur || !uid) return null
  const done = () => {
    shown.add(cur.id); markSeen(cur.id)
    setQ((l) => l.filter((x) => x.id !== cur.id))
  }
  // نستنى بيانات اللي بعت (صورته) قبل ما نشغّل
  if (!from) return null
  const people = seatPair(
    { uid: cur.from, name: from.name || cur.fromName, avatar: from.avatar, gender: from.gender },
    { uid, name: profile?.name || '', avatar: profile?.avatar, gender: profile?.gender },
  )
  return <CoupleVideo key={cur.id} id={cur.gift} people={people} onDone={done} />
}

// 🎙 جوه الغرفة الصوتية: أي هدية كابلز بتتبعت في الغرفة بتشتغل قدام الكل بصورهم وأساميهم
export function RoomCoupleGifts({ room, me }) {
  const [q, setQ] = useState([])
  useEffect(() => {
    if (!IS_PB || !room) return undefined
    let dead = false, un = null
    pb.collection('cgifts').subscribe('*', (ev) => {
      const r = ev.record
      if (ev.action !== 'create' || r?.room !== room) return
      // اللي اتبعتتله وهو في الغرفة: بتشتغل هنا بس (مش تاني لوحدها)
      if (r.to === me) { shown.add(r.id); markSeen(r.id) }
      setQ((l) => [...l, { id: r.id, gift: r.gift, from: r.from, fromName: r.fromName, to: r.to, toName: r.toName }])
    }, { filter: pb.filter('room = {:r}', { r: room }) }).then((u) => { if (dead) u(); else un = u }).catch(() => {})
    return () => { dead = true; if (un) un() }
  }, [room, me])
  const cur = q[0]
  const a = useUser(cur?.from || null)
  const b = useUser(cur?.to || null)
  if (!cur || !a || !b) return null
  const people = seatPair(
    { uid: cur.from, name: a.name || cur.fromName, avatar: a.avatar, gender: a.gender },
    { uid: cur.to, name: b.name || cur.toName, avatar: b.avatar, gender: b.gender },
  )
  return <CoupleVideo key={cur.id} id={cur.gift} people={people} onDone={() => setQ((l) => l.slice(1))} />
}

// 🎁 جوه شيت الهدايا في الغرفة: هدايا الكابلز لأي حد تختاره من «لمين؟» — بتشتغل قدام الغرفة بصورتكم وأساميكم
export function CoupleGiftPick({ room, to, toName, wallet, admin, showToast, Coin, onSent }) {
  const [armed, setArmed] = useState(null)
  const [busy, setBusy] = useState(false)
  async function send(g) {
    if (!to) return showToast('اختار شخص واحد من فوق تبعتله هدية الكابلز')
    if (!admin && (wallet?.coins ?? 0) < g.price) return showToast('رصيدك مش مكفي 🪙')
    setBusy(true)
    try { await pb.send('/api/kemet/cgift/send', { method: 'POST', body: { id: g.id, room, to } }); setArmed(null); onSent?.() } catch (e) { showToast(errMsg(e)) }
    setBusy(false)
  }
  return (
    <div className="cg-pick">
      <p className="gs-lbl">💞 هدايا الكابلز {to ? <b className="gs-who">لـ {toName}</b> : null}</p>
      {!to && <small className="cg-none">اختار شخص واحد من فوق (مش الكل ولا نفسك) — الهدية بتشتغل قدام الغرفة كلها بصورتكم وأساميكم</small>}
      <div className={`cg-row ${to ? '' : 'off'}`}>
        {CGIFTS.map((g) => (
          <div key={g.id} role="button" tabIndex={0} className={`cg-g ${armed === g.id ? 'armed' : ''}`} onClick={() => setArmed((x) => (x === g.id ? null : g.id))}>
            <img src={g.poster} alt="" loading="lazy" />
            <b>{g.name}</b>
            <small><Coin size="sm" /> {fmtCoins(g.price)}</small>
            {armed === g.id && <button type="button" className="gs-send" disabled={busy || !to} onClick={(e) => { e.stopPropagation(); send(g) }}>{busy ? '...' : 'ارسل 💞'}</button>}
          </div>
        ))}
      </div>
    </div>
  )
}

// 💞 حائط هدايا الكابلز في البروفيل: الهدايا اللي جاتله، وتدوس تعرف مين بعتها وتتفرج عليها تاني بصورهم
export function CoupleGiftWall({ uid, name, inDuo }) {
  const [rows, setRows] = useState(null)
  const [pick, setPick] = useState(null)
  const [play, setPlay] = useState(null)
  useEffect(() => {
    if (!IS_PB || !uid) return
    pb.send(`/api/kemet/cgift/wall?uid=${encodeURIComponent(uid)}`, { method: 'GET', requestKey: null }).then(setRows).catch(() => setRows([]))
  }, [uid])
  const list = (rows || []).filter((r) => cgiftInfo(r.gift))
  if (!list.length) return null
  const by = new Map()
  for (const r of list) { const x = by.get(r.gift) || { gift: r.gift, n: 0, from: [] }; x.n += r.n; x.from.push(r); by.set(r.gift, x) }
  const items = [...by.values()]
  const total = items.reduce((a, x) => a + x.n, 0)
  const g = pick && cgiftInfo(pick)
  const senders = pick ? [...(by.get(pick)?.from || [])].sort((a, b) => b.n - a.n) : []
  return (
    <div className={`gift-wall cg-wall ${inDuo ? 'in-duo' : 'card'}`}>
      <div className="gw-head"><b>💞 هدايا الكابلز</b><small>جاله {ar(total)} هدية</small></div>
      <div className="cg-wgrid">
        {items.map((x) => {
          const gi = cgiftInfo(x.gift)
          return (
            <button key={x.gift} type="button" className="cg-wi" onClick={() => setPick(x.gift)} aria-label={`${gi.name} ×${x.n}`}>
              <img src={gi.poster} alt="" loading="lazy" />
              <span>{gi.name}</span>
              <b>×{ar(x.n)}</b>
            </button>
          )
        })}
      </div>
      {g && !play && createPortal(
        <Sheet onClose={() => setPick(null)}>
          <span className="grabber" aria-hidden="true" />
          <div className="gw-pick"><span className="gw-ic gw-ic-big"><img src={g.poster} alt="" /></span><h2 className="sheet-title">{g.name}</h2></div>
          <p className="sheet-sub">مين بعت «{g.name}» لـ {name}</p>
          {senders.map((s, i) => (
            <div key={s.uid} className="top-member cg-wrow">
              <span className="top-rank">{['🥇', '🥈', '🥉'][i] || ar(i + 1)}</span>
              <Link to={`/u/${s.uid}`} className="top-name" onClick={() => setPick(null)}>{s.name}</Link>
              <span className="hbar-val">×{ar(s.n)}</span>
              <button type="button" className="cg-replay" onClick={() => setPlay({ gift: pick, from: s.uid, fromName: s.name })} aria-label="شوفها">▶️</button>
            </div>
          ))}
        </Sheet>, document.body,
      )}
      {play && createPortal(<WallReplay play={play} uid={uid} name={name} onDone={() => setPlay(null)} />, document.body)}
    </div>
  )
}

function WallReplay({ play, uid, name, onDone }) {
  const a = useUser(play.from)
  const b = useUser(uid)
  if (!a || !b) return null
  const people = seatPair(
    { uid: play.from, name: a.name || play.fromName, avatar: a.avatar, gender: a.gender },
    { uid, name: b.name || name, avatar: b.avatar, gender: b.gender },
  )
  return <CoupleVideo id={play.gift} people={people} onDone={onDone} />
}
