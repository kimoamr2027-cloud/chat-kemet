import { useIsGuest } from '../components/Signup.jsx'
// صالة الألعاب: لودو كيمت (والباقي جاي)
import { GoldIcon } from '../components/SkinArt.jsx'
import { MiniGamesSheet } from '../components/MiniGames.jsx'
import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import BottomNav from '../components/BottomNav.jsx'
import { Sheet, useToast } from '../components/ui.jsx'
import { Pin, LudoBoardSheet } from '../components/LudoBits.jsx'
import { useAuth } from '../auth.jsx'
import { useRooms } from '../rooms.js'
import { useChats, useUser } from '../dm.js'
import { ar } from '../utils.js'
import { logDiag } from '../diag.js'
import {
  useOpenTables, useMyTables, useLudoBoard, createTable, joinTable, inviteRoom, inviteDM, quickPlay, GAME_NAMES, GAME_ICONS, MODES,
} from '../ludo.js'
import { createDomino, joinDomino } from '../domino.js'
import { CoinChip, DailyPopup, WalletSheet, Coin, fmtCoins, useMyCoins } from '../components/Coins.jsx'
import { FEES, dailyState } from '../coins.js'
import { createLocal, BOTS, LEVELS } from '../localGames.js'

function TableRow({ t, me, onSit, mine }) {
  const ic = GAME_ICONS[t.kind]
  const free = t.size - t.seats.length
  return (
    <div className="lrow">
      <Pin uid={t.host} name={t.hostName} off={0} tail={false} />
      <div className="lrow-b">
        <b>{mine ? (t.status === 'playing' ? `${ic} لعبتك شغالة` : '⏳ مستني لاعبين') : `${ic} ترابيزة ${t.hostName}`}</b>
        <small>{t.fee ? <><Coin size="sm" /> {ar(t.fee)} · </> : ''}{t.mode && t.mode !== 'classic' ? `${MODES[t.mode].icon} ${MODES[t.mode].name} · ` : ''}{t.roomName ? `${t.roomName} · ` : ''}{t.size === 2 ? '١ ضد ١' : `${ar(t.size)} لاعبين`}{t.status === 'waiting' ? ` · فاضل ${free === 1 ? 'كرسي' : `${ar(free)} كراسي`}` : ''}</small>
      </div>
      <button type="button" className="lbtn lbtn-orange lbtn-sm" onClick={() => onSit(t)}>{mine || t.seats.includes(me) ? 'ادخل' : 'اقعد'}</button>
    </div>
  )
}

function FriendRow({ uid, onPick }) {
  const u = useUser(uid)
  if (!u) return null
  return (
    <button type="button" className="lfriend" onClick={() => onPick(uid, u.name)}>
      <Pin uid={uid} name={u.name} off={26} tail={false} />
      <span>{u.name}</span>
      <i>تحدّي 🎲</i>
    </button>
  )
}

// الزائر بيلعب عادي بـ١٠٠ كوين هدية (من غير هدايا التسجيل اليومية)
export default function Games() {
  const guest = useIsGuest()
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  // اللعبة المختارة (لودو أو السلم والتعبان) بتتفتكر
  const [game, setGameRaw] = useState(() => { try { return ['snakes', 'domino', 'carrom', 'cards', 'pool'].includes(localStorage.getItem('kemet-game')) ? localStorage.getItem('kemet-game') : 'ludo' } catch { return 'ludo' } })
  const setGame = (g) => { setGameRaw(g); try { localStorage.setItem('kemet-game', g) } catch {} }
  const open = useOpenTables(game)
  const mineL = useMyTables(user.uid, 'ludo')
  const mineS = useMyTables(user.uid, 'snakes')
  const mineD = useMyTables(user.uid, 'domino')
  const mineC = useMyTables(user.uid, 'carrom')
  const mineK = useMyTables(user.uid, 'cards')
  const mineP = useMyTables(user.uid, 'pool')
  const mine = [...mineL, ...mineS, ...mineD, ...mineC, ...mineK, ...mineP]
  const board = useLudoBoard(true, game)
  const { rooms } = useRooms()
  const { chats } = useChats(user.uid)
  const [toast, showToast] = useToast()
  const [sheet, setSheet] = useState(null)
  const [luck, setLuck] = useState(null) // 🎮 ألعاب الحظ
  const [size, setSize] = useState(4)
  // الكيرم ١ ضد ١ بس
  const DUEL = game === 'carrom' || game === 'pool'
  const SIZES = DUEL ? [[2, '١ ضد ١']] : game === 'cards' ? [[2, '١ ضد ١'], [3, '٣ لاعبين'], [4, '٤ لاعبين']] : [[2, '١ ضد ١'], [4, '٤ لاعبين']]
  const n = DUEL ? 2 : size
  const [room, setRoom] = useState('')
  const [mode, setMode] = useState('classic')
  const [fee, setFee] = useState(0)
  // اللعب على الموبايل: ضد الكمبيوتر أو صحابك جنبك
  const [solo, setSolo] = useState('bot')
  const [level, setLevel] = useState('medium')
  const [opps, setOpps] = useState(1)
  const [guests, setGuests] = useState(['', '', ''])
  const [humans, setHumans] = useState(2)
  const { wallet, admin } = useMyCoins()
  const [dailyClosed, setDailyClosed] = useState(false)
  const coinErr = (e) => (e?.message === 'coins' ? 'رصيدك مش كفاية للدخولية دي 🪙' : null)
  const [busy, setBusy] = useState(false)
  const listRef = useRef(null)

  const myRank = board ? board.findIndex((s) => s.uid === user.uid) : -1
  const myWins = board?.[myRank]?.wins || 0
  const myRooms = rooms || []
  const friends = useMemo(() => (chats || []).map((c) => c.members.find((m) => m !== user.uid)).filter(Boolean).slice(0, 30), [chats, user.uid])
  const others = (open || []).filter((t) => !t.seats.includes(user.uid))

  async function newTable() {
    setBusy(true)
    try {
      const r = myRooms.find((x) => x.id === room)
      const opts = { uid: user.uid, name: profile.name, size: n, room: r?.id || '', roomName: r?.name || '', fee, admin }
      const id = await (game === 'domino' ? createDomino(opts) : createTable({ ...opts, kind: game, mode: game === 'ludo' ? mode : 'classic' }))
      if (r) await inviteRoom(r.id, profile, user.uid, id, n, game, game === 'ludo' ? mode : 'classic').catch((e) => logDiag('ludo.inviteRoom', e))
      navigate(`/${game}/${id}`)
    } catch (e) {
      if (!coinErr(e)) logDiag('ludo.create', e)
      showToast(coinErr(e) || 'مقدرناش نفتح الترابيزة، جرب تاني')
      setBusy(false)
    }
  }
  function startLocal() {
    const me = { uid: user.uid, name: profile.name }
    const players = solo === 'bot'
      ? [me, ...BOTS.slice(0, opps).map((b) => ({ ...b, bot: level }))]
      : [me, ...Array.from({ length: humans - 1 }, (_, i) => ({ uid: `guest-${i + 2}`, name: (guests[i] || '').trim().slice(0, 20) || `لاعب ${ar(i + 2)}` }))]
    const id = createLocal({ kind: game, mode: game === 'ludo' ? mode : 'classic', players, host: user.uid })
    navigate(`/${game}/${id}`)
  }
  async function challenge(uid, name) {
    setBusy(true)
    try {
      const id = await (game === 'domino' ? createDomino({ uid: user.uid, name: profile.name, size: 2 }) : createTable({ uid: user.uid, name: profile.name, size: 2, kind: game }))
      await inviteDM(user.uid, profile.name, uid, id, game).catch((e) => logDiag('ludo.inviteDM', e) || showToast(`${name} قافل الخاص، ابعتله الدعوة من الغرفة`))
      navigate(`/${game}/${id}`)
    } catch {
      showToast('مقدرناش نفتح الترابيزة، جرب تاني')
      setBusy(false)
    }
  }
  // العب على طول: بيقعدك مع ناس مستنيين، ولو كل الترابيزات اتملت بيفتحلك واحدة جديدة والناس اللي بعدك تقعد معاك
  async function quick() {
    setBusy(true)
    try {
      const id = await quickPlay({ uid: user.uid, name: profile.name, kind: game, size: n, mode: game === 'ludo' ? mode : 'classic', fee: 0, admin })
      navigate(`/${game}/${id}`)
    } catch (e) {
      logDiag('ludo.quick', e)
      showToast('مقدرناش نقعدك، جرب تاني')
      setBusy(false)
    }
  }
  async function sit(t) {
    if (t.seats.includes(user.uid)) return navigate(`/${t.kind}/${t.id}`)
    try { await (t.kind === 'domino' ? joinDomino(t.id, user.uid, profile.name, admin) : joinTable(t.id, user.uid, profile.name, t.kind, admin)); navigate(`/${t.kind}/${t.id}`) } catch (e) { if (!coinErr(e)) logDiag('ludo.joinHub', e); showToast(coinErr(e) || 'الترابيزة كملت أو اتقفلت') }
  }

  return (
    <main className="screen games-screen">
      <div className="g-scroll" ref={listRef}>
        <div className="g-top">
          <Pin uid={user.uid} name={profile.name} off={13} tail={false} className="g-me" onClick={() => navigate('/me')} />
          <CoinChip wallet={wallet} admin={admin} onClick={() => setSheet('wallet')} />
          <span className="g-chip" onClick={() => setSheet('board')} role="button">🏆 {myRank >= 0 ? `ترتيبك: ${ar(myRank + 1)}` : `${ar(myWins)} مكسب`}</span>
        </div>
        {game === 'ludo'
          ? <div className="g-logo" aria-label="لودو كيمت"><b><span>L</span><span>U</span><span>D</span><span>O</span></b><small>لودو كيمت</small></div>
          : game === 'snakes'
            ? <div className="g-logo g-logo-sn" aria-label="السلم والتعبان"><b>🐍🪜</b><small>السلم والتعبان</small></div>
            : game === 'pool'
              ? <div className="g-logo g-logo-kc" aria-label="بلياردو"><b>🎱</b><small>بلياردو كيمت</small></div>
            : game === 'cards'
              ? <div className="g-logo g-logo-kc" aria-label="ورق كيمت"><b>🃏</b><small>ورق كيمت</small></div>
            : game === 'carrom'
              ? <div className="g-logo g-logo-cr" aria-label="كيرم"><b><span>C</span><span>A</span><span>R</span><span>R</span><span>O</span><span>M</span></b><small>كيرم كيمت 🎯</small></div>
              : <div className="g-logo g-logo-dm" aria-label="دومينو"><b><span>D</span><span>O</span><span>M</span><span>I</span><span>N</span><span>O</span></b><small>دومينو كيمت</small></div>}

        <button type="button" className="g-quick" onClick={() => setSheet('quick')}>
          <span className="g-quick-ic">⚡</span>
          <span><b>العب على طول</b><small>بيقعدك مع ناس مستنيين، ولو الترابيزة اتملت بتتفتح واحدة جديدة</small></span>
        </button>
        <div className="g-cards">
          <button type="button" className="g-card g-c1" onClick={() => setSheet('new')}>
            <span className="g-art"><span className="g-bigdice">{[0, 2, 3, 5, 6, 8].map((i) => <i key={i} style={{ gridArea: `${Math.floor(i / 3) + 1}/${(i % 3) + 1}` }} />)}</span></span>
            <b>{DUEL ? '١ ضد ١' : game === 'cards' ? 'من ٢ لـ ٤ لاعبين' : '٢ و ٤ لاعبين'}</b>
          </button>
          <button type="button" className="g-card g-c2" onClick={() => setSheet('friend')}>
            <span className="g-art g-vs"><Pin uid={user.uid} name={profile.name} off={0} /><em>VS</em><span className="g-q">?</span></span>
            <b>تحدّي صاحبك</b>
          </button>
        </div>
        {game !== 'carrom' && game !== 'cards' && game !== 'pool' && <div className="g-cards g-local">
          <button type="button" className="g-card g-c6" onClick={() => { setSolo('bot'); setSheet('local') }}><span className="g-emo"><GoldIcon name="games" size={44} /></span><b>ضد الكمبيوتر</b></button>
          <button type="button" className="g-card g-c7" onClick={() => { setSolo('hot'); setSheet('local') }}><span className="g-emo"><GoldIcon name="members" size={44} /></span><b>على موبايل واحد</b></button>
        </div>}
        <div className="g-cards g-luck">
          <button type="button" className="g-card g-c9" onClick={() => setLuck('hub')}><span className="g-emo">🕹</span><b>مركز النشاط</b></button>
          <button type="button" className="g-card g-c11" onClick={() => setLuck('chest')}><span className="g-emo">🎁</span><b>الصندوق</b></button>
          <button type="button" className="g-card g-c8" onClick={() => setLuck('dice')}><span className="g-emo">🎲</span><b>الزهر</b></button>
          <button type="button" className="g-card g-c9" onClick={() => setLuck('wheel')}><span className="g-emo">🎡</span><b>عجلة الحظ</b></button>
          <button type="button" className="g-card g-c10" onClick={() => setLuck('mora')}><span className="g-emo">✊</span><b>حجر ورقة مقص</b></button>
        </div>
        <div className="g-cards g-small">
          <button type="button" className="g-card g-c3" onClick={() => setSheet('board')}><span className="g-emo"><GoldIcon name="trophy" size={44} /></span><b>ترتيب الأسبوع</b></button>
          <button type="button" className="g-card g-c4" onClick={() => listRef.current?.querySelector('.g-tables')?.scrollIntoView({ behavior: 'smooth' })}><span className="g-emo">🪑</span><b>ترابيزات مفتوحة</b></button>
          <button type="button" className="g-card g-c5" onClick={() => setSheet('rules')}><span className="g-emo">📜</span><b>قواعد اللعب</b></button>
        </div>
        <div className="g-tabs">
          <span className={game === 'ludo' ? 'on' : ''} role="button" onClick={() => setGame('ludo')}><i>🎲</i>لودو</span>
          <span className={game === 'snakes' ? 'on' : ''} role="button" onClick={() => setGame('snakes')}><i>🐍</i>السلم والتعبان</span>
          <span className={game === 'domino' ? 'on' : ''} role="button" onClick={() => setGame('domino')}><i>🁫</i>دومينو</span>
          <span className={game === 'carrom' ? 'on' : ''} role="button" onClick={() => setGame('carrom')}><i>🎯</i>كيرم</span>
          <span className={game === 'cards' ? 'on' : ''} role="button" onClick={() => setGame('cards')}><i>🃏</i>ورق كيمت</span>
          <span className={game === 'pool' ? 'on' : ''} role="button" onClick={() => setGame('pool')}><i>🎱</i>بلياردو</span>
          <span role="button" onClick={() => setSheet('quiz')}><i>🎬</i>مسابقة كيمت</span>
        </div>

        {mine.length > 0 && (
          <section className="g-tables">
            <h3>ترابيزاتي</h3>
            {mine.map((t) => <TableRow key={t.id} t={t} me={user.uid} mine onSit={sit} />)}
          </section>
        )}
        <section className="g-tables">
          <h3>ترابيزات مفتوحة دلوقتي</h3>
          {open === null ? <p className="g-empty">بيحمّل...</p>
            : others.length === 0 ? <p className="g-empty">مفيش ترابيزات مفتوحة دلوقتي. افتح انت واحدة واعزم صحابك! 🎲</p>
            : others.map((t) => <TableRow key={t.id} t={t} me={user.uid} onSit={sit} />)}
        </section>
      </div>
      <BottomNav />

      {sheet === 'quick' && (
        <Sheet onClose={() => setSheet(null)}>
          <span className="grabber" aria-hidden="true" />
          <h2 className="sheet-title">⚡ العب {GAME_NAMES[game]} على طول</h2>
          <p className="sheet-sub">هنقعدك على أول ترابيزة فيها ناس مستنيين. ولو كلهم اتملوا، هنفتحلك ترابيزة جديدة واللي بعدك يقعدوا معاك — من غير دعوات.</p>
          <div className="game-counts" role="radiogroup" aria-label="عدد اللاعبين">
            {SIZES.map(([k, l]) => (
              <button key={k} type="button" role="radio" aria-checked={n === k} className={`game-opt game-count ${n === k ? 'on' : ''}`} onClick={() => setSize(k)}>{l}</button>
            ))}
          </div>
          {game === 'ludo' && (
            <>
              <p className="game-label">نوع اللودو</p>
              <div className="game-pick" role="radiogroup" aria-label="نوع اللودو">
                {Object.entries(MODES).map(([k, v]) => (
                  <button key={k} type="button" role="radio" aria-checked={mode === k} className={`game-opt l-mode ${mode === k ? 'on' : ''}`} onClick={() => setMode(k)}>
                    <span className="game-opt-ic">{v.icon}</span><span><b>{v.name}</b><small>{v.hint}</small></span>
                  </button>
                ))}
              </div>
            </>
          )}
          <button type="button" className="btn-primary" disabled={busy} onClick={quick}>{busy ? 'لحظة...' : '⚡ يلا نلعب'}</button>
        </Sheet>
      )}
      {sheet === 'new' && (
        <Sheet onClose={() => setSheet(null)}>
          <span className="grabber" aria-hidden="true" />
          <h2 className="sheet-title">{GAME_ICONS[game]} ترابيزة {GAME_NAMES[game]} جديدة</h2>
          <p className="sheet-sub">اختار عدد اللاعبين، ولو حابب ننزّل دعوة في غرفة علشان الناس تقعد معاك.</p>
          <div className="game-counts" role="radiogroup" aria-label="عدد اللاعبين">
            {SIZES.map(([k, l]) => (
              <button key={k} type="button" role="radio" aria-checked={n === k} className={`game-opt game-count ${n === k ? 'on' : ''}`} onClick={() => setSize(k)}>{l}</button>
            ))}
          </div>
          {game === 'ludo' && (
            <>
              <p className="game-label">نوع اللودو</p>
              <div className="game-pick" role="radiogroup" aria-label="نوع اللودو">
                {Object.entries(MODES).map(([k, v]) => (
                  <button key={k} type="button" role="radio" aria-checked={mode === k} className={`game-opt l-mode ${mode === k ? 'on' : ''}`} onClick={() => setMode(k)}>
                    <span className="game-opt-ic">{v.icon}</span><span><b>{v.name}</b><small>{v.hint}</small></span>
                  </button>
                ))}
              </div>
            </>
          )}
          <p className="game-label">الدخولية <small className="coin-hint">(الكسبان بياخد الحصالة + ١٠٠ مكافأة الفوز، واللي يكمّل ويخسر ياخد ٢٠)</small></p>
          <div className="coin-fees" role="radiogroup" aria-label="الدخولية">
            {FEES.map((f) => {
              const poor = f > 0 && !admin && (wallet?.coins ?? 0) < f
              return (
                <button key={f} type="button" role="radio" aria-checked={fee === f} disabled={poor} className={`game-opt coin-fee ${fee === f ? 'on' : ''}`} onClick={() => setFee(f)}>
                  {f ? <span><Coin size="sm" /> {fmtCoins(f)}</span> : 'مجانية'}
                  <small>{f === 0 ? 'للتسلية' : f === 20 ? 'خفيفة' : f === 50 ? 'متوسطة' : 'قوية 🔥'}</small>
                </button>
              )
            })}
          </div>
          {fee > 0 && (
            <div className="coin-pot"><Coin size="lg" /><span>كل لاعب بيدفع {fmtCoins(fee)}<br />الكسبان ياخد لحد <b>{fmtCoins(fee * n + 100)} كوين</b></span></div>
          )}
          <p className="game-label">ابعت الدعوة في غرفة</p>
          <div className="l-rooms">
            <button type="button" className={`game-opt ${room === '' ? 'on' : ''}`} onClick={() => setRoom('')}>من غير دعوة</button>
            {myRooms.map((r) => (
              <button key={r.id} type="button" className={`game-opt ${room === r.id ? 'on' : ''}`} onClick={() => setRoom(r.id)}>{r.name}</button>
            ))}
          </div>
          <button type="button" className="btn-primary" disabled={busy} onClick={newTable}>{busy ? 'لحظة...' : fee && !admin ? `افتح الترابيزة (− ${fmtCoins(fee)} كوين)` : 'افتح الترابيزة'}</button>
          {fee > 0 && <p className="coin-note">{admin ? 'انت الأدمن: مش هتدفع دخولية' : `رصيدك: ${fmtCoins(wallet?.coins)} كوين · لو خرجت قبل ما اللعب يبدأ الكوينز بترجعلك`}</p>}
        </Sheet>
      )}
      {sheet === 'local' && (
        <Sheet onClose={() => setSheet(null)}>
          <span className="grabber" aria-hidden="true" />
          <h2 className="sheet-title">{solo === 'bot' ? '🤖 العب ضد الكمبيوتر' : solo === 'chat' ? '🌍 العب مع أعضاء الشات' : '👥 على موبايل واحد'} · {GAME_ICONS[game]} {GAME_NAMES[game]}</h2>
          <p className="sheet-sub">{solo === 'bot' ? 'العب لوحدك ضد لاعبين كمبيوتر. لعبة تمرين: من غير دخولية ولا كوينز ولا ترتيب.'
            : solo === 'chat' ? 'هنقعدك مع أعضاء من الشات مستنيين يلعبوا، ولو مفيش هنفتحلك ترابيزة واللي يدخل بعدك يقعد معاك. اللي يكسب ياخد كوينز ويطلع في الترتيب.'
            : 'انت وصحابك جنب بعض على نفس الموبايل، كل واحد في دوره. لعبة تمرين: من غير دخولية ولا كوينز ولا ترتيب.'}</p>
          <div className="game-counts" role="radiogroup" aria-label="مين هيلعب">
            {[['bot', '🤖 الكمبيوتر'], ['hot', '👥 صحابي جنبي'], ['chat', '🌍 أعضاء الشات']].map(([k, l]) => (
              <button key={k} type="button" role="radio" aria-checked={solo === k} className={`game-opt game-count ${solo === k ? 'on' : ''}`} onClick={() => setSolo(k)}>{l}</button>
            ))}
          </div>
          {solo === 'chat' ? (
            <>
              <p className="game-label">عدد اللاعبين</p>
              <div className="game-counts" role="radiogroup" aria-label="عدد اللاعبين">
                {[[2, '١ ضد ١'], [4, '٤ لاعبين']].map(([n, l]) => (
                  <button key={n} type="button" role="radio" aria-checked={size === n} className={`game-opt game-count ${size === n ? 'on' : ''}`} onClick={() => setSize(n)}>{l}</button>
                ))}
              </div>
            </>
          ) : solo === 'bot' ? (
            <>
              <p className="game-label">عدد اللاعبين</p>
              <div className="game-counts" role="radiogroup" aria-label="عدد اللاعبين">
                {[[1, 'انت + كمبيوتر'], [3, 'انت + ٣ كمبيوتر']].map(([n, l]) => (
                  <button key={n} type="button" role="radio" aria-checked={opps === n} className={`game-opt game-count ${opps === n ? 'on' : ''}`} onClick={() => setOpps(n)}>{l}</button>
                ))}
              </div>
              <p className="game-label">المستوى</p>
              <div className="game-counts" role="radiogroup" aria-label="المستوى">
                {Object.entries(LEVELS).map(([k, l]) => (
                  <button key={k} type="button" role="radio" aria-checked={level === k} className={`game-opt game-count ${level === k ? 'on' : ''}`} onClick={() => setLevel(k)}>{k === 'easy' ? '😊' : k === 'medium' ? '😎' : '🔥'} {l}</button>
                ))}
              </div>
            </>
          ) : (
            <>
              <p className="game-label">عدد اللاعبين</p>
              <div className="game-counts" role="radiogroup" aria-label="عدد اللاعبين">
                {[2, 3, 4].map((n) => (
                  <button key={n} type="button" role="radio" aria-checked={humans === n} className={`game-opt game-count ${humans === n ? 'on' : ''}`} onClick={() => setHumans(n)}>{ar(n)}</button>
                ))}
              </div>
              <p className="game-label">أسامي صحابك (اختياري)</p>
              <div className="l-guests">
                {Array.from({ length: humans - 1 }, (_, i) => (
                  <input key={i} className="input" maxLength={20} placeholder={`لاعب ${ar(i + 2)}`} value={guests[i]} onChange={(ev) => setGuests((g) => g.map((x, j) => (j === i ? ev.target.value : x)))} />
                ))}
              </div>
            </>
          )}
          {game === 'ludo' && (
            <>
              <p className="game-label">نوع اللودو</p>
              <div className="game-pick" role="radiogroup" aria-label="نوع اللودو">
                {Object.entries(MODES).map(([k, v]) => (
                  <button key={k} type="button" role="radio" aria-checked={mode === k} className={`game-opt l-mode ${mode === k ? 'on' : ''}`} onClick={() => setMode(k)}>
                    <span className="game-opt-ic">{v.icon}</span><span><b>{v.name}</b><small>{v.hint}</small></span>
                  </button>
                ))}
              </div>
            </>
          )}
          {solo === 'chat'
            ? <button type="button" className="btn-primary" disabled={busy} onClick={quick}>{busy ? 'لحظة...' : `يلا نلعب ${GAME_ICONS[game]}`}</button>
            : <button type="button" className="btn-primary" onClick={startLocal}>يلا نلعب {GAME_ICONS[game]}</button>}
        </Sheet>
      )}
      {sheet === 'friend' && (
        <Sheet onClose={() => setSheet(null)}>
          <span className="grabber" aria-hidden="true" />
          <h2 className="sheet-title">⚔️ تحدّي صاحبك</h2>
          <p className="sheet-sub">هنفتح ترابيزة ١ ضد ١ ونبعتله الدعوة في الخاص. وتقدر كمان تتحدّى أي حد من بروفايله.</p>
          {friends.length === 0 ? <p className="game-hint">لسه مكلمتش حد في الخاص. افتح بروفايل أي عضو ودوس «العب لودو معاه».</p>
            : <div className="lfriends">{friends.map((uid) => <FriendRow key={uid} uid={uid} onPick={(u, n) => !busy && challenge(u, n)} />)}</div>}
        </Sheet>
      )}
      {luck && <MiniGamesSheet me={user.uid} start={luck} onClose={() => setLuck(null)} showToast={showToast} />}
      {sheet === 'wallet' && <WalletSheet uid={user.uid} wallet={wallet} admin={admin} onClose={() => setSheet(null)} showToast={showToast} start={admin || guest ? 'frame' : 'top'} />}
      {!admin && !guest && !dailyClosed && wallet && !dailyState(wallet)?.claimed && <DailyPopup uid={user.uid} wallet={wallet} onClose={() => setDailyClosed(true)} showToast={showToast} />}
      {sheet === 'board' && <LudoBoardSheet me={user.uid} kind={game} onClose={() => setSheet(null)} />}
      {sheet === 'rules' && game === 'snakes' && (
        <Sheet onClose={() => setSheet(null)}>
          <span className="grabber" aria-hidden="true" />
          <h2 className="sheet-title">📜 قواعد السلم والتعبان</h2>
          <ul className="g-rules">
            <li>🎲 كل لاعب بيرمي النرد وقطعته بتمشي بعدد النقط، وأول واحد يوصل لخانة <b>١٠٠</b> يكسب.</li>
            <li>🪜 لو وقفت على أول <b>السلم</b> بتطلع لآخره.</li>
            <li>🐍 لو وقفت على راس <b>التعبان</b> بتنزل لديله.</li>
            <li>6️⃣ الـ٦ بتديك دور كمان.</li>
            <li>🎯 لازم توصل ١٠٠ بالظبط، لو الرقم أكبر بتفضل مكانك.</li>
            <li>⏱ لكل دور ٤٥ ثانية، ولو اتأخرت دورك بيعدّي.</li>
          </ul>
        </Sheet>
      )}
      {sheet === 'rules' && game === 'pool' && (
        <Sheet onClose={() => setSheet(null)}>
          <span className="grabber" aria-hidden="true" />
          <h2 className="sheet-title">📜 قواعد البلياردو (٨ كور)</h2>
          <ul className="g-rules">
            <li>🎱 ١٥ كورة: <b>سادة ١–٧</b>، <b>مقلّمة ٩–١٥</b>، والـ<b>٨</b> السودا.</li>
            <li>⚪ أول ضربة: حط البيضا قبل الخط واكسر. <b>اسحب لورا من البيضا واسيب</b> — الخط بيوريك هتخبط فين.</li>
            <li>✅ أول كورة تدخل بعد الكسر بتحدد مجموعتك. لو دخّلت من مجموعتك بتلعب تاني.</li>
            <li>❌ <b>فاول</b>: البيضا دخلت، أو مالمستش ولا كورة، أو أول كورة لمستها مش من مجموعتك → الخصم ياخد البيضا في إيده ويحطها مكان ما يحب.</li>
            <li>🏆 خلّص مجموعتك وبعدين دخّل الـ٨ = كسبت. لو الـ٨ دخلت قبل كده أو مع فاول = خسرت.</li>
            <li>⏱ لكل دور ٤٥ ثانية. السيرفر هو اللي بيحسب كل ضربة.</li>
          </ul>
        </Sheet>
      )}
      {sheet === 'rules' && game === 'cards' && (
        <Sheet onClose={() => setSheet(null)}>
          <span className="grabber" aria-hidden="true" />
          <h2 className="sheet-title">📜 قواعد ورق كيمت</h2>
          <ul className="g-rules">
            <li>🃏 كل لاعب بياخد <b>٧ ورقات</b>، ومحدش بيشوف ورق التاني. ٤ ألوان: نيل، شمس، بردي، نار.</li>
            <li>✅ نزّل ورقة <b>بنفس اللون أو نفس الرقم</b> اللي على الأرض. لو مفيش، اسحب ورقة — ولو راكبة تقدر تنزّلها.</li>
            <li>👁 <b>عين حورس</b>: اللي بعدك دوره بيعدّي. 🪲 <b>الجعران</b>: الدور بيلف في الاتجاه التاني.</li>
            <li>🐍 <b>الكوبرا</b>: اللي بعدك يسحب ٢ ودوره يعدّي.</li>
            <li>☥ <b>العنخ</b>: تختار اللون. 👑 <b>الفرعون</b>: تختار اللون واللي بعدك يسحب ٤ ودوره يعدّي.</li>
            <li>🏆 أول واحد يخلّص ورقه يكسب الحصالة.</li>
            <li>⏱ لكل دور ٣٠ ثانية — اللي يتأخر بيسحب ورقة والدور بيعدّي.</li>
          </ul>
        </Sheet>
      )}
      {sheet === 'rules' && game === 'carrom' && (
        <Sheet onClose={() => setSheet(null)}>
          <span className="grabber" aria-hidden="true" />
          <h2 className="sheet-title">📜 قواعد الكيرم</h2>
          <ul className="g-rules">
            <li>🎯 لاعبين: الأول بحجارة <b>العاج</b> (الفاتحة) والتاني بحجارة <b>الأبنوس</b> (الغامقة)، ٩ لكل واحد.</li>
            <li>☥ حرّك الحجر الدهب على خطك، و<b>اسحب لورا منه واسيب</b> زي النبلة: كل ما تسحب أكتر الضربة تبقى أقوى.</li>
            <li>✅ لو دخّلت حجر من بتاعك بتلعب تاني.</li>
            <li>👑 الملكة الحمرا: لو دخّلتها لازم <b>تغطّيها</b> بحجر من بتاعك في نفس الضربة أو اللي بعدها، وإلا ترجع النص.</li>
            <li>❌ لو الحجر الدهب دخل الجيب: دورك بيعدّي، وحجر من اللي دخّلتهم بيرجع النص.</li>
            <li>🏆 أول واحد يدخّل حجارته التسعة يكسب الحصالة.</li>
            <li>⏱ لكل دور ٣٠ ثانية. السيرفر هو اللي بيحسب كل ضربة، فمحدش يقدر يغش.</li>
          </ul>
        </Sheet>
      )}
      {sheet === 'rules' && game === 'domino' && (
        <Sheet onClose={() => setSheet(null)}>
          <span className="grabber" aria-hidden="true" />
          <h2 className="sheet-title">📜 قواعد الدومينو</h2>
          <ul className="g-rules">
            <li>🁫 كل لاعب بياخد <b>٧ حتت</b>، ومحدش بيشوف ورق التاني.</li>
            <li>👑 اللي معاه أكبر دبل بيبدأ.</li>
            <li>🔗 بتحط حتة رقمها زي أي طرف من الطرفين. لو الحتة تنفع على الناحيتين بنسألك تحطها فين.</li>
            <li>🁢 في الـ١ ضد ١: لو مفيش حتة راكبة <b>بتسحب</b> لحد ما تلاقي، ولو السحب خلص الدور بيعدّي.</li>
            <li>🏆 أول واحد يخلّص ورقه يكسب. ولو اللعبة اتقفلت ومحدش عارف يلعب، <b>أقل مجموع نقط</b> يكسب.</li>
            <li>⏱ لكل دور ٤٥ ثانية.</li>
          </ul>
        </Sheet>
      )}
      {sheet === 'rules' && game === 'ludo' && (
        <Sheet onClose={() => setSheet(null)}>
          <span className="grabber" aria-hidden="true" />
          <h2 className="sheet-title">📜 قواعد لودو كيمت</h2>
          <ul className="g-rules">
            <li>🎲 كل لاعب معاه ٤ قطع، وأول واحد يوصّل الأربعة لنص اللوحة يكسب.</li>
            <li>6️⃣ لازم تجيب <b>٦</b> علشان تطلّع قطعة من البيت، والـ٦ بتديك دور كمان.</li>
            <li>💥 لو وقفت على قطعة خصم بتضربها وترجعها البيت، وتلعب تاني.</li>
            <li>⭐ المربعات اللي عليها نجمة وخانات الخروج <b>أمان</b>، محدش يتضرب فيها.</li>
            <li>👆 لو عندك أكتر من قطعة تتحرك، القطع اللي ينفع تمشي بتنوّر، دوس على واحدة.</li>
            <li>⏱ لكل دور ٤٥ ثانية، ولو اتأخرت دورك بيعدّي.</li>
            <li>🏆 كل مكسب بيتحسب في ترتيب الأسبوع.</li>
          </ul>
        </Sheet>
      )}
      {sheet === 'quiz' && (
        <Sheet onClose={() => setSheet(null)}>
          <span className="grabber" aria-hidden="true" />
          <h2 className="sheet-title">🎬 مسابقة كيمت</h2>
          <ul className="g-rules">
            <li>المسابقة بتتلعب <b>جوه الغرف</b> مع كل اللي موجودين.</li>
            <li>الأدمن أو مشرف الغرفة بيبدأها: يدخل الغرفة ← <b>«الأعضاء»</b> ← <b>«🎮 ابدأ مسابقة»</b>.</li>
            <li>السؤال بيظهر فوق في الغرفة، وأول واحد يكتب الإجابة الصح في الشات ياخد نقطة.</li>
            <li>أنواع الأسئلة: خمّن الفيلم بالإيموجي، الكلمة المخفية، كمّل المثل، وأسئلة عن مصر.</li>
            <li>كل ما تجاوب صح اسمك بيتلوّن وبتاخد لقب: <b>📜 كاتب</b> ← <b>🪶 حكيم</b> ← <b>🦅 كاهن</b> ← <b>☥ فرعون المسابقة</b>، والأول في الأسبوع ياخد <b>🥇 بطل الأسبوع</b>.</li>
          </ul>
          <button type="button" className="btn-primary" onClick={() => navigate('/rooms')}>روح للغرف</button>
        </Sheet>
      )}
      {toast}
    </main>
  )
}
