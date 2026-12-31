// 🍀 مركز النشاط: ألعاب الحظ الجديدة. النتيجة بتيجي من السيرفر، والتطبيق بيحرّكها بس
// المكسب «كوينز حظ» مقفولة: بتتصرف في الهدايا بس (الرهان من الكوينز العادية)
import { E3 } from './E3.jsx'
import { useEffect, useRef, useState } from 'react'
import { pb } from '../pb/client.js'
import { ar } from '../utils.js'
import { Avatar } from './ui.jsx'
import { useUser } from '../dm.js'
import { colorIndex } from '../rooms.js'
import { fmtC, fmtCs } from '../cu.js'

const ART = (n) => `${import.meta.env.BASE_URL}games/art/${n}.webp`
const err = (e) => e?.response?.message || 'حصلت مشكلة، جرب تاني'
const BETS = [10, 50, 100, 200, 500]

export const LUCK_GAMES = [
  { k: 'chariot', img: 'games/chariot.webp', e: '🏇', name: 'سباق العربات', c: '#e0a030' },
  { k: 'number', img: 'games/number.webp', e: '7️⃣', name: 'رقم الحظ', c: '#d8505a' },
  { k: 'horus', img: 'games/horus.webp', e: '🦅', name: 'حورس ولا أنوبيس', c: '#3c8fe0' },
  { k: 'lion', img: 'games/lion.webp', e: '🦁', name: 'عجلة الأسد', c: '#f08a24' },
  { k: 'roulette', img: 'games/roulette.webp', e: '🎯', name: 'روليت كيمت', c: '#2fa86a' },
  { k: 'slots', img: 'games/slots.webp', e: '🎰', name: 'سلوت الكنوز', c: '#a04ce0' },
  { k: 'fish', img: 'games/fish.webp', e: '🐟', name: 'صيد النيل', c: '#18a0b8' },
]

export function useLuck() {
  const [m, setM] = useState(null)
  const load = () => pb.send('/api/kemet/luck/me', { requestKey: null }).then(setM).catch(() => {})
  useEffect(() => { load() }, [])
  return [m, load]
}
const playLuck = (game, bet, pick, room, extra) => pb.send('/api/kemet/luck/play', { method: 'POST', body: { game, bet, pick, room, ...extra }, requestKey: null })

function Bets({ bet, setBet, off }) {
  return (
    <div className="mg-bets">
      {BETS.map((b) => <button key={b} type="button" disabled={off} className={bet === b ? 'on' : ''} onClick={() => setBet(b)}><E3 t={`${fmtC(b)} 🪙`} /></button>)}
    </div>
  )
}
function Result({ res }) {
  if (!res) return null
  return <p className={`mg-res ${res.win > 0 ? 'win' : 'lose'}`}><E3 t={res.win > 0 ? `🎉 كسبت ${fmtC(res.win)} 🍀` : res.msg || 'حظ أوفر المرة الجاية'} /></p>
}
// كل لعبة: بتبعت الرهان، وبتستنى الحركة تخلص قبل ما تظهر النتيجة
function useRound({ game, room, reload, showToast, ms }) {
  const [bet, setBet] = useState(50)
  const [busy, setBusy] = useState(false)
  const [out, setOut] = useState(null) // نتيجة السيرفر (الحركة بتبدأ عليها)
  const [res, setRes] = useState(null) // النتيجة اللي بتظهر بعد الحركة
  const go = async (pick, extra) => {
    if (busy) return
    setBusy(true); setRes(null)
    try {
      const r = await playLuck(game, bet, pick, room, extra)
      setOut({ ...r, pick, k: Date.now() })
      setTimeout(() => { setRes(r); setBusy(false); reload() }, ms)
    } catch (e) { setBusy(false); showToast(err(e)) }
  }
  return { bet, setBet, busy, out, res, go }
}

// 🏇 سباق العربات
const CH_COL = ['#e0a030', '#d8505a', '#3c8fe0', '#2fa86a', '#a04ce0']
function Chariot(p) {
  const R = useRound({ ...p, game: 'chariot', ms: 3400 })
  const [pick, setPick] = useState(1)
  const order = R.out?.r?.order
  // العربيات بترجع لخط البداية، وبعدها بلحظة السباق يبدأ
  const [run, setRun] = useState(0)
  useEffect(() => {
    if (!R.out) return
    setRun(0)
    const t = setTimeout(() => setRun(R.out.k), 60)
    return () => clearTimeout(t)
  }, [R.out?.k]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="mg-game">
      <div className="lk-track">
        {[1, 2, 3, 4, 5].map((n) => {
          const rank = order ? order.indexOf(n) : -1
          const style = order && run === R.out.k ? { right: `calc(${86 - rank * 11}% - 10px)`, transitionDuration: `${3 + rank * 0.12}s`, transitionTimingFunction: ['cubic-bezier(.6,0,.4,1)', 'cubic-bezier(.2,.6,.6,1)', 'cubic-bezier(.5,.2,.7,.9)', 'cubic-bezier(.1,.8,.6,1)', 'linear'][(n + rank) % 5] } : { transitionDuration: '0s' }
          return (
            <button key={n} type="button" className={`lk-lane ${pick === n ? 'on' : ''}`} style={{ '--c': CH_COL[n - 1] }} disabled={R.busy} onClick={() => setPick(n)}>
              <span className="lk-num">{ar(n)}</span>
               <span className="lk-car" style={style}><img src={ART('chariot')} alt="" /></span>
              {R.res && rank === 0 && <span className="lk-flag"><E3 t="🏆" /></span>}
            </button>
          )
        })}
        <i className="lk-finish" />
      </div>
      <p className="mg-lbl">اختار عربيتك ({ar(pick)}) — لو كسبت تاخد ×4.5</p>
      <Result res={R.res} />
      <Bets bet={R.bet} setBet={R.setBet} off={R.busy} />
      <button type="button" className="btn-primary lk-go" disabled={R.busy} onClick={() => R.go(pick)}>{<E3 t={R.busy ? '🏁 السباق شغّال...' : `🏁 ابدأ السباق بـ ${fmtC(R.bet)} 🪙`} />}</button>
    </div>
  )
}

// 🔢 رقم الحظ: ٣ عجلات أرقام
function Reel({ v, spin, delay, sym }) {
  const items = sym || ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']
  return (
    <div className="lk-reel">
      <div className={`lk-strip ${spin ? 'lk-spin' : ''}`} style={{ animationDelay: `${delay}s` }}>
        {spin ? items.concat(items).map((x, i) => <span key={i}>{sym ? <SymIc s={x} /> : x}</span>) : <span key="stop" className={v == null ? '' : 'land'}>{v == null ? (sym ? <SymIc s={items[6]} /> : '7') : sym ? <SymIc s={items[v]} /> : items[v]}</span>}
      </div>
    </div>
  )
}
function useReels(R, n, ms) {
  const [spin, setSpin] = useState(false)
  const [shown, setShown] = useState(null)
  const [stop, setStop] = useState(n)
  useEffect(() => {
    if (!R.out) return
    setSpin(true); setStop(0); setShown(null)
    const ts = Array.from({ length: n }, (_, i) => setTimeout(() => setStop(i + 1), ms - (n - 1 - i) * 550))
    return () => ts.forEach(clearTimeout)
  }, [R.out?.k]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (stop >= n) setSpin(false) }, [stop, n])
  return (i) => spin && stop <= i
}
function NumberGame(p) {
  const R = useRound({ ...p, game: 'number', ms: 3000 })
  const spinning = useReels(R, 3, 3000)
  const d = R.out?.r?.d
  return (
    <div className="mg-game">
      <div className="lk-machine">
        {[0, 1, 2].map((i) => <Reel key={i} v={d?.[i]} spin={spinning(i)} delay={i * 0.05} />)}
      </div>
      <p className="mg-lbl">3 زي بعض = ×50 · 777 = ×100 · اتنين زي بعض = ×1.3</p>
      <Result res={R.res} />
      <Bets bet={R.bet} setBet={R.setBet} off={R.busy} />
      <button type="button" className="btn-primary lk-go" disabled={R.busy} onClick={() => R.go('')}>{<E3 t={R.busy ? '...' : `🎰 لف بـ ${fmtC(R.bet)} 🪙`} />}</button>
    </div>
  )
}

// 🎰 سلوت الكنوز: الجعران، العنخ، عين حورس، الهرم، القطة، الجرة، الفرعون
const SYM = [{ img: 's-scarab' }, { img: 's-ankh' }, { img: 's-eye' }, { img: 's-pyramid' }, { img: 's-cat' }, { img: 's-vase' }, { img: 's-pharaoh' }]
function SymIc({ s }) {
  return typeof s === 'string' ? <i className="lk-sym">{s}</i> : <img className="lk-sym" src={ART(s.img)} alt="" />
}
function Slots(p) {
  const R = useRound({ ...p, game: 'slots', ms: 3000 })
  const spinning = useReels(R, 3, 3000)
  const s = R.out?.r?.s
  return (
    <div className="mg-game">
      <div className="lk-machine gold">
        {[0, 1, 2].map((i) => <Reel key={i} v={s?.[i]} spin={spinning(i)} delay={i * 0.05} sym={SYM} />)}
      </div>
      <div className="lk-pay">
        {SYM.map((x, i) => <span key={i}><SymIc s={x} /><SymIc s={x} /><SymIc s={x} /> ×{ar([5, 10, 15, 25, 50, 120, 400][i])}</span>)}
      </div>
      <p className="mg-lbl">ولو اتنين جنب بعض زي بعض بترجعلك فلوسك أو أكتر</p>
      <Result res={R.res} />
      <Bets bet={R.bet} setBet={R.setBet} off={R.busy} />
      <button type="button" className="btn-primary lk-go" disabled={R.busy} onClick={() => R.go('')}>{<E3 t={R.busy ? '...' : `🎰 لف بـ ${fmtC(R.bet)} 🪙`} />}</button>
    </div>
  )
}

// 🦅 حورس ولا أنوبيس: ورقتين، الأعلى يكسب
const FACE = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
function Horus(p) {
  const R = useRound({ ...p, game: 'horus', ms: 1500 })
  const r = R.out?.r
  const open = !!R.res
  const card = (side, v) => (
    <div className={`lk-card ${open ? 'open' : ''} ${open && r && ((side === 'h' && r.h > r.a) || (side === 'a' && r.a > r.h)) ? 'won' : ''}`}>
      <div className="lk-card-in"><span className="back"><img src={ART(side === 'h' ? 'horus-card' : 'anubis-card')} alt="" /></span><span className={`front ${side}`}><b>{FACE[v] || ''}</b><small>{side === 'h' ? 'حورس' : 'أنوبيس'}</small></span></div>
    </div>
  )
  return (
    <div className="mg-game">
      <div className="lk-duel">
        <div><b>حورس</b>{card('h', r?.h)}</div>
        <span className="lk-vs">ضد</span>
        <div><b>أنوبيس</b>{card('a', r?.a)}</div>
      </div>
      <Result res={R.res} />
      <Bets bet={R.bet} setBet={R.setBet} off={R.busy} />
      <div className="lk-picks">
        <button type="button" disabled={R.busy} onClick={() => R.go('h')}>حورس<small>×2</small></button>
        <button type="button" disabled={R.busy} onClick={() => R.go('t')}>تعادل<small>×11</small></button>
        <button type="button" disabled={R.busy} onClick={() => R.go('a')}>أنوبيس<small>×2</small></button>
      </div>
      <small className="mg-note">لو الورقتين زي بعض واخترت حورس أو أنوبيس، بيرجعلك نص رهانك.</small>
    </div>
  )
}

// 🦁 عجلة الأسد: ٨ أكلات حوالين الأسد
const FOOD = ['🌽', '🍅', '🥕', '🍆', '🐟', '🥩', '🍗', '🍯']
const FOOD_AR = ['الدرة', 'الطماطم', 'الجزر', 'الباذنجان', 'السمكة', 'الستيك', 'الفرخة', 'العسل']
// أماكن الأكلات على صورة اللوحة (نسبة من العرض والطول)
const FOOD_POS = [[23.2, 22], [49.9, 12.3], [75.4, 22], [88, 45.4], [79.4, 67.7], [49.9, 76.9], [22.1, 67.7], [11.7, 45.4]]
const LION_CHIPS = [10, 50, 100, 500]
const lionInfo = () => pb.send('/api/kemet/luck/lion', { requestKey: null })
function LionTop({ top, onClose }) {
  return (
    <div className="lk-ltop" onClick={onClose}>
      <div className="lk-ltop-card">
        <b className="lk-ltop-h">حظ سعيد</b>
        <small>أكتر 3 كسبوا في عجلة الأسد النهارده</small>
        <div className="lk-ltop-row">
          {[1, 0, 2].map((i) => {
            const t = top[i]
            return (
              <div key={i} className={`lk-ltop-p p${i}`}>
                <span className="lk-ltop-crown"><E3 t="🏆" /></span>
                {t ? <LionFace t={t} /> : <i className="lk-ltop-empty">؟</i>}
                <em>{t ? t.name : '—'}</em>
                <span className="lk-ltop-won">{t ? <E3 t={`${fmtC(t.won)} 🍀`} /> : ''}</span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
function LionFace({ t }) {
  const u = useUser(t.uid)
  return <Avatar text={(t.name || '؟').charAt(0)} c={colorIndex(t.uid)} size={52} round src={u?.avatar} uid={t.uid} />
}
function Lion(p) {
  const R = useRound({ ...p, game: 'lion', ms: 2600 })
  const [chip, setChip] = useState(50)
  const [stake, setStake] = useState({}) // { رقم الأكلة: المبلغ }
  const [lastStake, setLastStake] = useState(null)
  const [hl, setHl] = useState(-1)
  const [count, setCount] = useState(0) // العد التنازلي 3 2 1
  const [info, setInfo] = useState({ last: [], top: [] })
  const [showTop, setShowTop] = useState(false)
  const X = p.mine?.lion || [5, 5, 5, 5, 10, 15, 25, 45]
  const total = Object.values(stake).reduce((a, v) => a + v, 0)
  const busy = R.busy || count > 0
  const loadInfo = () => lionInfo().then(setInfo).catch(() => {})
  useEffect(() => { loadInfo() }, [])
  useEffect(() => {
    if (!R.out) return
    const end = R.out.r.slot
    const steps = 24 + (end < 0 ? 4 : end)
    let i = 0
    let t
    const step = () => {
      setHl(i % 8)
      i++
      if (i > steps) { setHl(end); return }
      t = setTimeout(step, 40 + (i / steps) ** 3 * 260)
    }
    step()
    return () => clearTimeout(t)
  }, [R.out?.k]) // eslint-disable-line react-hooks/exhaustive-deps
  // بعد ما اللفة تخلص: نحدّث آخر النتايج، ونطلّع شاشة الكسبانين شوية
  useEffect(() => {
    if (!R.res) return
    let t
    setStake({}) // الجولة خلصت: الترابيزة تفضى (وزرار «كرّر» بيرجّع نفس الرهان)
    lionInfo().then((d) => { setInfo(d); if (d.top.length) { setShowTop(true); t = setTimeout(() => setShowTop(false), 3500) } }).catch(() => {})
    return () => clearTimeout(t)
  }, [R.res]) // eslint-disable-line react-hooks/exhaustive-deps
  const add = (i) => {
    if (busy) return
    if (total + chip > 500) { p.showToast(`مجموع الرهان في اللفة لحد ${fmtC(500)} كوين`); return }
    setStake((s) => ({ ...s, [i]: (s[i] || 0) + chip }))
  }
  const spin = (bets) => {
    if (busy || !Object.keys(bets).length) return
    setLastStake(bets); setHl(-1); setShowTop(false)
    setCount(3)
    setTimeout(() => setCount(2), 450)
    setTimeout(() => setCount(1), 900)
    setTimeout(() => { setCount(0); R.go(null, { bets }) }, 1350)
  }
  const done = R.res && !R.busy
  return (
    <div className="mg-game">
      {/* آخر النتايج (الأحدث على اليمين) */}
      <div className="lk-lhist" aria-label="آخر النتايج">
        <span className="lk-lhist-new">جديد</span>
        {info.last.length ? info.last.map((s, i) => <span key={i} className="lk-lhist-i">{s < 0 ? <E3 t="🦁" /> : <E3 t={FOOD[s]} />}</span>) : <small>لسه مالعبتش</small>}
      </div>
      <div className={`lk-lion ${R.res && R.out?.r?.slot < 0 ? 'roar' : ''}`} style={{ backgroundImage: `url(${ART('lion-board')})` }}>
        {FOOD.map((f, i) => (
          <button key={i} type="button" disabled={busy} aria-label={FOOD_AR[i]} className={`lk-food ${stake[i] ? 'on' : ''} ${hl === i ? 'hl' : ''} ${done && hl === i && stake[i] ? 'won' : ''}`} style={{ left: `${FOOD_POS[i][0]}%`, top: `${FOOD_POS[i][1]}%` }} onClick={() => add(i)}>
            {stake[i] ? <b className="lk-stake">{fmtCs(stake[i])}</b> : null}
            <small>×{ar(X[i])}</small>
          </button>
        ))}
        {count > 0 && <span key={count} className="lk-count">{ar(count)}</span>}
        {showTop && <LionTop top={info.top} onClose={() => setShowTop(false)} />}
      </div>
      {R.res && R.out?.r?.slot < 0 ? <p className="mg-res lose"><E3 t="🦁 الأسد زأر وأكل كل حاجة!" /></p> : <Result res={R.res} />}
      <p className="mg-lbl">اختار الفيشة ودوس على الأكلات — تقدر تراهن على كذا أكلة (المجموع لحد 500)</p>
      <div className="lk-chips">
        {LION_CHIPS.map((c) => <button key={c} type="button" disabled={busy} className={`lk-chip c${c} ${chip === c ? 'on' : ''}`} onClick={() => setChip(c)}>{fmtCs(c)}</button>)}
      </div>
      <div className="lk-lact">
        <button type="button" className="lk-lbtn" disabled={busy || !total} onClick={() => setStake({})}>مسح</button>
        <button type="button" className="lk-lbtn" disabled={busy || !lastStake} onClick={() => { setStake(lastStake); spin(lastStake) }}>كرّر</button>
        <button type="button" className="lk-lbtn" onClick={() => { loadInfo(); setShowTop((v) => !v) }}><E3 t="🏆" /></button>
      </div>
      <button type="button" className="btn-primary lk-go" disabled={busy || !total} onClick={() => spin(stake)}>{<E3 t={busy ? '🦁 الأسد بيلف...' : total ? `لِف بـ ${fmtC(total)} 🪙` : 'حط رهانك على أكلة الأول'} />}</button>
    </div>
  )
}

// 🎯 روليت كيمت
const REDS = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]
const ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26]
const colOf = (n) => (n === 0 ? 'g' : REDS.includes(n) ? 'r' : 'b')
function Roulette(p) {
  const R = useRound({ ...p, game: 'roulette', ms: 3200 })
  const [pick, setPick] = useState('red')
  const [rot, setRot] = useState(0)
  const [ball, setBall] = useState(180)
  const [drop, setDrop] = useState(true)
  const base = useRef(0)
  const bBase = useRef(180)
  // العجلة بتلف مع عقارب الساعة والكورة عكسها، والاتنين بيقفوا والرقم الكسبان قدامك (تحت)
  useEffect(() => {
    if (!R.out) return
    const i = ORDER.indexOf(R.out.r.n)
    base.current += 360 * 5 + (((180 - (i * 360) / 37 - (base.current % 360)) % 360) + 720) % 360
    setRot(base.current)
    const b0 = bBase.current - 360 * 7
    bBase.current = b0 - ((((b0 - 180) % 360) + 360) % 360)
    setBall(bBase.current); setDrop(false)
    const t = setTimeout(() => setDrop(true), 2300)
    return () => clearTimeout(t)
  }, [R.out?.k]) // eslint-disable-line react-hooks/exhaustive-deps
  const seg = 360 / 37
  // الخانة رقم i من (i×seg − نص خانة) لـ (i×seg + نص خانة)، فبنبدأ الدايرة من −نص خانة علشان خانة الصفر تبقى كاملة
  const grad = `conic-gradient(from ${-seg / 2}deg, ${ORDER.map((n, i) => `${n === 0 ? '#1c9a5a' : REDS.includes(n) ? '#c8323c' : '#1a1a22'} ${i * seg}deg ${(i + 1) * seg}deg`).join(',')})`
  const n = R.res ? R.out.r.n : null
  const label = { red: '🔴 أحمر ×2', black: '⚫ أسود ×2', odd: 'فردي ×2', even: 'زوجي ×2' }
  return (
    <div className="mg-game lk-roul">
      {/* 🎯 روليت 3D: طبق إزاز مايل، عجلة الأرقام، البرج النحاس في النص، والكورة البيضا */}
      <div className="lk-rl3">
        <div className="lk-rl3-tilt">
          {[5, 4, 3, 2, 1].map((z) => <i key={z} className="lk-rl3-side" style={{ transform: `translateZ(${-z * 4}px)` }} aria-hidden="true" />)}
          <i className="lk-rl3-bowl" aria-hidden="true" />
          <i className="lk-rl3-track" aria-hidden="true" />
          <div className="lk-rl3-wheel" style={{ transform: `rotate(${rot}deg)` }}>
            <div className="lk-rl3-pockets" style={{ background: `repeating-conic-gradient(from ${-seg / 2}deg, rgba(255,215,120,.9) 0 .8deg, transparent .8deg ${seg}deg), ${grad}` }} />
            {ORDER.map((x, i) => <span key={x} style={{ transform: `rotate(${i * seg}deg)` }}>{x}</span>)}
            <i className="lk-rl3-cone" />
          </div>
          <div className="lk-rl3-orbit" style={{ transform: `rotate(${ball}deg)` }}>
            <i className={`lk-rl3-ball ${drop ? 'in' : ''}`} />
          </div>
          <img className="lk-rl3-turret" src={ART('rl-turret')} alt="" />
        </div>
        {n != null && <b className={`lk-rl3-n ${colOf(n)}`}>{n}</b>}
      </div>
      <Result res={R.res} />
      <div className="lk-rbets">
        {Object.keys(label).map((k) => <button key={k} type="button" disabled={R.busy} className={pick === k ? 'on' : ''} onClick={() => setPick(k)}><E3 t={label[k]} /></button>)}
      </div>
      <div className="lk-rgrid">
        {Array.from({ length: 37 }, (_, i) => <button key={i} type="button" disabled={R.busy} className={`${colOf(i)} ${pick === `n${i}` ? 'on' : ''}`} onClick={() => setPick(`n${i}`)}>{i}</button>)}
      </div>
      <p className="mg-lbl">رقم واحد بالظبط = ×36</p>
      <Bets bet={R.bet} setBet={R.setBet} off={R.busy} />
      <button type="button" className="btn-primary lk-go" disabled={R.busy} onClick={() => R.go(pick)}>{<E3 t={R.busy ? '...' : `🎯 لف على ${pick.startsWith('n') ? pick.slice(1) : label[pick]} بـ ${fmtC(R.bet)} 🪙`} />}</button>
    </div>
  )
}

// 🐟 صيد النيل: السمك بيعوم، دوس على سمكة ترمي الشبكة
const FISH = [
  { k: 's', x: 2, d: 7, w: 46, hue: 0 }, { k: 'm', x: 5, d: 8, w: 58, hue: 140 }, { k: 'l', x: 10, d: 9, w: 72, hue: 250 },
  { k: 'c', img: 'croc', x: 30, d: 11, w: 84 }, { k: 'g', x: 100, d: 6, w: 56, gold: true },
]
let fid = 0
function Fish(p) {
  const [bet, setBet] = useState(10)
  const [fish, setFish] = useState([])
  const [pops, setPops] = useState([])
  const [busy, setBusy] = useState(false)
  const [res, setRes] = useState(null)
  useEffect(() => {
    const spawn = () => {
      const w = [40, 25, 18, 10, 3]
      let r = Math.random() * 96, i = 0
      while (r >= w[i]) { r -= w[i]; i++ }
      const f = { ...FISH[i], id: ++fid, y: 8 + Math.random() * 74, rtl: Math.random() < 0.5 }
      setFish((a) => a.concat(f).slice(-9))
      setTimeout(() => setFish((a) => a.filter((x) => x.id !== f.id)), f.d * 1000)
    }
    for (let i = 0; i < 4; i++) setTimeout(spawn, i * 500)
    const t = setInterval(spawn, 1300)
    return () => clearInterval(t)
  }, [])
  const shoot = async (f, ev) => {
    if (busy) return
    const box = ev.currentTarget.parentElement.getBoundingClientRect()
    const x = ((ev.clientX - box.left) / box.width) * 100, y = ((ev.clientY - box.top) / box.height) * 100
    setBusy(true)
    const pid = ++fid
    setPops((a) => a.concat({ id: pid, x, y, t: '🕸️' }))
    try {
      const r = await playLuck('fish', bet, f.k, p.room)
      setPops((a) => a.map((q) => (q.id === pid ? { ...q, t: r.win ? `+${fmtC(r.win)}` : 'هربت', win: !!r.win } : q)))
      if (r.win) setFish((a) => a.filter((q) => q.id !== f.id))
      setRes(r.win ? { win: r.win } : { win: 0, msg: 'السمكة هربت 💨' })
      p.reload()
    } catch (e) { p.showToast(err(e)) }
    setTimeout(() => setPops((a) => a.filter((q) => q.id !== pid)), 1100)
    setBusy(false)
  }
  return (
    <div className="mg-game">
      <div className="lk-nile">
        {fish.map((f) => (
          <button key={f.id} type="button" className={`lk-fish ${f.rtl ? 'rtl' : ''} ${f.gold ? 'gold' : ''}`} style={{ top: `${f.y}%`, animationDuration: `${f.d}s` }} onPointerDown={(ev) => shoot(f, ev)}>
            {f.e ? <span>{f.e}</span> : <img src={ART(f.img || 'fish')} alt="" style={{ width: f.w, filter: f.hue ? `hue-rotate(${f.hue}deg)` : undefined }} />}<small>×{ar(f.x)}</small>
          </button>
        ))}
        {pops.map((q) => <span key={q.id} className={`lk-pop ${q.win ? 'win' : ''}`} style={{ left: `${q.x}%`, top: `${q.y}%` }}><E3 t={q.t} /></span>)}
      </div>
      <Result res={res} />
      <Bets bet={bet} setBet={setBet} />
      <small className="mg-note">كل شبكة بـ {fmtC(bet)} <E3 t="🪙" />. السمكة الأكبر مضاعفها أعلى بس أصعب تتصاد: الصغيرة ×2 · الخضرا ×5 · البنفسجي الكبيرة ×10 · التمساح ×30 · السمكة الدهب ×100</small>
    </div>
  )
}

const VIEWS = { chariot: Chariot, number: NumberGame, horus: Horus, lion: Lion, roulette: Roulette, slots: Slots, fish: Fish }
export function LuckGame({ k, ...p }) {
  const V = VIEWS[k]
  return V ? <V {...p} /> : null
}
