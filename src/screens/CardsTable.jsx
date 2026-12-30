// 🃏 ورق كيمت (٢–٤ لاعبين): نزّل ورقة بنفس اللون أو نفس الرقم، وأول واحد يخلّص ورقه يكسب
// السيرفر بيوزّع ويخبّي الورق ويتأكد من كل ورقة — كل لاعب بيشوف ورقه بس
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
import { useHand, getHands } from '../domino.js'
import { cardOf, canPlay, isWild, CARD_COLORS, SKIP, REV, DRAW2, WILD, WILD4 } from '../cardsShared.js'
import { fmtC } from '../cu.js'
import { playSafe, playNoFee, PLAY_FEE_MSG } from '../playSafe.js'

const KIND = 'cards'
export const CARD_HEX = ['#1F6FB2', '#E0A82E', '#2F8A43', '#C0392B']
const SYM = { [SKIP]: '👁', [REV]: '🪲', [DRAW2]: '🐍', [WILD]: '☥', [WILD4]: '👑' }
const SYM_AR = { [SKIP]: 'عين حورس', [REV]: 'جعران', [DRAW2]: 'كوبرا +2', [WILD]: 'عنخ', [WILD4]: 'فرعون +4' }

export function Card({ x, back, small, glow, dim, onClick, color }) {
  if (back) return <span className={`kc kc-back ${small ? 'sm' : ''}`}><i>𓂀</i></span>
  const { c, v } = cardOf(x)
  const label = v <= 9 ? ar(v) : v === DRAW2 ? '+2' : v === WILD4 ? '+4' : ''
  const bg = c === 4 ? (color != null ? CARD_HEX[color] : null) : CARD_HEX[c]
  return (
    <button type="button" className={`kc ${small ? 'sm' : ''} ${c === 4 ? 'wild' : ''} ${glow ? 'glow' : ''} ${dim ? 'dim' : ''}`} style={bg ? { '--kc': bg } : undefined} onClick={onClick} disabled={!onClick} aria-label={v <= 9 ? `${CARD_COLORS[c]} ${v}` : SYM_AR[v]}>
      <em className="kc-corner">{label || SYM[v]}</em>
      <span className="kc-cart">{v <= 9 ? <b>{label}</b> : <><b className="kc-sym">{SYM[v]}</b>{label && <small>{label}</small>}</>}</span>
      <em className="kc-corner kc-br">{label || SYM[v]}</em>
    </button>
  )
}

export default function CardsTable() {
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
  const hand = useHand(id, me, seated && !!t && t.status !== 'waiting')
  const myTurn = !!t && t.status === 'playing' && t.turn === mySeat && !iLeft
  const [busy, setBusy] = useState(false)
  const [wildFor, setWildFor] = useState(null)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [allHands, setAllHands] = useState(null)
  const acted = useRef('')
  const key = t ? `${t.status}-${t.turn}-${t.moves}-${t.drew}-${t.last?.at}` : ''

  // أصوات
  const prev = useRef(null)
  useEffect(() => {
    if (!t) return
    const p = prev.current; prev.current = t
    if (!p || !soundOn('sound')) return
    if (t.status === 'done' && p.status !== 'done') return playWin()
    if ((t.moves || 0) > (p.moves || 0)) playStep()
    if (t.status === 'playing' && t.turn === mySeat && (p.turn !== mySeat || p.status !== 'playing')) playTurn()
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  // الدور بيعدّي لو صاحبه اتأخر أو خرج، وآخر واحد فاضل يكسب
  useEffect(() => {
    if (!t || t.status !== 'playing' || !seated || iLeft) return
    const active = t.seats.filter((u) => !t.left?.[u])
    if (active.length === 1 && active[0] === me && acted.current !== 'claim') { acted.current = 'claim'; claimWin(t).catch((e) => logDiag('cards.claim', e)); return }
    const cur = t.seats[t.turn]
    if (cur === me) return
    const helper = t.seats.find((u, j) => j !== t.turn && !t.left?.[u])
    const late = now > (t.turnAt?.toMillis?.() || now) + TURN_MS + (helper === me ? 1500 : 8000)
    if ((t.left?.[cur] || late) && acted.current !== `skip-${key}`) { acted.current = `skip-${key}`; game('pass', { id: t.id }).catch((e) => logDiag('cards.skip', e)) }
  }, [now, key]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (t?.status === 'done') getHands(t).then(setAllHands) }, [t?.status]) // eslint-disable-line react-hooks/exhaustive-deps

  if (t === undefined) return <main className="screen ludo-screen"><p className="l-msg">بيحمّل الترابيزة...</p></main>
  if (t === null || t.status === 'cancelled') return <main className="screen ludo-screen"><p className="l-msg">الترابيزة دي اتقفلت 🃏</p><Link to="/games" className="lbtn lbtn-orange l-msg-btn">رجوع للألعاب</Link></main>

  const cards = hand?.tiles || []
  const drewNow = myTurn && t.drew === mySeat
  const playable = (x) => myTurn && canPlay(x, t.top, t.color) && (!drewNow || x === t.drewCard)
  async function act(action, body, err) {
    if (busy) return
    setBusy(true)
    try { await game(action, { id: t.id, ...body }) } catch (e) { logDiag(`cards.${action}`, e); showToast(e?.response?.message || err) }
    setBusy(false)
  }
  const tap = (x) => {
    if (!playable(x)) return showToast(myTurn ? 'الورقة دي مش راكبة — نفس اللون أو نفس الرقم' : 'استنى دورك')
    if (isWild(x)) return setWildFor(x)
    act('cplay', { x }, 'الورقة مااتلعبتش، جرب تاني')
  }
  async function sit() { if (playNoFee(t)) return showToast(PLAY_FEE_MSG); try { await joinTable(id, me, profile.name, KIND, admin) } catch (e) { showToast(e?.message === 'coins' ? 'رصيدك مش كفاية للدخولية دي 🪙' : 'الترابيزة كملت') } }
  async function again() { try { const nid = await createTable({ uid: me, name: profile.name, size: t.size, kind: KIND, fee: playNoFee(t) ? 0 : t.fee || 0, admin }); navigate(`/cards/${nid}`) } catch (e) { showToast(e?.message === 'coins' ? 'رصيدك مش كفاية للدخولية دي 🪙' : 'حصلت مشكلة') } }

  const order = seated ? t.seats.map((_, j) => (mySeat + j) % t.seats.length).slice(1) : t.seats.map((_, j) => j)
  const sec = Math.max(0, Math.ceil(((t.turnAt?.toMillis?.() || now) + TURN_MS - now) / 1000))
  const L = t.last
  const lastMsg = !L ? '' : L.kind === 'draw' ? `${t.names[t.seats[L.seat]]} سحب ورقة` : L.kind === 'pass' ? `${t.names[t.seats[L.seat]]} عدّى` : L.hit !== undefined ? `${t.names[t.seats[L.hit]]} سحب ${cardOf(L.x).v === WILD4 ? '4' : '2'} 😬` : ''
  const status = t.status === 'waiting' ? `مستنيين لاعبين (${ar(t.seats.length)}/${ar(t.size)})`
    : t.status === 'done' ? `🏆 ${t.winnerName} كسب`
    : myTurn ? (drewNow ? 'الورقة اللي سحبتها تنفع — العبها أو عدّي' : cards.some(playable) ? 'دورك! نزّل ورقة' : 'مفيش ورقة راكبة — اسحب') : `دور ${t.names[t.seats[t.turn]]}`

  return (
    <main className="screen ludo-screen kc-screen">
      <header className="l-head">
        <button type="button" className="l-ibtn" aria-label="رجوع" onClick={() => navigate('/games')}><Back /></button>
        <div className="l-title">ورق كيمت<small>ترابيزة {t.hostName}{t.fee ? ` · ${fmtC(t.fee)} كوين` : ''}</small></div>
        {seated && t.status !== 'done' && !iLeft ? <button type="button" className="l-ibtn l-exit" onClick={() => setConfirmLeave(true)}>خروج</button> : <span className="l-ibtn l-ghost" />}
      </header>

      <div className="kc-opps">
        {order.map((j) => {
          const uid = t.seats[j]; const turn = t.status === 'playing' && t.turn === j; const n = t[`c${j}`] || 0
          return (
            <div key={j} className={`kc-opp ${turn ? 'on' : ''} ${t.left?.[uid] ? 'out' : ''}`}>
              <Pin uid={uid} name={t.names[uid]} off={j * 13} tail={false} />
              <b>{t.names[uid]}</b>
              <span className="kc-fan">{Array.from({ length: Math.min(n, 7) }, (_, k) => <i key={k} style={{ '--k': k - Math.min(n, 7) / 2 }} />)}</span>
              <small>{t.left?.[uid] ? 'خرج' : n === 1 ? '🔥 آخر ورقة!' : `${ar(n)} ورقة`}{turn ? ` · ⏱ ${ar(Math.min(30, sec))}` : ''}</small>
            </div>
          )
        })}
      </div>

      <div className="kc-table">
        {t.status === 'playing' || t.status === 'done' ? (
          <>
            <button type="button" className="kc-deck" disabled={!myTurn || drewNow || busy} onClick={() => act('cdraw', {}, 'مقدرناش نسحب، جرب تاني')}>
              <Card back /><small>{myTurn && !drewNow ? 'اسحب' : 'الورق'}</small>
            </button>
            <div className="kc-pile">
              <Card x={t.top} color={t.color} />
              <span className="kc-color" style={{ background: CARD_HEX[t.color] }}>{CARD_COLORS[t.color]}</span>
            </div>
            <span className="kc-dir" title="اتجاه الدور">{t.dir === -1 ? '↺' : '↻'}</span>
          </>
        ) : (
          <div className="l-wait">
            <b>⏳ مستنيين لاعبين</b>
            <span>{ar(t.seats.length)} من {ar(t.size)} قاعدين</span>
            {!seated && <button type="button" className="lbtn lbtn-orange" onClick={sit}>اقعد والعب</button>}
            {t.host === me && t.seats.length >= 2 && t.seats.length < t.size && <button type="button" className="lbtn lbtn-green" onClick={() => act('start', {}, 'حصلت مشكلة')}>ابدأ بالموجودين ({ar(t.seats.length)})</button>}
          </div>
        )}
      </div>

      <div className={`dm-status ${myTurn ? 'dm-myturn' : ''}`}>{status}{lastMsg && t.status === 'playing' ? <small className="cr-last"> · {lastMsg}</small> : null}</div>
      {seated && t.status === 'playing' && (
        <div className="kc-hand">
          {cards.map((x) => <Card key={x} x={x} glow={playable(x)} dim={myTurn && !playable(x)} onClick={() => tap(x)} />)}
        </div>
      )}
      {drewNow && <button type="button" className="lbtn lbtn-orange kc-pass" disabled={busy} onClick={() => act('pass', {}, 'حصلت مشكلة')}>عدّي الدور</button>}
      <div className="l-bubbles">{chat.slice(-2).map((m) => <div key={m.id} className={`l-bb ${m.uid === me ? 'me' : ''}`}><b>{m.uid === me ? 'انت' : m.name}</b>{playSafe(m.text)}</div>)}</div>
      {seated && <div className="l-quick">{['😂', '🔥', '😬', '👏', '😢'].map((em) => <button key={em} type="button" onClick={() => sendTableChat(id, me, profile.name, em, KIND).catch(() => {})}>{em}</button>)}</div>}

      {wildFor !== null && (
        <Sheet onClose={() => setWildFor(null)}>
          <span className="grabber" aria-hidden="true" />
          <h2 className="sheet-title">{cardOf(wildFor).v === WILD4 ? '👑 الفرعون: اختار اللون (والجاي يسحب 4)' : '☥ العنخ: اختار اللون'}</h2>
          <div className="kc-pick">
            {CARD_COLORS.map((n, c) => <button key={c} type="button" style={{ background: CARD_HEX[c] }} onClick={() => { const x = wildFor; setWildFor(null); act('cplay', { x, color: c }, 'الورقة مااتلعبتش') }}>{n}</button>)}
          </div>
        </Sheet>
      )}
      {t.status === 'done' && (
        <div className="l-win-scrim">
          <div className="l-win">
            <div className="l-ribbon">🎉 {t.winner === me ? 'مبروك!' : 'اللعبة خلصت'} 🎉</div>
            <Pin uid={t.winner} name={t.winnerName} off={t.seats.indexOf(t.winner) * 13} className="l-winner" />
            <h2>👑 {t.winner === me ? 'انت كسبت!' : `${t.winnerName} كسب!`}</h2>
            {t.winner === me && <ShareWinButton game="ورق كيمت" detail={t.fee ? `ترابيزة بـ ${fmtC(t.fee)} كوين` : ''} />}
            <PotLine t={t} />
            <div className="l-pods">
              {t.seats.filter((u) => u !== t.winner).map((u) => (
                <div key={u} className="l-pod dm-pod"><Pin uid={u} name={t.names[u]} off={t.seats.indexOf(u) * 13} tail={false} />
                  <span className="dm-pod-b">{t.names[u]}<span className="kc-mini">{(allHands?.[u]?.tiles || []).slice(0, 10).map((x) => <Card key={x} x={x} small />)}</span></span>
                  <span className="l-pts">{t.left?.[u] ? 'خرج' : `${ar(t[`c${t.seats.indexOf(u)}`] || 0)} ورقة`}</span>
                </div>
              ))}
            </div>
            <button type="button" className="lbtn lbtn-green l-again" onClick={again}>نلعب تاني؟</button>
            <button type="button" className="l-link" onClick={() => { if (t.host === me) closeTable(id, KIND).catch(() => {}); navigate('/games') }}>رجوع للألعاب</button>
          </div>
        </div>
      )}
      {confirmLeave && (
        <Sheet onClose={() => setConfirmLeave(false)}>
          <span className="grabber" aria-hidden="true" />
          <h2 className="sheet-title">تخرج من اللعبة؟</h2>
          <p className="sheet-sub">{t.status === 'waiting' ? 'الدخولية هترجعلك.' : 'مش هتقدر ترجع للعبة دي تاني، ودورك هيعدّي لوحده.'}</p>
          <button type="button" className="btn-primary danger-bg" onClick={() => { setConfirmLeave(false); leaveTable(t, me, admin).then(() => navigate('/games')).catch((er) => { logDiag('cards.leave', er); showToast('حصلت مشكلة') }) }}>أيوه، اخرج</button>
          <button type="button" className="btn-outline" style={{ marginTop: 8 }} onClick={() => setConfirmLeave(false)}>لا، كمّل</button>
        </Sheet>
      )}
      {toast}
    </main>
  )
}
