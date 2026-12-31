// 🎮 ألعاب الغرفة: الزهر، وعجلة الحظ الفرعونية، وحجر ورقة مقص (والحسبة كلها على السيرفر)
import { useEffect, useState } from 'react'
import { useGcConfig } from '../gamecenter/api.js'
import { mergeGames } from '../gamecenter/registry.js'
import { pb, live } from '../pb/client.js'
import { Sheet } from './ui.jsx'
import { GoldIcon } from './SkinArt.jsx'
import { ar } from '../utils.js'
import { isPlay } from '../browser.js'
import { E3 } from './E3.jsx'
import { LuckHappyStrip } from './LuckHappy.jsx'
import { LUCK_GAMES, LuckGame, useLuck } from './LuckGames.jsx'
import { fmtC } from '../cu.js'

const post = (p, body) => pb.send(`/api/kemet/mini/${p}`, { method: 'POST', body, requestKey: null })
const HANDS = { rock: '✊', paper: '✋', scissors: '✌️' }
const HAND_IMG = (h) => `${import.meta.env.BASE_URL}games/art/h-${h}.webp`
const HAND_AR = { rock: 'حجر', paper: 'ورقة', scissors: 'مقص' }
// 🎲 زهر 3D حقيقي: مكعّب بيلف ويقف على الرقم
const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] }
// الوش اللي عليه الرقم ده بيبقى قدام: الدوران المطلوب لكل رقم
const FACE_ROT = { 1: 'rotateX(0deg) rotateY(0deg)', 2: 'rotateX(0deg) rotateY(-90deg)', 3: 'rotateX(-90deg) rotateY(0deg)', 4: 'rotateX(90deg) rotateY(0deg)', 5: 'rotateX(0deg) rotateY(90deg)', 6: 'rotateX(0deg) rotateY(180deg)' }
function Die3D({ n, rolling, k }) {
  const faces = [[1, 'f1'], [2, 'f2'], [3, 'f3'], [4, 'f4'], [5, 'f5'], [6, 'f6']]
  return (
    <div className="die3d-scene">
      <div key={k} className={`die3d ${rolling ? 'spin' : 'land'}`} style={{ '--end': `rotateX(-18deg) rotateY(22deg) ${FACE_ROT[n]}` }}>
        {faces.map(([v, c]) => (
          <span key={c} className={`die3d-face ${c}`}>{Array.from({ length: 9 }, (_, i) => <i key={i} className={PIPS[v].includes(i + 1) ? 'on' : ''} />)}</span>
        ))}
      </div>
      <b className="die3d-shadow" />
    </div>
  )
}
const err = (e) => e?.response?.message || 'حصلت مشكلة، جرب تاني'

function useMine() {
  const [m, setM] = useState(null)
  const load = () => pb.send('/api/kemet/mini/me', { requestKey: null }).then(setM).catch(() => {})
  useEffect(() => { load() }, [])
  return [m, load]
}

function Bets({ bets, bet, setBet }) {
  return (
    <div className="mg-bets">
      {(bets || [10, 50, 100, 200, 500]).map((b) => (
        <button key={b} type="button" className={bet === b ? 'on' : ''} onClick={() => setBet(b)}><E3 t={`${fmtC(b)} 🪙`} /></button>
      ))}
    </div>
  )
}

function Dice({ room, mine, reload, showToast }) {
  const [bet, setBet] = useState(50)
  const [res, setRes] = useState(null)
  const [busy, setBusy] = useState(false)
  const play = async (pick) => {
    setBusy(true); setRes({ rolling: true })
    try {
      const r = await post('dice', { bet, pick, room })
      setTimeout(() => { setRes({ ...r, pick }); setBusy(false); reload() }, 900)
    } catch (e) { setRes(null); setBusy(false); showToast(err(e)) }
  }
  return (
    <div className="mg-game">
      <div className="mg-dice3d">
        <Die3D n={res?.d?.[0] || 6} rolling={res?.rolling} k={res?.d ? res.d.join() : 'a'} />
        <Die3D n={res?.d?.[1] || 1} rolling={res?.rolling} k={res?.d ? res.d.join() + 'b' : 'b'} />
      </div>
      {res?.d && <p className={`mg-res ${res.won ? 'win' : 'lose'}`}>المجموع {ar(res.sum)} — <E3 t={res.won ? `🎉 كسبت ${fmtC(res.win)} 🪙` : res.sum === 7 ? '7 — البيت كسب' : last.payout > 0 ? `رجع لك ${fmtC(last.payout)} كوين` : 'خسرت المرة دي'} /></p>}
      <Bets bets={mine?.bets} bet={bet} setBet={setBet} />
      <div className="mg-two">
        <button type="button" className="mg-btn" disabled={busy} onClick={() => play('small')}>صغير<small>2 لـ 6</small></button>
        <button type="button" className="mg-btn" disabled={busy} onClick={() => play('big')}>كبير<small>8 لـ 12</small></button>
      </div>
      <small className="mg-note">زهرتين: لو طلع اللي اخترته تاخد الضعف. لو طلع 7 البيت بيكسب.</small>
    </div>
  )
}

// أماكن اللمبات في صورة العجلة (١٢٦٤×٨٤٨)
const W3_BULBS = [[447, 85], [805, 90], [296, 150], [960, 157], [180, 253], [1081, 262], [133, 383], [1138, 388], [174, 515], [1124, 512], [295, 632], [1038, 622], [475, 708], [683, 733], [883, 702]]
// شريحة من الدايرة (الزاوية من فوق ومع عقارب الساعة زي conic-gradient)
function w3Wedge(a0, a1, r = 438) {
  const p = (d) => `${(r * Math.sin((d * Math.PI) / 180)).toFixed(1)} ${(-r * Math.cos((d * Math.PI) / 180)).toFixed(1)}`
  return `M0 0 L${p(a0)} A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${p(a1)} Z`
}
// صورة العجلة: webp، ولو الموبايل مابيعرفش يفتحها نجرّب png، ولو برضه لأ تختفي (والرسمة اللي تحتها تبان)
function W3Img({ cls, name }) {
  const [k, setK] = useState(0)
  if (k > 1) return null
  return <img className={cls} src={`${import.meta.env.BASE_URL}games/art/${name}.${k ? 'png' : 'webp'}?v=3`} alt="" aria-hidden="true" onError={() => setK((x) => x + 1)} />
}
function Wheel({ room, mine, reload, showToast }) {
  const labels = mine?.wheel || ['حظ أوفر', 'نص', 'رجّعت', '×1.5', '×2', '×3', 'كنز الفرعون ×10']
  const [rot, setRot] = useState(0)
  const [res, setRes] = useState(null)
  const [busy, setBusy] = useState(false)
  const n = labels.length
  const seg = 360 / n
  const spin = async () => {
    setBusy(true); setRes(null)
    try {
      const r = await post('wheel', { room, revision: mine?.gameRevision })
      const target = 360 * 5 + (360 - (r.slot * seg + seg / 2))
      setRot((x) => x - (x % 360) + target)
      setTimeout(() => { setRes(r); setBusy(false); reload() }, 3200)
    } catch (e) { setBusy(false); showToast(err(e)) }
  }
  const colors = ['#5A2A0E', '#C98A1B', '#1F5A75', '#8E24AA', '#2E7D4F', '#B3261E', '#F7DC8C']
  const grad = labels.map((_, i) => `${colors[i % colors.length]} ${i * seg}deg ${(i + 1) * seg}deg`).join(', ')
  return (
    <div className="mg-game">
      {/* 🎡 العجلة الدهب 3D: الإطار واللمبات والسهم والعنخ صور ثابتة، والوش الملون بيلف من تحتهم */}
      {/* 🎡 العجلة الدهب 3D: الوش الملون مرسوم SVG (بيشتغل على كل الموبايلات حتى الآيفون القديم)،
          والإطار والعنخ صور فوقه. لو الصور ماحمّلتش، فيه إطار دهب مرسوم تحتها فالعجلة عمرها ما تبان ناقصة */}
      <div className="mg-w3">
        <svg className="mg-w3-svg" viewBox="0 0 1264 848" aria-hidden="true">
          <defs>
            <radialGradient id="w3sh"><stop offset="70%" stopColor="#000" stopOpacity="0" /><stop offset="100%" stopColor="#000" stopOpacity=".45" /></radialGradient>
            <linearGradient id="w3gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fbe3a0" /><stop offset=".5" stopColor="#c9952e" /><stop offset="1" stopColor="#7a5414" /></linearGradient>
          </defs>
          <ellipse cx="635" cy="397" rx="470" ry="300" fill="url(#w3gold)" />
          <g transform="translate(635 397) scale(1 .612)">
            <g className="mg-w3-rot" style={{ transform: `rotate(${rot}deg)` }}>
              {labels.map((_, i) => <path key={i} d={w3Wedge(i * seg, (i + 1) * seg)} fill={colors[i % colors.length]} stroke="#f0cd78" strokeWidth="7" />)}
              {labels.map((l, i) => {
                const a = ((i * seg + seg / 2) * Math.PI) / 180
                const w = l.split(' ')
                const lines = w.length > 2 ? [w.slice(0, 2).join(' '), w.slice(2).join(' ')] : w.length === 2 && l.length > 8 ? w : [l]
                // الكلام بيلف عكس العجلة علشان يفضل معدول
                return (
                  <g key={l} className="mg-w3-rot" style={{ transform: `translate(${300 * Math.sin(a)}px, ${-300 * Math.cos(a)}px) rotate(${-rot}deg) scale(1, 1.35)` }}>
                    <text className={`mg-w3-lbl ${i === n - 1 ? 'dark' : ''}`} textAnchor="middle" y={(1 - lines.length) * 24 + 16}>
                      {lines.map((t, k) => <tspan key={k} x="0" dy={k ? 48 : 0}>{t}</tspan>)}
                    </text>
                  </g>
                )
              })}
            </g>
            <circle r="438" fill="url(#w3sh)" />
          </g>
          <circle cx="634" cy="387" r="62" fill="url(#w3gold)" />
        </svg>
        <W3Img cls="mg-w3-frame" name="wheel-frame" />
        {W3_BULBS.map(([x, y], i) => <i key={i} className="mg-w3-bulb" style={{ left: `${(x / 12.64).toFixed(2)}%`, top: `${(y / 8.48).toFixed(2)}%`, animationDelay: `${(i % 2) * 0.5}s` }} aria-hidden="true" />)}
        <W3Img cls="mg-w3-hub" name="wheel-hub" />
      </div>
      {res && <p className={`mg-res ${res.win > (mine?.wheelCost || 50) ? 'win' : res.win ? '' : 'lose'}`}><E3 t={res.win ? `🎉 ${labels[res.slot]} — خدت ${fmtC(res.win)} 🪙` : 'حظ أوفر المرة الجاية'} /></p>}
      {mine?.wheelWeights && <details className="mg-note"><summary>فرص ونتائج العجلة</summary><ul>{labels.map((label, index) => <li key={label}>{label} — {ar(mine.wheelWeights[index])}٪</li>)}</ul></details>}
      <button type="button" className="btn-primary lk-go" disabled={busy || mine?.wheelEnabled === false || !mine} onClick={spin}>{<E3 t={busy ? 'بتلف...' : `🎡 لِف — ${fmtC(mine?.wheelCost || 50)} 🪙`} />}</button>
    </div>
  )
}

function Mora({ room, me, mine, reload, showToast, onOpened }) {
  const [bet, setBet] = useState(50)
  const allowedBets = (mine?.bets || [10, 50, 100, 200, 500]).filter((value) => value <= (mine?.mora?.maxBet ?? 500))
  const wager = allowedBets.includes(bet) ? bet : allowedBets[0]
  const [hand, setHand] = useState('rock')
  const [open, setOpen] = useState([])
  const [last, setLast] = useState(null)
  const load = () => pb.collection('moras').getList(1, 20, { filter: pb.filter("room = {:r} && status = 'open'", { r: room || '' }), sort: '-created', requestKey: null }).then((r) => setOpen(r.items)).catch(() => {})
  useEffect(() => { load(); return live('moras', '*', load) }, [room]) // eslint-disable-line react-hooks/exhaustive-deps
  const mineOpen = open.find((m) => m.a === me)
  const start = () => post('mora', { action: 'open', bet: wager, hand, room, revision: mine?.gameRevision }).then(() => { showToast(`✊ فتحت تحدي بـ ${fmtC(wager)} 🪙 — استنى حد يقبل`); reload(); onOpened?.() }).catch((e) => showToast(err(e)))
  const cancel = (id) => post('mora', { action: 'cancel', id }).then(() => { showToast('رجعتلك الكوينز'); reload() }).catch((e) => showToast(err(e)))
  const accept = (m) => post('mora', { action: 'accept', id: m.id, hand, bet: m.bet, refundPercent: m.refundPercent || 0 }).then((r) => { setLast({ ...r, vs: m.aName }); reload() }).catch((e) => showToast(err(e)))
  return (
    <div className="mg-game">
      <p className="mg-lbl">اختار إيدك</p>
      <div className="mg-hands">
        {Object.keys(HANDS).map((h) => <button key={h} type="button" className={hand === h ? 'on' : ''} onClick={() => setHand(h)}><img className="mg-hand3d" src={HAND_IMG(h)} alt="" />{HAND_AR[h]}</button>)}
      </div>
      {last && <p className={`mg-res ${last.winner === me ? 'win' : last.winner === 'tie' ? '' : 'lose'}`}><E3 t={`انت ${HANDS[last.b]} ضد ${last.vs} ${HANDS[last.a]} — `} /><E3 t={last.winner === me ? `🎉 كسبت ${fmtC(last.payout ?? last.bet * 2)} 🪙` : last.winner === 'tie' ? '🤝 تعادل، رجعتلك الكوينز' : last.payout > 0 ? `رجع لك ${fmtC(last.payout)} كوين` : 'خسرت المرة دي'} /></p>}
      {open.filter((m) => m.a !== me).length > 0 && (
        <div className="mg-open">
          <p className="mg-lbl">تحديات مستنية حد يقبلها</p>
          {open.filter((m) => m.a !== me).map((m) => (
            <div key={m.id} className="mg-ch"><span><b>{m.aName}</b> متحدي بـ {fmtC(m.bet)} <E3 t="🪙" />{m.refundPercent > 0 && <small> · الخاسر يسترد {fmtC(Math.floor(m.bet * m.refundPercent / 100))} كوين</small>}</span><button type="button" className="pill-btn pill-gold" onClick={() => accept(m)}>اقبل بـ <E3 t={HANDS[hand]} /></button></div>
          ))}
        </div>
      )}
      {mineOpen ? (
        <div className="mg-ch mine"><span>تحديك بـ {fmtC(mineOpen.bet)} <E3 t="🪙" /> مستني حد يقبل…</span><button type="button" className="pill-btn" onClick={() => cancel(mineOpen.id)}>إلغاء</button></div>
      ) : (
        <>
          <Bets bets={allowedBets} bet={wager} setBet={setBet} />
          <button type="button" className="btn-primary lk-go" disabled={!mine || mine.mora?.enabled === false} onClick={start}><E3 t={`✊✋✌️ افتح تحدي بـ ${fmtC(wager)} 🪙`} /></button>
        </>
      )}
      <small className="mg-note">اختيارك مستخبي لحد ما حد يقبل. الخاسر يسترد {ar(mine?.mora?.refundPercent ?? 0)}٪ من دخوله في تحديك الجديد، والفائز ياخد الباقي. التعادل بيرجّع لكل واحد دخوله. لو محدش قبل في نص ساعة الكوينز بترجعلك.</small>
    </div>
  )
}

// 🎁 صندوق الكنز اليومي (نفس هدية الغرفة: صندوق كل شوية لحد عدد معيّن في اليوم)
function Chest({ showToast }) {
  const [st, setSt] = useState(null)
  const [busy, setBusy] = useState(false)
  const [got, setGot] = useState(null)
  const [, tick] = useState(0)
  useEffect(() => {
    pb.send('/api/kemet/daychest', { method: 'GET', requestKey: null }).then((r) => setSt({ left: r.left, max: r.max, readyAt: Date.now() + r.wait })).catch(() => setSt({ left: 0, max: 0, readyAt: 0 }))
    const t = setInterval(() => tick((x) => x + 1), 1000)
    return () => clearInterval(t)
  }, [])
  const wait = st ? Math.max(0, Math.ceil((st.readyAt - Date.now()) / 1000)) : 0
  const open = () => {
    setBusy(true)
    pb.send('/api/kemet/daychest', { method: 'POST' })
      .then((r) => { setGot(r.coins); setSt((s) => ({ ...s, left: r.left, readyAt: r.next })) })
      .catch((e) => showToast(err(e)))
      .finally(() => setBusy(false))
  }
  const mm = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  return (
    <div className="mg-game mg-chest">
      <div className={`mg-chest-ic ${st && st.left > 0 && !wait ? 'ready' : ''}`}><GoldIcon name="gift" size={120} /></div>
      {got != null && <p className="mg-res win"><E3 t={`🎉 خدت ${fmtC(got)} 🪙 من الصندوق!`} /></p>}
      {!st ? <p className="mg-note">بيحمّل...</p> : st.left <= 0 ? (
        <p className="mg-res">خلّصت صناديق النهارده، تعالى بكرة</p>
      ) : wait > 0 ? (
        <button type="button" className="btn-primary lk-go" disabled>الصندوق الجاي بعد {mm(wait)}</button>
      ) : (
        <button type="button" className="btn-primary lk-go" disabled={busy} onClick={open}><E3 t="🎁 افتح الصندوق ببلاش" /></button>
      )}
      {st && st.max > 0 && <small className="mg-note">صناديق النهارده: {ar(st.max - st.left)} من {ar(st.max)} — كل صندوق فيه كوينز ببلاش</small>}
    </div>
  )
}

const OLD_GAMES = [
  { k: 'chest', img: 'games/chest.webp', e: '🎁', name: 'صندوق محظوظ', c: '#c8902a' },
  { k: 'dice', img: 'games/dice.webp', e: '🎲', name: 'الزهر', c: '#b8862a' },
  { k: 'wheel', img: 'games/wheel.webp', e: '🎡', name: 'عجلة الحظ', c: '#c05a8a' },
  { k: 'mora', img: 'games/mora.webp', e: '✊', name: 'حجر ورقة مقص', c: '#5a7ad0' },
]
// 🕹 مركز النشاط: شبكة الألعاب، ودوسة على أي لعبة تفتحها
// 🎮 مركز الألعاب: المدخل بيظهر بس لو فيه لعبة متاحة (أو للأدمن علشان المعاينة)
function useGcVisible(on) {
  const cfg = useGcConfig(on)
  return !!cfg && mergeGames(cfg, { admin: cfg.admin, play: isPlay() }).length > 0
}

export function MiniGamesSheet({ room = '', me, onClose, showToast, start = '', onGameCenter, onMoraOpened }) {
  const [tab, setTab] = useState(start)
  const [mine, reload] = useMine()
  const [luck, reloadLuck] = useLuck()
  const play = isPlay()
  const gcOn = useGcVisible(!!onGameCenter && !play)
  const off = luck?.off || []
  // نسخة بلاي: الصندوق المحظوظ بس (ببلاش). الزهر والعجلة وحجر ورقة مقص فيهم رهان بكوينز فبيستخبوا
  const games = (play ? OLD_GAMES.filter((g) => g.k === 'chest') : OLD_GAMES.concat(LUCK_GAMES)).filter((g) => !off.includes(g.k))
  const cur = games.find((g) => g.k === tab)
  const isLuck = LUCK_GAMES.some((g) => g.k === tab)
  const left = mine ? Math.max(0, mine.maxLoss + Math.min(0, mine.net)) : null
  const both = () => { reload(); reloadLuck() }
  return (
    <Sheet onClose={onClose} className="mg-sheet lk-dark">
      <span className="grabber" aria-hidden="true" />
      {!cur ? (
        <>
          <h2 className="sheet-title"><E3 t="🕹" size={34} /> مركز النشاط</h2>
          {!play && onGameCenter && gcOn && (
            <button type="button" className="gc-entry" onClick={onGameCenter}>
              <img src={import.meta.env.BASE_URL + 'games/lucky-gems/game_icon.webp'} alt="" />
              <span><b>🎮 مركز الألعاب</b><small>جديد: لاكي جيمز</small></span>
              <i aria-hidden="true">‹</i>
            </button>
          )}
          {!play && luck && <p className="lk-bal"><E3 t={`رصيدك: ${fmtC(luck.coins)} 🪙 · كوينز الحظ: ${fmtC(luck.lucky)} 🍀`} /></p>}
          {!play && <LuckHappyStrip />}
          <div className="lk-grid">
            {games.map((g) => (
              <button key={g.k} type="button" className="lk-tile" style={{ '--c': g.c }} onClick={() => setTab(g.k)}>
                <span className={`lk-ic ${g.img ? 'img' : ''}`}>{g.img ? <img src={import.meta.env.BASE_URL + g.img} alt="" loading="lazy" /> : g.e}</span><b>{g.name}</b>
              </button>
            ))}
          </div>
          {!play && <small className="mg-note"><E3 t="🍀" /> الرهان من الكوينز العادية، والمكسب بيرجع لرصيدك.</small>}
        </>
      ) : (
        <>
          <h2 className="sheet-title lk-head">
            <button type="button" className="lk-back" onClick={() => { setTab(''); both() }} aria-label="رجوع">→</button>
            {cur.img ? <img className="lk-head-ic" src={import.meta.env.BASE_URL + cur.img} alt="" /> : <E3 t={cur.e} size={34} />} {cur.name}
          </h2>
          {isLuck && luck && <p className="lk-bal"><E3 t={`🪙 ${fmtC(luck.coins)} · 🍀 ${fmtC(luck.lucky)}`} /></p>}
          {tab === 'chest' && <Chest showToast={showToast} />}
          {tab === 'dice' && <Dice room={room} mine={mine} reload={both} showToast={showToast} />}
          {tab === 'wheel' && <Wheel room={room} mine={mine} reload={both} showToast={showToast} />}
          {tab === 'mora' && <Mora room={room} me={me} mine={mine} reload={both} showToast={showToast} onOpened={onMoraOpened} />}
          {isLuck && <LuckGame k={tab} room={room} mine={luck} reload={both} showToast={showToast} />}
          {mine && tab !== 'chest' && <small className="mg-limit">النهارده: تقدر تخسر لسه {fmtC(left)} <E3 t="🪙" /> بالكتير{isLuck && luck ? ` · لعبت ${ar(luck.plays)} من ${ar(luck.maxPlays)}` : ` · لعبت ${ar(mine.plays)} من ${ar(mine.maxPlays)}`}</small>}
        </>
      )}
    </Sheet>
  )
}

const LUCK_NAMES = { lgift: '🍀 الهدية المحظوظة', gems: '💎 لاكي جيمز', fruit: '🍇 فروت رويال', ...Object.fromEntries(LUCK_GAMES.map((g) => [g.k, `${g.e} ${g.name}`])) }
// اللي بيكسب في الغرفة بيظهر للكل
export function useRoomWins(room, onWin, { enabled = true, acrossRooms = false } = {}) {
  useEffect(() => {
    if (!room || !enabled) return
    return live('miniplays', '*', (ev) => {
      const r = ev.record
      if (ev.action !== 'create' || (!acrossRooms && r.room !== room) || r.win <= r.bet) return
      const lk = LUCK_NAMES[r.game]
      // ألعاب الحظ: بيظهر بس المكسب الكبير (×٥ وأكتر) علشان الشات مايتملاش
      if (lk && (r.game === 'lgift' ? r.detail?.x < 5 : r.win < r.bet * 5)) return
      const g = lk || (r.game === 'dice' ? '🎲 الزهر' : r.game === 'wheel' ? '🎡 عجلة الحظ' : '✊ حجر ورقة مقص')
      onWin(`🎉 ${r.name} كسب ${fmtC(r.win)} ${lk ? "🍀" : "🪙"} في ${g}`)
    })
  }, [room, enabled, acrossRooms]) // eslint-disable-line react-hooks/exhaustive-deps
}
