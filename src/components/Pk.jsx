import './room-support-board.css'
import { useVip } from '../vip.js'
// ⚔️ شريط التحدي في الغرفة الصوتية + 💪 لوحة الداعمين
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { pkAct, topSup, supportBoard, SUPPORT_TIERS, dareFor, PUNISH_MS, pkBoard, pkSideOf, usePkCfg, useRanks, pkSeason } from '../pk.js'
import { ar } from '../utils.js'
import { cv, fmtC } from '../cu.js'
import { Avatar, Sheet } from './ui.jsx'
import { Coin, fmtCoins } from './Coins.jsx'
import { useAvatar } from '../dm.js'
import { colorIndex } from '../rooms.js'
import { GIFTS } from '../gifts.js'

// نقاط التحدي = كوينز الهدايا (بوحدة العرض — cu.js)
const fmt = (n) => cv(n).toLocaleString('ar-EG-u-nu-latn')

// ⚡ الدعم السريع: دوسة على صورة المتسابق = الهدية السريعة بتاعتك على طول (العادي وردة ببلاش)
const QG_KEY = 'kemet-quick-gift'
export const QUICK_ROSE = { id: 'rose', e: '🌹', name: 'وردة ببلاش', price: 0 }
export function getQuickGift() { try { const id = localStorage.getItem(QG_KEY); return GIFTS.find((g) => g.id === id) || QUICK_ROSE } catch { return QUICK_ROSE } }
function setQuickGift(g) { try { localStorage.setItem(QG_KEY, g.id) } catch {} }

function SideFace({ uid, name, team, onTap, pops }) {
  const src = useAvatar(team ? null : uid)
  return (
    <button type="button" className="pk-face" onClick={onTap} aria-label={`ادعم ${name}`}>
      {team ? <span className="pk-team-ic">{team === 'A' ? '🔴' : '🔵'}</span>
        : <Avatar text={(name || '؟').charAt(0)} c={colorIndex(uid || '')} size={40} round src={src || undefined} uid={uid} />}
      {pops.map((p) => <i key={p.id} className="pk-pop">+{fmt(p.n)}</i>)}
    </button>
  )
}

export function PkBar({ room, pk, me, royal, showToast, act, onSupport }) {
  const doAct = act || ((body) => pkAct(room, body))
  const [, tick] = useState(0)
  const cfg = usePkCfg()
  const dblMs = (cfg.doubleSec || 0) * 1000
  const rankOf = useRanks(cfg.seasonOn && pk && !(pk.teamA || []).length ? [pk.a, pk.b] : [])
  const [cardBusy, setCardBusy] = useState(false)
  const ended = useRef('')
  const [quick, setQuick] = useState(getQuickGift)
  const [picker, setPicker] = useState(false)
  const [pops, setPops] = useState({ A: [], B: [] })
  const pop = (side, n) => {
    const id = Math.random().toString(36).slice(2)
    setPops((p) => ({ ...p, [side]: [...p[side].slice(-4), { id, n }] }))
    setTimeout(() => setPops((p) => ({ ...p, [side]: p[side].filter((x) => x.id !== id) })), 1200)
  }
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 500); return () => clearInterval(t) }, [])
  if (!pk) return null
  if (pk.status === 'invite') {
    if (pk.b === me) {
      return (
        <div className="pk-invite">
          <span>⚔️ <b>{pk.aName}</b> بيتحداك {ar(pk.mins)} دقايق!</span>
          <button type="button" className="pill-btn pill-gold" onClick={() => doAct({ action: 'accept', id: pk.id }).catch((e) => showToast(e?.response?.message || 'حصلت مشكلة'))}>قبول</button>
          <button type="button" className="pill-btn" onClick={() => doAct({ action: 'decline', id: pk.id }).catch(() => {})}>رفض</button>
        </div>
      )
    }
    return <div className="pk-invite pk-wait">⚔️ <b>{pk.aName}</b> اتحدى <b>{pk.bName}</b>… مستنيين يقبل</div>
  }
  const left = Math.max(0, Math.ceil((pk.endAt - Date.now()) / 1000))
  if (left === 0 && ended.current !== pk.id) { ended.current = pk.id; doAct({ action: 'end', id: pk.id }).catch(() => {}) }
  const a = pk.scoreA || 0, b = pk.scoreB || 0
  const pct = a + b ? (a / (a + b)) * 100 : 50
  const supA = topSup(pk.supA), supB = topSup(pk.supB)
  const isTeam = (pk.teamA || []).length > 0
  const double = dblMs > 0 && left * 1000 <= dblMs
  const mySide = pkSideOf(pk, me)
  const fx = pk.fx || {}
  const cardLeft = (k) => Math.max(0, Math.ceil(((fx[k]?.until || 0) - Date.now()) / 1000))
  const tier = (uid) => { const t = rankOf(uid)?.tier; return t ? <small className="pk-tier" title={t.name}>{t.e}</small> : null }
  const fireCard = () => {
    if (cardBusy) return
    setCardBusy(true)
    doAct({ action: 'card', id: pk.id }).then(() => showToast(`🔥 كارت الضعف شغال ${ar(cfg.cardSec)} ثانية!`)).catch((e) => showToast(e?.response?.message || 'حصلت مشكلة')).finally(() => setCardBusy(false))
  }
  const support = (side) => {
    if (!onSupport || left === 0) return
    Promise.resolve(onSupport(side, quick)).then((ok) => { if (ok !== false) pop(side, (quick.price || 1) * (double ? 2 : 1)) }).catch(() => {})
  }
  return (
    <div className={`pk-bar ${left <= 30 ? 'pk-hot' : ''}`}>
      <div className="pk-top">
        {onSupport && <SideFace uid={pk.a} name={pk.aName} team={isTeam && 'A'} onTap={() => support('A')} pops={pops.A} />}
        <span className="pk-side pk-a"><b>{tier(pk.a)}{pk.aName}</b><i>{fmt(a)}</i>{cardLeft('A') > 0 && <em className="pk-card-on">🔥×2 {ar(cardLeft('A'))}</em>}</span>
        <span className={`pk-timer ${double ? 'pk-x2' : ''}`}>{double ? '🔥×2 ' : '⚔️ '}{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span>
        <span className="pk-side pk-b">{cardLeft('B') > 0 && <em className="pk-card-on">🔥×2 {ar(cardLeft('B'))}</em>}<i>{fmt(b)}</i><b>{pk.bName}{tier(pk.b)}</b></span>
        {onSupport && <SideFace uid={pk.b} name={pk.bName} team={isTeam && 'B'} onTap={() => support('B')} pops={pops.B} />}
      </div>
      <div className="pk-track"><span className="pk-fill" style={{ width: `${pct}%` }} /></div>
      <div className="pk-sups">
        <span>{supA.map((s, i) => <em key={s.uid}>{['🥇', '🥈', '🥉'][i]} {s.name}</em>)}</span>
        <span>{supB.map((s, i) => <em key={s.uid}>{['🥇', '🥈', '🥉'][i]} {s.name}</em>)}</span>
      </div>
      <small className="pk-how">{double ? '🔥 الوقت الأخير: كل الهدايا بالضعف!' : onSupport ? '👆 دوس على صورة اللي بتحبه وادعمه على طول' : 'ادعم اللي بتحبه: الهدايا بقيمتها، والورد والقلوب بنقطة'}</small>
      {onSupport && (
        <button type="button" className="pk-quick" onClick={() => setPicker(true)}>
          ⚡ دعمك السريع: {quick.img ? <img src={quick.img} alt="" /> : quick.e} {quick.name}{quick.price ? <> · <Coin size="sm" /> {fmtCoins(quick.price)}</> : ''} ▾
        </button>
      )}
      {cfg.cardOn && mySide && !fx[mySide] && left > 0 && (
        <button type="button" className="pk-card" disabled={cardBusy} onClick={fireCard}>🔥 كارت الضعف ({ar(cfg.cardSec)} ثانية) · ببلاش</button>
      )}
      {royal && <button type="button" className="pk-stop" onClick={() => doAct({ action: 'stop', id: pk.id }).catch(() => {})}>⏹ إنهاء</button>}
      {picker && (
        <Sheet onClose={() => setPicker(false)}>
          <span className="grabber" aria-hidden="true" />
          <h2 className="sheet-title">⚡ اختار دعمك السريع</h2>
          <p className="sheet-sub">بعد كده كل دوسة على صورة المتسابق بتبعت الهدية دي على طول (والكوينز بتتخصم).</p>
          <div className="gs-grid">
            {[QUICK_ROSE, ...GIFTS.filter((x) => !x.off)].map((g) => (
              <button key={g.id} type="button" className={`gs-g ${quick.id === g.id ? 'on' : ''}`} onClick={() => { setQuick(g); setQuickGift(g); setPicker(false) }}>
                <span className="ic">{g.img ? <img src={g.img} alt="" /> : g.e}</span><b>{g.name}</b><small>{g.price ? <><Coin size="sm" /> {fmtCoins(g.price)}</> : 'ببلاش · نقطة'}</small>
              </button>
            ))}
          </div>
        </Sheet>
      )}
    </div>
  )
}

// نتيجة التحدي (بتفضل دقيقة بعد ما يخلص)
export function PkResult({ pk, onRematch }) {
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(t) }, [])
  if (!pk || pk.status !== 'done' || Date.now() - pk.endAt > PUNISH_MS + 30000) return null
  const mvp = [...topSup(pk.supA), ...topSup(pk.supB)].sort((x, y) => y.n - x.n)[0]
  const extra = (
    <>
      {mvp && <div className="pk-mvp">⭐ نجم التحدي: <b>{mvp.name}</b> ({fmt(mvp.n)} نقطة)</div>}
      {onRematch && <button type="button" className="pill-btn pill-gold pk-again" onClick={onRematch}>🔁 جولة تانية</button>}
    </>
  )
  if (pk.winner === 'draw') return <div className="pk-result">🤝 التحدي بين {pk.aName} و{pk.bName} خلص تعادل ({fmt(pk.scoreA)} – {fmt(pk.scoreB)}){extra}</div>
  const aWon = pk.winner === pk.a
  const guard = topSup(aWon ? pk.supA : pk.supB)[0]
  const punishLeft = Math.ceil((pk.endAt + PUNISH_MS - Date.now()) / 1000)
  return (
    <div className="pk-result">
      🏆 <b>{aWon ? pk.aName : pk.bName}</b> كسب التحدي! ({fmt(aWon ? pk.scoreA : pk.scoreB)} – {fmt(aWon ? pk.scoreB : pk.scoreA)})
      {guard && <> · 🛡 حارس البطل: <b>{guard.name}</b></>}
      {extra}
      {punishLeft > 0 && <div className="pk-punish">🎭 وقت العقاب ({ar(punishLeft)}): <b>{aWon ? pk.bName : pk.aName}</b> لازم {dareFor(pk)}</div>}
    </div>
  )
}
// تأثير التحدي على الكرسي: تاج للكسبان ساعة، وطماطم للخسران ١٠ دقايق
export function pkMark(last, uid) {
  if (!last || last.status !== 'done' || last.winner === 'draw' || !uid) return null
  const ago = Date.now() - last.endAt
  const side = pkSideOf(last, uid)
  if (!side) return null
  const won = (side === 'A') === (last.winner === last.a)
  if (won && ago < 3600000) return 'win'
  if (!won && ago < 600000) return 'lose'
  return null
}
// ⚔️ أبطال التحديات الأسبوع ده
export function PkBoard() {
  const [d, setD] = useState(null)
  const [sz, setSz] = useState(null)
  const cfg = usePkCfg()
  useEffect(() => { pkBoard().then(setD).catch(() => setD([])) }, [])
  useEffect(() => { if (cfg.seasonOn) pkSeason().then(setSz).catch(() => setSz(null)) }, [cfg.seasonOn])
  return (
    <>
      {cfg.seasonOn && sz && (
        <>
          <h3 className="admin-sub">🏅 موسم التحدي ({sz.season})</h3>
          <p className="game-hint">الفوز +{ar(cfg.winPts)} والخسارة −{ar(cfg.losePts)}. الرتب: {sz.tiers.map((t) => `${t.e} ${t.name}`).join(' · ')}. الموسم بيتجدد أول كل شهر.</p>
          {sz.me && <p className="game-hint">رتبتك: <b>{sz.me.tier.e} {sz.me.tier.name}</b> · {ar(sz.me.sp)} نقطة{sz.me.tier.next != null ? ` (الرتبة الجاية عند ${ar(sz.me.tier.next)})` : ''}</p>}
          {!sz.top.length ? <p className="game-hint">لسه محدش لعب الموسم ده</p> : sz.top.slice(0, 10).map((r, i) => (
            <Link key={r.uid} to={`/u/${r.uid}`} className="top-member"><span className="top-rank">{['🥇', '🥈', '🥉'][i] || ar(i + 1)}</span><span className="top-name">{r.tier.e} {r.name}</span><span className="hbar-val">{ar(r.sp)} نقطة</span></Link>
          ))}
        </>
      )}
      <h3 className="admin-sub">⚔️ أبطال التحديات (الأسبوع ده)</h3>
      <p className="game-hint">{`كل اتنين: الأول ${fmtC(200)} كوين، والتاني ${fmtC(100)}، والتالت ${fmtC(50)}`}</p>
      {!d ? <p className="game-hint">بيحمّل...</p> : !d.length ? <p className="game-hint">محدش كسب تحدي الأسبوع ده لسه</p> : d.map((r, i) => (
        <Link key={r.uid} to={`/u/${r.uid}`} className="top-member"><span className="top-rank">{['🥇', '🥈', '🥉'][i] || ar(i + 1)}</span><span className="top-name">{r.name}{r.streak >= 2 && ` 🔥${ar(r.streak)}`}</span><span className="hbar-val">{ar(r.n)} انتصار</span></Link>
      ))}
    </>
  )
}

function RankedSupporter({ member, rank, podium, onClose }) {
  const avatar = useAvatar(member.uid)
  const vip = useVip(member.uid)
  return (
    <Link to={`/u/${member.uid}`} className={`support-rank support-rank-${rank}${podium ? ' support-podium-card' : ''}`} onClick={onClose}>
      <span className="support-rank-number">{ar(rank)}</span>
      {podium ? (
        <span className="support-podium-photo">
          <Avatar text={(member.name || '؟').charAt(0)} c={colorIndex(member.uid)} />
          {avatar && <img key={avatar} src={avatar} alt="" onError={(event) => { event.currentTarget.hidden = true }} />}
        </span>
      ) : (
        <span className="support-list-portrait"><Avatar text={(member.name || '؟').charAt(0)} c={colorIndex(member.uid)} size={38} round src={avatar} /></span>
      )}
      <b>{member.name || 'عضو كيمت'}{!podium && vip > 0 && <small className="support-rank-vip" dir="ltr">VIP {vip}</small>}</b>
      <span className="support-rank-value"><Coin size="sm" />{fmtCoins(member.n)}</span>
    </Link>
  )
}

const periods = [['day', 'اليومي'], ['week', 'الأسبوعي'], ['all', 'كل الوقت']]

export function SupportBoard({ room, roomName, sound, onClose }) {
  const [period, setPeriod] = useState('week')
  const [kind, setKind] = useState('givers')
  const [data, setData] = useState(null)
  const [retry, setRetry] = useState(0)
  const stage = useRef(null)
  const [tilt, setTilt] = useState(false)
  const [tiltUnavailable, setTiltUnavailable] = useState(false)

  function setAngle(x, y) {
    stage.current?.style.setProperty('--support-x', `${x}deg`)
    stage.current?.style.setProperty('--support-y', `${y}deg`)
  }

  useEffect(() => {
    if (!tilt) return
    const orient = ({ beta, gamma }) => {
      if (beta == null || gamma == null) return
      setAngle(Math.max(-3, Math.min(3, (beta - 40) / 12)), Math.max(-4, Math.min(4, gamma / 8)))
    }
    window.addEventListener('deviceorientation', orient)
    return () => { window.removeEventListener('deviceorientation', orient); setAngle(0, 0) }
  }, [tilt])

  async function toggleTilt() {
    if (tilt) { setTilt(false); return }
    try {
      const orientation = window.DeviceOrientationEvent
      if (!orientation || (orientation.requestPermission && await orientation.requestPermission() !== 'granted')) {
        setTiltUnavailable(true)
        return
      }
      setTilt(true)
    } catch { setTiltUnavailable(true) }
  }
  useEffect(() => {
    let active = true
    supportBoard(period, room).then((value) => { if (active) setData(value) })
      .catch(() => { if (active) setData({ error: true }) })
    return () => { active = false }
  }, [period, retry, room])
  const rows = data?.[kind] || []
  const selectPeriod = (next) => {
    if (next === period) return
    sound.chime()
    setData(null)
    setPeriod(next)
  }
  return (
    <section className="support-board support-board-room" dir="rtl" role="dialog" aria-modal="true" aria-labelledby="room-support-title">
      <header className="support-board-head">
        <span aria-hidden="true">🏆</span>
        <div className="support-board-heading">
          <h2 id="room-support-title">ترتيب الداعمين</h2>
          {roomName && <p>{roomName}</p>}
        </div>
        <button type="button" aria-label="إغلاق ترتيب الداعمين" onClick={onClose}>×</button>
      </header>
      <div className="support-board-categories" role="group" aria-label="نوع الترتيب">
        <button type="button" aria-pressed={kind === 'givers'} onClick={() => { if (kind !== 'givers') { sound.chime(); setKind('givers') } }}>أكبر الداعمين</button>
        <button type="button" aria-pressed={kind === 'takers'} onClick={() => { if (kind !== 'takers') { sound.chime(); setKind('takers') } }}>الأكثر دعمًا</button>
      </div>
      <div className="support-board-periods" role="group" aria-label="فترة الترتيب">
        {periods.map(([value, label]) => <button key={value} type="button" aria-pressed={period === value} onClick={() => selectPeriod(value)}>{label}</button>)}
      </div>
      <div className="support-royal-controls">
        <button type="button" disabled={sound.unavailable} aria-pressed={sound.enabled} onClick={sound.toggle}>
          {sound.unavailable ? 'الصوت غير متاح' : 'صوت القاعة'}
        </button>
        <button type="button" disabled={tiltUnavailable} aria-pressed={tilt} onClick={toggleTilt}>
          {tiltUnavailable ? 'الإمالة غير متاحة' : 'إمالة الهاتف'}
        </button>
      </div>
      {data?.error ? <div className="support-board-message" role="status">تعذّر تحميل الترتيب <button type="button" onClick={() => { setData(null); setRetry(retry + 1) }}>جرّب تاني</button></div>
        : !data ? <p className="support-board-message" role="status">جاري تحميل الترتيب…</p>
        : rows.length === 0 ? <p className="support-board-message">لسه مفيش هدايا في الفترة دي.</p>
        : <>
          <div className="support-board-podium" ref={stage}
            onPointerMove={(event) => {
              if (tilt || event.pointerType !== 'mouse') return
              const box = event.currentTarget.getBoundingClientRect()
              setAngle(((event.clientY - box.top) / box.height - .5) * -7, ((event.clientX - box.left) / box.width - .5) * 9)
            }}
            onPointerLeave={() => { if (!tilt) setAngle(0, 0) }}>
            {[0, 1, 2].map((index) => rows[index] && <RankedSupporter key={rows[index].uid} member={rows[index]} onClose={onClose} rank={index + 1} podium />)}
          </div>
          {rows.length > 3 && <div className="support-board-list">
            {rows.slice(3).map((member, index) => <RankedSupporter key={member.uid} member={member} onClose={onClose} rank={index + 4} />)}
          </div>}
        </>}
      <details className="support-board-more">
        <summary>أبطال التحديات ومستويات الداعم</summary>
        <PkBoard />
        <p className="game-hint">{SUPPORT_TIERS.slice(1).map((t) => `${t.icon} ${t.name}: ${fmt(t.min)}`).join(' · ')}</p>
      </details>
    </section>
  )
}
