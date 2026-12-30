// قطع لودو كيمت: القطعة (صورة البروفايل)، النرد، كارت الدعوة، ترتيب الأسبوع
import { useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { useUser } from '../dm.js'
import { isLocalUid } from '../localGames.js'
import { useAuth } from '../auth.jsx'
import { Sheet } from './ui.jsx'
import { ar } from '../utils.js'
import { logDiag } from '../diag.js'
import { COLOR_HEX, colorIdx, useTable, useLudoBoard, joinTable, quickPlay, GAME_NAMES, GAME_ICONS, colorsFor, MODES } from '../ludo.js'
import { joinDomino } from '../domino.js'
import { Coin } from './Coins.jsx'
import { fmtC } from '../cu.js'
import { playNoFee, PLAY_FEE_MSG } from '../playSafe.js'

const SOFT = ['#FFD5CF', '#CFF5D8', '#FFF0BF', '#CFE2FF']

// القطعة: صورة صاحبها جوه دايرة بلونه
export function Pin({ uid, name, off = 0, tail = true, glow = false, size, className = '', onClick, badge }) {
  const u = useUser(isLocalUid(uid) ? null : uid)
  const ci = colorIdx(off)
  const src = u?.avatar
  return (
    <span className={`lpin ${tail ? '' : 'lpin-flat'} ${glow ? 'lpin-glow' : ''} ${className}`}
      style={{ '--c': COLOR_HEX[ci], '--bgc': SOFT[ci], ...(size ? { width: size, height: size } : {}) }}
      onClick={onClick} role={onClick ? 'button' : undefined}>
      <span className="lpin-face">{src ? <img src={src} alt="" /> : <b>{(name || u?.name || '؟').charAt(0)}</b>}</span>
      {badge > 1 && <span className="lpin-badge">{ar(badge)}</span>}
    </span>
  )
}

const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }
export function Dice({ n, rolling, small }) {
  const show = n || 6
  return (
    <span className={`ldice ${rolling ? 'ldice-roll' : ''} ${small ? 'ldice-sm' : ''} ${n ? '' : 'ldice-idle'}`} aria-label={n ? `النرد ${n}` : 'النرد'}>
      {Array.from({ length: 9 }, (_, i) => <span key={i} className={PIPS[show].includes(i) ? 'ldot' : ''} />)}
    </span>
  )
}

// كارت الدعوة جوه الشات (الغرف والخاص)
export function LudoInvite({ table: id, kind = 'ludo' }) {
  const t = useTable(id, kind)
  const ic = GAME_ICONS[kind]
  const { user, profile, roles } = useAuth()
  const admin = (roles.admins || []).includes(user.uid)
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  if (t === undefined) return <div className="linvite linvite-loading">{ic} ترابيزة {GAME_NAMES[kind]}...</div>
  if (t === null) return <div className="linvite linvite-off">{ic} ترابيزة {GAME_NAMES[kind]} اتقفلت</div>
  const seated = t.seats.includes(user.uid)
  const free = t.size - t.seats.length
  // الترابيزة اتملت: نقعده على الترابيزة اللي بعدها (بنفس النوع)، ولو مفيش تتفتح جديدة
  const next = async () => {
    setBusy(true)
    try { const nid = await quickPlay({ uid: user.uid, name: profile.name, kind, size: t.size === 2 ? 2 : 4, mode: t.mode || 'classic', fee: 0, admin }); navigate(`/${kind}/${nid}`) } catch (e) { logDiag('ludo.quickInvite', e); setBusy(false) }
  }
  const sit = async () => {
    if (playNoFee(t)) { alert(PLAY_FEE_MSG); return }
    setBusy(true)
    try { await (kind === 'domino' ? joinDomino(id, user.uid, profile.name, admin) : joinTable(id, user.uid, profile.name, kind, admin)); navigate(`/${kind}/${id}`) } catch (e) {
      if (e?.message === 'coins') { alert('رصيدك مش كفاية للدخولية دي 🪙'); setBusy(false); return }
      logDiag('ludo.joinInvite', e)
      // سبقوك عليها: نقعدك على الترابيزة اللي بعدها
      return next()
    }
  }
  return (
    <div className="linvite">
      <div className="linvite-top">
        <span className="linvite-ic">{ic}</span>
        <div className="linvite-t">
          <b>{GAME_NAMES[kind]}{t.mode && t.mode !== 'classic' ? ` ${MODES[t.mode].name} ${MODES[t.mode].icon}` : ''} · {t.hostName} · {t.size === 2 ? '1 ضد 1' : `${ar(t.size)} لاعبين`}</b>
          <small>{t.fee ? <><Coin size="sm" /> دخولية {fmtC(t.fee)} · </> : ''}{t.status === 'waiting' ? (free === 1 ? 'فاضل كرسي واحد' : `فاضل ${ar(free)} كراسي`)
            : t.status === 'done' ? `🏆 ${t.winnerName} كسب` : 'اللعب شغال دلوقتي'}</small>
        </div>
      </div>
      <div className="linvite-seats">
        {Array.from({ length: t.size }, (_, i) => (
          <span key={i} className={`linvite-seat ${t.seats[i] ? '' : 'free'}`}>
            {t.seats[i] ? <Pin uid={t.seats[i]} name={t.names[t.seats[i]]} off={(t.colors || colorsFor(4))[i]} tail={false} /> : <i>+</i>}
            <small>{t.seats[i] ? t.names[t.seats[i]] : 'فاضي'}</small>
          </span>
        ))}
      </div>
      {t.status === 'waiting' && !seated
        ? <button type="button" className="lbtn lbtn-orange" disabled={busy} onClick={sit}>{busy ? 'لحظة...' : t.fee && !admin ? <>اقعد والعب ({fmtC(t.fee)} <Coin size="sm" />)</> : 'اقعد والعب'}</button>
        : seated
          ? <button type="button" className="lbtn lbtn-orange" onClick={() => navigate(`/${kind}/${id}`)}>ادخل الترابيزة</button>
          : (
            <div className="linvite-btns">
              <button type="button" className="lbtn lbtn-green" disabled={busy} onClick={next}>{busy ? 'لحظة...' : '⚡ العب في الترابيزة اللي بعدها'}</button>
              <button type="button" className="lbtn lbtn-orange lbtn-sm" onClick={() => navigate(`/${kind}/${id}`)}>{t.status === 'playing' ? 'اتفرّج' : 'شوف'}</button>
            </div>
          )}
    </div>
  )
}

const MEDALS = ['🥇', '🥈', '🥉']
export function LudoBoardSheet({ onClose, me, kind = 'ludo' }) {
  const list = useLudoBoard(true, kind)
  return (
    <Sheet onClose={onClose}>
      <span className="grabber" aria-hidden="true" />
      <h2 className="sheet-title">🏆 أبطال {GAME_NAMES[kind]} الأسبوع</h2>
      <p className="sheet-sub">كل مكسب بنقطة، والترتيب بيبدأ من جديد كل أسبوع.</p>
      {list === null ? <p className="game-hint">بيحمّل...</p> : list.length === 0 ? (
        <p className="game-hint">لسه محدش كسب الأسبوع ده. كن أول بطل! 💪</p>
      ) : (
        <ol className="board">
          {list.map((s, i) => (
            <li key={s.uid} className={`board-row ${s.uid === me ? 'board-me' : ''}`}>
              <span className="board-rank">{MEDALS[i] || ar(i + 1)}</span>
              <span className="board-name">{s.name}{s.uid === me ? ' (انت)' : ''}</span>
              <span className="board-pts">{ar(s.wins)} {s.wins === 1 ? 'مكسب' : 'مكاسب'}</span>
            </li>
          ))}
        </ol>
      )}
    </Sheet>
  )
}
