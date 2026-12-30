// 🎱 بلياردو كيمت (٨ كور، ١ ضد ١): السيرفر بيحسب الضربة بالفيزيا، والشاشة بتعيد نفس الحساب علشان تحرّكها
// الترابيزة بالطول على الموبايل (خط الكسر تحت)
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
import { simulate, spotFree, groupOf, W, H, R, POCKETS, HEAD_X } from '../poolSim.js'
import { fmtC } from '../cu.js'
import { playSafe, playNoFee, PLAY_FEE_MSG } from '../playSafe.js'

const KIND = 'pool'
const BALL = ['#FFFDF5', '#F2C230', '#1F5FBF', '#D0342C', '#6A2E9A', '#F07A1A', '#1E8A4C', '#7A1F1F', '#121212']
const ballColor = (n) => BALL[n > 8 ? n - 8 : n]
const GROUP_AR = { s: 'السادة 1–7', t: 'المقلّمة 9–15' }

function drawTable(ctx, w, k) {
  const h = w * 2
  const fr = ctx.createLinearGradient(0, 0, w, h)
  fr.addColorStop(0, '#5A3410'); fr.addColorStop(0.5, '#C9932A'); fr.addColorStop(1, '#4A2A0C')
  ctx.fillStyle = fr; ctx.fillRect(0, 0, w, h)
  const fe = ctx.createRadialGradient(w / 2, h / 2, w * 0.1, w / 2, h / 2, h * 0.6)
  fe.addColorStop(0, '#1C7A72'); fe.addColorStop(1, '#0E4A45')
  ctx.fillStyle = fe; ctx.fillRect(0, 0, w, h)
  // إطار دهب
  ctx.strokeStyle = '#E9B23A'; ctx.lineWidth = Math.max(2, 1.2 * k); ctx.strokeRect(0.6 * k, 0.6 * k, w - 1.2 * k, h - 1.2 * k)
  // خط الكسر + السبوت + زخرفة عين حورس خفيفة في النص
  const yHead = (W - HEAD_X) * k
  ctx.strokeStyle = 'rgba(255, 241, 184, .35)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(0, yHead); ctx.lineTo(w, yHead); ctx.stroke()
  ctx.beginPath(); ctx.arc(50 * k, yHead, 14 * k, 0, Math.PI, true); ctx.stroke()
  ctx.fillStyle = 'rgba(255, 241, 184, .5)'; ctx.beginPath(); ctx.arc(50 * k, (W - 150) * k, 0.8 * k, 0, Math.PI * 2); ctx.fill()
  ctx.font = `${16 * k}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(233, 178, 58, .13)'; ctx.fillText('𓂀', w / 2, h / 2)
  for (const [px, py, pr] of POCKETS) {
    const sx = py * k, sy = (W - px) * k
    ctx.beginPath(); ctx.arc(sx, sy, pr * k * 0.95, 0, Math.PI * 2); ctx.fillStyle = '#050505'; ctx.fill()
    ctx.lineWidth = 0.5 * k; ctx.strokeStyle = '#E9B23A'; ctx.stroke()
  }
}
function drawBall(ctx, k, n, x, y) {
  const sx = y * k, sy = (W - x) * k, r = R * k
  ctx.beginPath(); ctx.arc(sx + 0.3 * k, sy + 0.4 * k, r, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fill()
  ctx.save(); ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.clip()
  ctx.fillStyle = n > 8 ? '#FFFDF5' : ballColor(n); ctx.fillRect(sx - r, sy - r, 2 * r, 2 * r)
  if (n > 8) { ctx.fillStyle = ballColor(n); ctx.fillRect(sx - r, sy - r * 0.55, 2 * r, r * 1.1) }
  const g = ctx.createRadialGradient(sx - r * 0.4, sy - r * 0.4, r * 0.1, sx, sy, r)
  g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.35)')
  ctx.fillStyle = g; ctx.fillRect(sx - r, sy - r, 2 * r, 2 * r)
  ctx.restore()
  if (n > 0 && r > 5) {
    ctx.beginPath(); ctx.arc(sx, sy, r * 0.48, 0, Math.PI * 2); ctx.fillStyle = '#FFFDF5'; ctx.fill()
    ctx.fillStyle = '#111'; ctx.font = `bold ${r * 0.62}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(n), sx, sy + r * 0.03)
  }
}
// خط التصويب لحد أول كورة أو حيطة
function rayHit(balls, x, y, dx, dy) {
  const l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l
  let best = 400, ball = null
  for (const b of balls) {
    if (b.in || b.n === 0) continue
    const ox = b.x - x, oy = b.y - y, proj = ox * ux + oy * uy
    if (proj <= 0) continue
    const d2 = ox * ox + oy * oy - proj * proj, rr = 4 * R * R
    if (d2 > rr) continue
    const tt = proj - Math.sqrt(rr - d2)
    if (tt < best) { best = tt; ball = b }
  }
  const tw = Math.min(ux > 0 ? (W - R - x) / ux : ux < 0 ? (R - x) / ux : 999, uy > 0 ? (H - R - y) / uy : uy < 0 ? (R - y) / uy : 999)
  if (tw < best) { best = tw; ball = null }
  return { x: x + ux * best, y: y + uy * best, ball }
}

export default function PoolTable() {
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
  const myTurn = !!t && t.status === 'playing' && t.turn === mySeat && !iLeft
  const inHand = myTurn && t.hand === mySeat
  const canvas = useRef(null)
  const wrap = useRef(null)
  const [size, setSize] = useState(240)
  const [cue, setCue] = useState(null) // مكان البيضا لو في إيدك
  const [placing, setPlacing] = useState(false)
  const [aim, setAim] = useState(null)
  const [busy, setBusy] = useState(false)
  const [anim, setAnim] = useState(null)
  const [frame, setFrame] = useState(0)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const shown = useRef(0)
  const acted = useRef('')

  useEffect(() => {
    const fit = () => setSize(Math.floor(Math.min(320, (wrap.current?.clientWidth || 360) - 8, (window.innerHeight - 330) / 2)))
    fit(); window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit)
  }, [])
  // البيضا في إيدك: تبدأ من مكانها
  useEffect(() => {
    if (!inHand) { setCue(null); setPlacing(false); return }
    const c = t.balls.find((b) => b.n === 0)
    setCue(t.broken ? { x: c.x, y: c.y } : { x: 40, y: 50 }); setPlacing(true)
  }, [inHand, t?.shotN]) // eslint-disable-line react-hooks/exhaustive-deps

  // ضربة جديدة → نعيد حسابها ونحرّكها
  useEffect(() => {
    const L = t?.last
    if (!L || !L.before || L.n === shown.current) return
    const first = shown.current === 0 && Date.now() - (L.at || 0) > 8000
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

  const prevKey = useRef(null)
  useEffect(() => {
    if (!t) return
    if (soundOn('sound') && t.status === 'playing' && t.turn === mySeat && prevKey.current !== null && prevKey.current !== `${t.turn}-${t.shotN}`) playTurn()
    if (soundOn('sound') && t.status === 'done' && prevKey.current && prevKey.current !== 'done') playWin()
    prevKey.current = t.status === 'done' ? 'done' : `${t.turn}-${t.shotN}`
  }, [t?.turn, t?.shotN, t?.status]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!t || t.status !== 'playing' || !seated || iLeft) return
    const key = `${t.turn}-${t.shotN}`
    const active = t.seats.filter((u) => !t.left?.[u])
    if (active.length === 1 && active[0] === me && acted.current !== 'claim') { acted.current = 'claim'; claimWin(t).catch((e) => logDiag('pool.claim', e)); return }
    const cur = t.seats[t.turn]
    if (cur === me) return
    const late = now > (t.turnAt?.toMillis?.() || now) + TURN_MS * 1.5 + 1500
    if ((t.left?.[cur] || late) && acted.current !== `skip-${key}`) { acted.current = `skip-${key}`; game('pass', { id: t.id }).catch((e) => logDiag('pool.skip', e)) }
  }, [now, t?.turn, t?.shotN, t?.status]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const cv = canvas.current
    if (!cv || !t?.balls) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    cv.width = size * dpr; cv.height = size * 2 * dpr
    const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const k = size / H
    drawTable(ctx, size, k)
    if (anim) {
      const f = anim[Math.min(frame, anim.length - 1)]
      f.forEach(([x, y, gone], i) => { if (!gone) drawBall(ctx, k, t.last.before[i].n, x, y) })
      return
    }
    for (const b of t.balls) if (!b.in && b.n !== 0) drawBall(ctx, k, b.n, b.x, b.y)
    const c0 = t.balls.find((b) => b.n === 0)
    const c = cue || c0
    if (myTurn && aim && !placing) {
      const hit = rayHit(t.balls, c.x, c.y, aim.dx, aim.dy)
      ctx.strokeStyle = 'rgba(255, 241, 184, .8)'; ctx.lineWidth = 1.2; ctx.setLineDash([4, 4])
      ctx.beginPath(); ctx.moveTo(c.y * k, (W - c.x) * k); ctx.lineTo(hit.y * k, (W - hit.x) * k); ctx.stroke(); ctx.setLineDash([])
      ctx.beginPath(); ctx.arc(hit.y * k, (W - hit.x) * k, R * k, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.stroke()
      if (hit.ball) {
        // اتجاه الكورة اللي هتتخبط
        const nx = hit.ball.x - hit.x, ny = hit.ball.y - hit.y, nl = Math.hypot(nx, ny) || 1
        ctx.strokeStyle = 'rgba(233, 178, 58, .9)'; ctx.beginPath(); ctx.moveTo(hit.ball.y * k, (W - hit.ball.x) * k); ctx.lineTo((hit.ball.y + (ny / nl) * 16) * k, (W - hit.ball.x - (nx / nl) * 16) * k); ctx.stroke()
      }
    }
    if (!c0.in || cue) drawBall(ctx, k, 0, c.x, c.y)
    if (inHand && placing) { ctx.beginPath(); ctx.arc(c.y * k, (W - c.x) * k, R * k + 4, 0, Math.PI * 2); ctx.strokeStyle = '#7CE38B'; ctx.lineWidth = 2; ctx.stroke() }
  }, [size, t?.balls, anim, frame, myTurn, aim, cue, placing, inHand]) // eslint-disable-line react-hooks/exhaustive-deps

  if (t === undefined) return <main className="screen ludo-screen"><p className="l-msg">بيحمّل الترابيزة...</p></main>
  if (t === null || t.status === 'cancelled') return <main className="screen ludo-screen"><p className="l-msg">الترابيزة دي اتقفلت 🎱</p><Link to="/games" className="lbtn lbtn-orange l-msg-btn">رجوع للألعاب</Link></main>

  const k = size / H
  const toTable = (e) => { const r = canvas.current.getBoundingClientRect(); const sx = ((e.clientX - r.left) / r.width) * size, sy = ((e.clientY - r.top) / r.height) * size * 2; return [W - sy / k, sx / k] }
  const curCue = cue || t.balls.find((b) => b.n === 0)
  const onDown = (e) => { if (!myTurn || busy || anim) return; e.currentTarget.setPointerCapture?.(e.pointerId); onMove(e) }
  const onMove = (e) => {
    if (!myTurn || busy || anim || (e.buttons === 0 && e.pointerType === 'mouse')) return
    const [x, y] = toTable(e)
    if (placing) {
      const nx = Math.max(R, Math.min(t.broken ? W - R : HEAD_X, x)), ny = Math.max(R, Math.min(H - R, y))
      if (spotFree(t.balls, nx, ny)) setCue({ x: nx, y: ny })
      return
    }
    const dx = curCue.x - x, dy = curCue.y - y, d = Math.hypot(dx, dy)
    setAim(d < 3 ? null : { dx, dy, p: Math.min(1, d / 45) })
  }
  const onUp = async () => {
    if (placing || !aim || !myTurn || busy) return
    const s = aim; setAim(null); setBusy(true)
    try { await game('pshot', { id: t.id, dx: s.dx, dy: s.dy, p: s.p, ...(inHand ? { cx: curCue.x, cy: curCue.y } : {}) }) } catch (er) { logDiag('pool.shot', er); showToast(er?.response?.message || 'الضربة مااتسجلتش، جرب تاني') }
    setBusy(false)
  }
  async function sit() { if (playNoFee(t)) return showToast(PLAY_FEE_MSG); try { await joinTable(id, me, profile.name, KIND, admin) } catch (e) { showToast(e?.message === 'coins' ? 'رصيدك مش كفاية للدخولية دي 🪙' : 'الترابيزة كملت') } }
  async function again() { try { const nid = await createTable({ uid: me, name: profile.name, size: 2, kind: KIND, fee: playNoFee(t) ? 0 : t.fee || 0, admin }); navigate(`/pool/${nid}`) } catch (e) { showToast(e?.message === 'coins' ? 'رصيدك مش كفاية للدخولية دي 🪙' : 'حصلت مشكلة') } }

  const sec = Math.max(0, Math.ceil(((t.turnAt?.toMillis?.() || now) + TURN_MS * 1.5 - now) / 1000))
  const Player = ({ seat }) => {
    const uid = t.seats[seat]
    const g = t.groups?.[seat]
    const left = g ? t.balls.filter((b) => groupOf(b.n) === g && !b.in) : []
    const turn = t.status === 'playing' && t.turn === seat
    return (
      <div className={`cr-pl ${turn ? 'on' : ''}`}>
        {uid ? <Pin uid={uid} name={t.names[uid]} off={seat * 2} tail={false} /> : <span className="cr-empty">?</span>}
        <span className="cr-pl-b">
          <b>{uid ? t.names[uid] : 'مستني لاعب'}{uid === me ? ' (انت)' : ''}</b>
          <small>{g ? GROUP_AR[g] : 'لسه ماختارش'}{turn ? ` · ⏱ ${ar(Math.min(45, sec))}` : ''}</small>
        </span>
        {g && <span className="pl-left">{left.length ? left.map((b) => <i key={b.n} style={{ background: b.n > 8 ? `linear-gradient(#fff 22%, ${ballColor(b.n)} 22% 78%, #fff 78%)` : ballColor(b.n) }} />) : <i className="pl-eight" />}</span>}
      </div>
    )
  }
  const L = t.last
  const NOTE = { scratch: '❌ البيضا دخلت — البيضا في إيد الخصم', miss: '❌ مالمستش ولا كورة — البيضا في إيد الخصم', wrong: '❌ لمست كورة مش بتاعتك الأول — البيضا في إيد الخصم', groups: '✅ اتحددت المجموعات', '8-win': '🎱 الـ8 دخلت!', '8-lose': '🎱 الـ8 دخلت بدري — خسارة' }
  const lastMsg = L ? NOTE[L.note] || (L.potted?.length ? `دخّل ${ar(L.potted.length)}` : '') : ''
  const status = t.status === 'waiting' ? '⏳ مستنيين لاعب تاني'
    : t.status === 'done' ? `🏆 ${t.winnerName} كسب`
    : anim ? '...' : myTurn ? (placing ? (t.broken ? '📍 البيضا في إيدك: حطها مكان ما تحب' : '📍 حط البيضا قبل الخط واكسر') : 'دورك! اسحب لورا من البيضا واسيب') : `دور ${t.names[t.seats[t.turn]]}`
  const opp = seated ? 1 - mySeat : 1

  return (
    <main className="screen ludo-screen cr-screen pool-screen">
      <header className="l-head">
        <button type="button" className="l-ibtn" aria-label="رجوع" onClick={() => navigate('/games')}><Back /></button>
        <div className="l-title">بلياردو كيمت<small>ترابيزة {t.hostName}{t.fee ? ` · ${fmtC(t.fee)} كوين` : ''}</small></div>
        {seated && t.status !== 'done' && !iLeft ? <button type="button" className="l-ibtn l-exit" onClick={() => setConfirmLeave(true)}>خروج</button> : <span className="l-ibtn l-ghost" />}
      </header>
      <Player seat={opp} />
      <div className="cr-wrap" ref={wrap}>
        <canvas ref={canvas} className="cr-board" style={{ width: size, height: size * 2 }} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => setAim(null)} />
        {t.status === 'waiting' && (
          <div className="l-wait cr-wait">
            <b>⏳ مستنيين لاعب</b>
            {!seated && <button type="button" className="lbtn lbtn-orange" onClick={sit}>اقعد والعب</button>}
          </div>
        )}
      </div>
      <Player seat={seated ? mySeat : 0} />
      <div className={`dm-status ${myTurn ? 'dm-myturn' : ''}`}>{status}{lastMsg && !anim && t.status === 'playing' ? <small className="cr-last"> · {lastMsg}</small> : null}</div>
      {inHand && !anim && (
        <div className="pl-mode">
          <button type="button" className={`pill-btn ${placing ? 'pill-gold' : ''}`} onClick={() => setPlacing(true)}>📍 حرّك البيضا</button>
          <button type="button" className={`pill-btn ${!placing ? 'pill-gold' : ''}`} onClick={() => setPlacing(false)}>🎯 صوّب</button>
        </div>
      )}
      {aim && <div className="pl-pow"><i className="cr-pow"><b style={{ width: `${aim.p * 100}%` }} /></i></div>}
      <div className="l-bubbles">{chat.slice(-2).map((m) => <div key={m.id} className={`l-bb ${m.uid === me ? 'me' : ''}`}><b>{m.uid === me ? 'انت' : m.name}</b>{playSafe(m.text)}</div>)}</div>
      {seated && <div className="l-quick">{['😂', '🔥', '😮', '👏', '😢'].map((em) => <button key={em} type="button" onClick={() => sendTableChat(id, me, profile.name, em, KIND).catch(() => {})}>{em}</button>)}</div>}

      {t.status === 'done' && (
        <div className="l-win-scrim">
          <div className="l-win">
            <div className="l-ribbon">🎉 {t.winner === me ? 'مبروك!' : 'اللعبة خلصت'} 🎉</div>
            <Pin uid={t.winner} name={t.winnerName} off={t.seats.indexOf(t.winner) * 2} className="l-winner" />
            <h2>👑 {t.winner === me ? 'انت كسبت!' : `${t.winnerName} كسب!`}</h2>
            {t.winner === me && <ShareWinButton game="بلياردو" detail={t.fee ? `ترابيزة بـ ${fmtC(t.fee)} كوين` : ''} />}
            <PotLine t={t} />
            <p>{t.last?.note === '8-win' ? 'خلّص كوره ودخّل الـ8' : t.last?.note === '8-lose' ? 'الخصم دخّل الـ8 بدري' : 'التاني خرج من اللعبة'}</p>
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
          <button type="button" className="btn-primary danger-bg" onClick={() => { setConfirmLeave(false); leaveTable(t, me, admin).then(() => navigate('/games')).catch((er) => { logDiag('pool.leave', er); showToast('حصلت مشكلة') }) }}>أيوه، اخرج</button>
          <button type="button" className="btn-outline" style={{ marginTop: 8 }} onClick={() => setConfirmLeave(false)}>لا، كمّل</button>
        </Sheet>
      )}
      {toast}
    </main>
  )
}
