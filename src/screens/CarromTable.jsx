// 🎯 كيرم كيمت (١ ضد ١): السيرفر بيحسب الضربة بالفيزيا، والشاشة بتعيد نفس الحساب علشان تحرّكها
// انت دايمًا تحت: لو انت اللاعب التاني اللوح بيتقلب
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Back } from '../components/Icons.jsx'
import { Sheet, useToast } from '../components/ui.jsx'
import { PotLine } from '../components/Coins.jsx'
import { Pin } from '../components/LudoBits.jsx'
import { ShareWinButton } from '../components/ShareWin.jsx'
import { useAuth } from '../auth.jsx'
import { useNow } from '../presence.js'
import { ar } from '../utils.js'
import { logDiag } from '../diag.js'
import { playStep, playWin, playTurn, soundOn } from '../sound.js'
import { useTable, useTableChat, sendTableChat, leaveTable, claimWin, closeTable, joinTable, createTable, game, TURN_MS } from '../ludo.js'
import { simulate, strikerFree, BASE_X, BASE_Y, R_COIN, R_STRIKER, POCKETS, POCKET_R } from '../carromSim.js'
import { fmtC } from '../cu.js'
import { playSafe, playNoFee, PLAY_FEE_MSG } from '../playSafe.js'

const KIND = 'carrom'
const COLOR = ['w', 'b']
const COIN_AR = { w: 'العاج', b: 'الأبنوس' }

// ===== الرسم =====
function drawBoard(ctx, S) {
  const k = S / 100
  // إطار دهب
  const fr = ctx.createLinearGradient(0, 0, S, S)
  fr.addColorStop(0, '#7A4A12'); fr.addColorStop(0.5, '#E9B23A'); fr.addColorStop(1, '#6B3D0C')
  ctx.fillStyle = fr; ctx.fillRect(0, 0, S, S)
  // خشب
  const wd = ctx.createRadialGradient(S / 2, S / 2, S * 0.1, S / 2, S / 2, S * 0.7)
  wd.addColorStop(0, '#F3D9A4'); wd.addColorStop(1, '#D9B06A')
  ctx.fillStyle = wd; ctx.fillRect(2.2 * k, 2.2 * k, S - 4.4 * k, S - 4.4 * k)
  ctx.strokeStyle = 'rgba(120, 70, 20, .55)'; ctx.lineWidth = Math.max(1, 0.35 * k)
  // خطوط الضرب (اللي تحت واللي فوق)
  for (const y of BASE_Y) {
    ctx.beginPath(); ctx.moveTo(BASE_X[0] * k, (y - 3.4) * k); ctx.lineTo(BASE_X[1] * k, (y - 3.4) * k); ctx.moveTo(BASE_X[0] * k, (y + 3.4) * k); ctx.lineTo(BASE_X[1] * k, (y + 3.4) * k); ctx.stroke()
    for (const x of BASE_X) { ctx.beginPath(); ctx.arc(x * k, y * k, 3.4 * k, 0, Math.PI * 2); ctx.fillStyle = 'rgba(179, 38, 30, .55)'; ctx.fill(); ctx.stroke() }
  }
  // دايرة النص بزخرفة فرعونية (عين حورس مبسطة: دواير دهب ونجمة)
  ctx.beginPath(); ctx.arc(50 * k, 50 * k, 14 * k, 0, Math.PI * 2); ctx.stroke()
  ctx.beginPath(); ctx.arc(50 * k, 50 * k, 3.2 * k, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(179, 38, 30, .7)'; ctx.stroke()
  ctx.save(); ctx.translate(50 * k, 50 * k); ctx.fillStyle = 'rgba(160, 100, 30, .18)'
  for (let i = 0; i < 8; i++) { ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(0, -10 * k); ctx.lineTo(1.6 * k, -15 * k); ctx.lineTo(-1.6 * k, -15 * k); ctx.closePath(); ctx.fill() }
  ctx.restore()
  // أسهم الأركان
  ctx.strokeStyle = 'rgba(120, 70, 20, .45)'
  for (const [px, py] of POCKETS) { const sx = px < 50 ? 1 : -1, sy = py < 50 ? 1 : -1; ctx.beginPath(); ctx.moveTo((px + sx * 8) * k, (py + sy * 8) * k); ctx.lineTo((px + sx * 22) * k, (py + sy * 22) * k); ctx.stroke() }
  // الجيوب
  for (const [px, py] of POCKETS) {
    const g = ctx.createRadialGradient(px * k, py * k, 0, px * k, py * k, POCKET_R * k)
    g.addColorStop(0, '#000'); g.addColorStop(1, '#2A1A08')
    ctx.beginPath(); ctx.arc(px * k, py * k, POCKET_R * k, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill()
    ctx.lineWidth = 0.5 * k; ctx.strokeStyle = '#E9B23A'; ctx.stroke()
  }
}
function drawCoin(ctx, k, c, x, y, r) {
  const fill = c === 'w' ? ['#FFFDF5', '#D8CDB4'] : c === 'b' ? ['#4A4A52', '#0E0E12'] : c === 'q' ? ['#FF5A5F', '#9B0F18'] : ['#FFF1B8', '#B07A12']
  const g = ctx.createRadialGradient((x - r * 0.35) * k, (y - r * 0.35) * k, r * 0.1 * k, x * k, y * k, r * k)
  g.addColorStop(0, fill[0]); g.addColorStop(1, fill[1])
  ctx.beginPath(); ctx.arc(x * k, y * k + 0.35 * k, r * k, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fill()
  ctx.beginPath(); ctx.arc(x * k, y * k, r * k, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill()
  ctx.lineWidth = Math.max(1, 0.3 * k); ctx.strokeStyle = c === 's' ? '#7A4A12' : '#C9932A'; ctx.stroke()
  ctx.beginPath(); ctx.arc(x * k, y * k, r * 0.55 * k, 0, Math.PI * 2); ctx.strokeStyle = c === 'w' ? 'rgba(176,122,18,.6)' : c === 's' ? 'rgba(122,74,18,.8)' : 'rgba(233,178,58,.7)'; ctx.stroke()
  if (c === 's') { ctx.fillStyle = '#7A4A12'; ctx.font = `${r * 1.1 * k}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('☥', x * k, y * k + 0.2 * k) }
}

export default function CarromTable() {
  const { id } = useParams()
  const { user, profile, roles } = useAuth()
  const admin = (roles.admins || []).includes(user.uid)
  const t = useTable(id, KIND)
  const chat = useTableChat(id, KIND)
  const navigate = useNavigate()
  const now = useNow(1000)
  const [toast, showToast] = useToast()
  const me = user.uid
  const mySeat = t ? t.seats.indexOf(me) : -1
  const seated = mySeat >= 0
  const iLeft = !!t?.left?.[me]
  const flip = mySeat === 1 // انت دايمًا تحت
  const myTurn = !!t && t.status === 'playing' && t.turn === mySeat && !iLeft
  const canvas = useRef(null)
  const wrap = useRef(null)
  const [size, setSize] = useState(340)
  const [sx, setSx] = useState(50)
  const [aim, setAim] = useState(null) // { dx, dy, p }
  const [busy, setBusy] = useState(false)
  const [anim, setAnim] = useState(null) // فريمات الضربة
  const [frame, setFrame] = useState(0)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const shown = useRef(0)
  const acted = useRef('')

  // مقاس اللوح على قد الشاشة
  useEffect(() => {
    const fit = () => setSize(Math.min(440, (wrap.current?.clientWidth || 360) - 4))
    fit(); window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit)
  }, [])

  // ضربة جديدة من السيرفر → نعيد حسابها ونحرّكها
  useEffect(() => {
    const L = t?.last
    if (!L || !L.before || L.n === shown.current) return
    const first = shown.current === 0 && Date.now() - (L.at || 0) > 8000 // دخلت والضربة قديمة: من غير حركة
    shown.current = L.n
    if (first) return
    const frames = []
    simulate(L.before, { x: L.x, y: L.y, dx: L.dx, dy: L.dy, p: L.p }, (all, step) => { if (step % 2 === 0) frames.push(all.map((b) => [b.x, b.y, b.in])) })
    setAnim(frames); setFrame(0)
    if (soundOn('sound')) playStep()
  }, [t?.last?.n]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!anim) return
    if (frame >= anim.length) { const tm = setTimeout(() => setAnim(null), 120); return () => clearTimeout(tm) }
    const r = requestAnimationFrame(() => setFrame((f) => f + 1))
    return () => cancelAnimationFrame(r)
  }, [anim, frame])

  // أصوات الدور والفوز
  const prevTurn = useRef(null)
  useEffect(() => {
    if (!t) return
    if (soundOn('sound') && t.status === 'playing' && t.turn === mySeat && prevTurn.current !== `${t.turn}-${t.shotN}` && prevTurn.current !== null) playTurn()
    if (soundOn('sound') && t.status === 'done' && prevTurn.current && !prevTurn.current.startsWith('done')) playWin()
    prevTurn.current = t.status === 'done' ? 'done' : `${t.turn}-${t.shotN}`
  }, [t?.turn, t?.shotN, t?.status]) // eslint-disable-line react-hooks/exhaustive-deps

  // الدور بيعدّي لو صاحبه اتأخر أو خرج، وآخر واحد فاضل يكسب
  useEffect(() => {
    if (!t || t.status !== 'playing' || !seated || iLeft) return
    const key = `${t.turn}-${t.shotN}`
    const active = t.seats.filter((u) => !t.left?.[u])
    if (active.length === 1 && active[0] === me && acted.current !== 'claim') { acted.current = 'claim'; claimWin(t).catch((e) => logDiag('carrom.claim', e)); return }
    const cur = t.seats[t.turn]
    if (cur === me) return
    const late = now > (t.turnAt?.toMillis?.() || now) + TURN_MS + 1500
    if ((t.left?.[cur] || late) && acted.current !== `skip-${key}`) { acted.current = `skip-${key}`; game('pass', { id: t.id }).catch((e) => logDiag('carrom.skip', e)) }
  }, [now, t?.turn, t?.shotN, t?.status]) // eslint-disable-line react-hooks/exhaustive-deps

  // الرسم
  const coinsNow = anim ? null : t?.coins
  useEffect(() => {
    const cv = canvas.current
    if (!cv || !t?.coins) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    cv.width = size * dpr; cv.height = size * dpr
    const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    if (flip) { ctx.translate(size, size); ctx.rotate(Math.PI) }
    drawBoard(ctx, size)
    const k = size / 100
    if (anim) {
      const f = anim[Math.min(frame, anim.length - 1)]
      const base = t.last.before
      f.forEach(([x, y, gone], i) => { if (!gone) drawCoin(ctx, k, i < base.length ? base[i].c : 's', x, y, i < base.length ? R_COIN : R_STRIKER) })
    } else {
      for (const c of t.coins) if (!c.in) drawCoin(ctx, k, c.c, c.x, c.y, R_COIN)
      if (myTurn) {
        const y = BASE_Y[mySeat]
        if (aim) {
          const len = Math.hypot(aim.dx, aim.dy) || 1
          ctx.setLineDash([1.4 * k, 1.4 * k]); ctx.strokeStyle = `rgba(179, 38, 30, ${0.5 + aim.p / 2})`; ctx.lineWidth = 0.6 * k
          ctx.beginPath(); ctx.moveTo(sx * k, y * k); ctx.lineTo((sx + (aim.dx / len) * (12 + aim.p * 40)) * k, (y + (aim.dy / len) * (12 + aim.p * 40)) * k); ctx.stroke(); ctx.setLineDash([])
        }
        drawCoin(ctx, k, 's', sx, y, R_STRIKER)
      }
    }
  }, [size, flip, coinsNow, anim, frame, myTurn, sx, aim, mySeat]) // eslint-disable-line react-hooks/exhaustive-deps

  if (t === undefined) return <main className="screen ludo-screen"><p className="l-msg">بيحمّل الترابيزة...</p></main>
  if (t === null || t.status === 'cancelled') {
    return <main className="screen ludo-screen"><p className="l-msg">الترابيزة دي اتقفلت 🎯</p><Link to="/games" className="lbtn lbtn-orange l-msg-btn">رجوع للألعاب</Link></main>
  }

  // التصويب: اسحب من الحجر لورا (زي النبلة) — الاتجاه عكس سحبتك، والقوة على قد طول السحبة
  const toBoard = (e) => {
    const r = canvas.current.getBoundingClientRect()
    let x = ((e.clientX - r.left) / r.width) * 100, y = ((e.clientY - r.top) / r.height) * 100
    if (flip) { x = 100 - x; y = 100 - y }
    return [x, y]
  }
  const onDown = (e) => { if (!myTurn || busy || anim) return; e.currentTarget.setPointerCapture?.(e.pointerId); onMove(e) }
  const onMove = (e) => {
    if (!myTurn || busy || anim || (e.buttons === 0 && e.pointerType === 'mouse')) return
    const [x, y] = toBoard(e)
    const dx = sx - x, dy = BASE_Y[mySeat] - y
    const d = Math.hypot(dx, dy)
    setAim(d < 2.5 ? null : { dx, dy, p: Math.min(1, d / 32) })
  }
  const onUp = async () => {
    if (!aim || !myTurn || busy) return
    if (!strikerFree(t.coins, sx, BASE_Y[mySeat])) { setAim(null); return showToast('الحجر فوق حجر تاني — حرّكه شمال أو يمين') }
    const shot = aim; setAim(null); setBusy(true)
    try { await game('shot', { id: t.id, x: sx, dx: shot.dx, dy: shot.dy, p: shot.p }) } catch (er) { logDiag('carrom.shot', er); showToast(er?.response?.message || 'الضربة مااتسجلتش، جرب تاني') }
    setBusy(false)
  }
  async function sit() { if (playNoFee(t)) return showToast(PLAY_FEE_MSG); try { await joinTable(id, me, profile.name, KIND, admin) } catch (e) { showToast(e?.message === 'coins' ? 'رصيدك مش كفاية للدخولية دي 🪙' : 'الترابيزة كملت') } }
  async function again() { try { const nid = await createTable({ uid: me, name: profile.name, size: 2, kind: KIND, fee: playNoFee(t) ? 0 : t.fee || 0, admin }); navigate(`/carrom/${nid}`) } catch (e) { showToast(e?.message === 'coins' ? 'رصيدك مش كفاية للدخولية دي 🪙' : 'حصلت مشكلة') } }

  const opp = seated ? 1 - mySeat : 1
  const pl = (seat) => t.seats[seat]
  const sec = Math.max(0, Math.ceil(((t.turnAt?.toMillis?.() || now) + TURN_MS - now) / 1000))
  const Player = ({ seat }) => {
    const uid = pl(seat)
    const n = t[COLOR[seat]] || 0
    const turn = t.status === 'playing' && t.turn === seat
    return (
      <div className={`cr-pl ${turn ? 'on' : ''}`}>
        {uid ? <Pin uid={uid} name={t.names[uid]} off={seat * 2} tail={false} /> : <span className="cr-empty">?</span>}
        <span className="cr-pl-b">
          <b>{uid ? t.names[uid] : 'مستني لاعب'}{uid === me ? ' (انت)' : ''}{t.queenBy === seat ? ' 👑' : ''}</b>
          <small><i className={`cr-dot ${COLOR[seat]}`} /> {COIN_AR[COLOR[seat]]} · دخّل {ar(n)} من 9{turn ? ` · ⏱ ${ar(Math.min(30, sec))}` : ''}</small>
        </span>
      </div>
    )
  }
  const L = t.last
  const lastMsg = !L ? '' : L.note === 'foul-back' ? '❌ الحجر دخل الجيب — حجر رجع النص' : L.note === 'foul' ? '❌ الحجر دخل الجيب' : L.note === 'queen' ? '👑 الملكة اتغطّت!' : L.note === 'queen-pending' ? '👑 دخّل الملكة — لازم يغطّيها بحجر من بتاعه' : L.note === 'queen-back' ? 'الملكة رجعت النص' : L.potted?.length ? `دخّل ${ar(L.potted.length)}` : ''
  const status = t.status === 'waiting' ? '⏳ مستنيين لاعب تاني'
    : t.status === 'done' ? `🏆 ${t.winnerName} كسب`
    : anim ? '...' : myTurn ? (t.queenPending === mySeat ? '👑 غطّي الملكة: دخّل حجر من بتاعك' : 'دورك! اسحب لورا من الحجر واسيب') : `دور ${t.names[pl(t.turn)]}`

  return (
    <main className="screen ludo-screen cr-screen">
      <header className="l-head">
        <button type="button" className="l-ibtn" aria-label="رجوع" onClick={() => navigate('/games')}><Back /></button>
        <div className="l-title">كيرم كيمت<small>ترابيزة {t.hostName}{t.fee ? ` · ${fmtC(t.fee)} كوين` : ''}</small></div>
        {seated && t.status !== 'done' && !iLeft ? <button type="button" className="l-ibtn l-exit" onClick={() => setConfirmLeave(true)}>خروج</button> : <span className="l-ibtn l-ghost" />}
      </header>
      <Player seat={opp} />
      <div className="cr-wrap" ref={wrap}>
        <canvas ref={canvas} className="cr-board" style={{ width: size, height: size }} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => setAim(null)} />
        {t.status === 'waiting' && (
          <div className="l-wait cr-wait">
            <b>⏳ مستنيين لاعب</b>
            {!seated && <button type="button" className="lbtn lbtn-orange" onClick={sit}>اقعد والعب</button>}
            {seated && <small>ابعت الدعوة لصاحبك من بروفايله أو من غرفة</small>}
          </div>
        )}
      </div>
      <Player seat={seated ? mySeat : 0} />
      <div className={`dm-status ${myTurn ? 'dm-myturn' : ''}`}>{status}{lastMsg && !anim && t.status === 'playing' ? <small className="cr-last"> · {lastMsg}</small> : null}</div>
      {myTurn && !anim && (
        <label className="cr-slide">
          <span>حرّك الحجر</span>
          <input type="range" min={BASE_X[0]} max={BASE_X[1]} step="0.5" value={sx} onChange={(e) => setSx(Number(e.target.value))} style={flip ? { direction: 'rtl' } : { direction: 'ltr' }} />
          {aim && <i className="cr-pow"><b style={{ width: `${aim.p * 100}%` }} /></i>}
        </label>
      )}
      <div className="l-bubbles">{chat.slice(-2).map((m) => <div key={m.id} className={`l-bb ${m.uid === me ? 'me' : ''}`}><b>{m.uid === me ? 'انت' : m.name}</b>{playSafe(m.text)}</div>)}</div>
      {seated && (
        <div className="l-quick">{['😂', '🔥', '😮', '👏', '😢'].map((em) => <button key={em} type="button" onClick={() => sendTableChat(id, me, profile.name, em, KIND).catch(() => {})}>{em}</button>)}</div>
      )}

      {t.status === 'done' && (
        <div className="l-win-scrim">
          <div className="l-win">
            <div className="l-ribbon">🎉 {t.winner === me ? 'مبروك!' : 'اللعبة خلصت'} 🎉</div>
            <Pin uid={t.winner} name={t.winnerName} off={t.seats.indexOf(t.winner) * 2} className="l-winner" />
            <h2>👑 {t.winner === me ? 'انت كسبت!' : `${t.winnerName} كسب!`}</h2>
            {t.winner === me && <ShareWinButton game="كيرم" detail={t.fee ? `ترابيزة بـ ${fmtC(t.fee)} كوين` : ''} />}
            <PotLine t={t} />
            <p>{(t.w || 0) >= 9 || (t.b || 0) >= 9 ? 'دخّل حجارته التسعة الأول' : 'التاني خرج من اللعبة'}</p>
            <button type="button" className="lbtn lbtn-green l-again" onClick={again}>نلعب تاني؟</button>
            <button type="button" className="l-link" onClick={() => { if (t.host === me) closeTable(id, KIND).catch(() => {}); navigate('/games') }}>رجوع للألعاب</button>
          </div>
        </div>
      )}
      {confirmLeave && (
        <Sheet onClose={() => setConfirmLeave(false)}>
          <span className="grabber" aria-hidden="true" />
          <h2 className="sheet-title">تخرج من اللعبة؟</h2>
          <p className="sheet-sub">{t.status === 'waiting' ? 'الترابيزة هتتقفل والدخولية هترجعلك.' : 'التاني هيكسب الحصالة.'}</p>
          <button type="button" className="btn-primary danger-bg" onClick={() => { setConfirmLeave(false); leaveTable(t, me, admin).then(() => navigate('/games')).catch((er) => { logDiag('carrom.leave', er); showToast('حصلت مشكلة') }) }}>أيوه، اخرج</button>
          <button type="button" className="btn-outline" style={{ marginTop: 8 }} onClick={() => setConfirmLeave(false)}>لا، كمّل</button>
        </Sheet>
      )}
      {toast}
    </main>
  )
}
