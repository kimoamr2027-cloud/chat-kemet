// 🎲 ملك النرد — معاينة محلية مستقلة (محاكاة على الجهاز، مش أونلاين ومش متصلة بالسيرفر)
// الرصيد ترفيهي مجاني منفصل تمامًا: مابيتشحنش ولا بيتحوّل ولا بيتسحب ولا بيتبدل بهدايا
import { useEffect, useMemo, useRef, useState } from 'react'
import { createEngine, DEFAULT_CFG } from './engine.js'
import { SUMS, SUM_MULT, TRIPLES, winningKeys, total, isTriple } from './rules.js'
import { pb } from '../../../pb/client.js'
import './dice-royale.css'

const A = `${import.meta.env.BASE_URL}games/dice-royale/`
const LS = 'kemet-dice-royale-v1', LS_SND = 'kemet-dice-royale-snd', LS_LANG = 'kemet-dice-royale-lang'
const T = {
  ar: {
    title: 'ملك النرد', sim: 'معاينة محلية — محاكاة على جهازك، مش لعب أونلاين ومش متصلة بالسيرفر', round: 'الجولة', open: 'التوقعات مفتوحة', LOCKED: 'اتقفلت', ROLLING: 'بيرمي النرد…', RESULT: 'النتيجة',
    small: 'صغير', big: 'كبير', smallH: '٤–١٠', bigH: '١١–١٧', sums: 'مجموع محدد', triples: 'ثلاثي محدد', balance: 'الرصيد الترفيهي', today: 'صافي النهارده', staked: 'مشاركتك',
    cancel: 'إلغاء التوقعات', rules: 'القواعد', reset: 'إعادة ضبط الرصيد', last: 'آخر ١٠ نتائج', noBal: 'رصيدك الترفيهي مش مكفي', closed: 'التوقعات اتقفلت للجولة دي',
    won: 'كسبت', lost: 'المرة الجاية', none: 'ماشاركتش في الجولة دي', triple: 'ثلاثي! الصغير والكبير والمجموع خسروا', sec: 'ث', lang: 'EN',
    free: 'كوينز ترفيهية مجانية منفصلة — ممنوع شراءها أو بيعها أو تحويلها أو سحبها أو استبدالها بهدايا أو فلوس.',
    rulesBody: ['٣ نردات عادلة، كل واحدة من ١ لـ ٦ باحتمال متساوي، والنتيجة واحدة لكل المشاركين.', 'صغير (٤–١٠) وكبير (١١–١٧): العائد ×٢.', 'مجموع محدد: ٤ أو ١٧ ×٧٠، ٥ أو ١٦ ×٣٥، ٦ أو ١٥ ×٢٣، ٧ أو ١٤ ×١٣، ٨ أو ١٣ ×٩، ٩ أو ١٢ ×٨، ١٠ أو ١١ ×٧.', 'ثلاثي محدد (١١١ … ٦٦٦): ×٢١٠ للتوقع المطابق بس.', 'لو النردات التلاتة زي بعض: الصغير والكبير وكل توقعات المجموع بتخسر.', 'العائد = قيمة التوقع × المضاعف (شامل الأصل). القيمة بتتخصم مرة واحدة وقت التسجيل.', 'تقدر تلغي قبل الإغلاق بس.'],
  },
  en: {
    title: 'Dice Royale', sim: 'Local preview — simulated on your device, not online play and not connected to the server', round: 'Round', open: 'Predictions open', LOCKED: 'Locked', ROLLING: 'Rolling…', RESULT: 'Result',
    small: 'Small', big: 'Big', smallH: '4–10', bigH: '11–17', sums: 'Exact total', triples: 'Specific triple', balance: 'Fun balance', today: 'Today net', staked: 'Your stake',
    cancel: 'Cancel predictions', rules: 'Rules', reset: 'Reset balance', last: 'Last 10 results', noBal: 'Not enough fun balance', closed: 'Predictions are closed for this round',
    won: 'You won', lost: 'Next time', none: 'You did not play this round', triple: 'Triple! Small, Big and totals lose', sec: 's', lang: 'ع',
    free: 'Free entertainment coins, fully separate — they cannot be bought, sold, transferred, withdrawn or exchanged for gifts or money.',
    rulesBody: ['Three fair dice, 1–6 each with equal chance; one shared result for everyone.', 'Small (4–10) and Big (11–17) pay ×2.', 'Exact total: 4/17 ×70, 5/16 ×35, 6/15 ×23, 7/14 ×13, 8/13 ×9, 9/12 ×8, 10/11 ×7.', 'Specific triple (111 … 666) pays ×210 for the matching pick only.', 'Any triple makes Small, Big and every total lose.', 'Return = stake × multiplier (stake included). The stake is taken once when placed.', 'You can cancel only before the round locks.'],
  },
}
const fmt = (n, lang) => new Intl.NumberFormat(lang === 'ar' ? 'ar-EG' : 'en-US').format(n)
const load = () => { try { return JSON.parse(localStorage.getItem(LS)) || undefined } catch { return undefined } }

// ⚙️ الإعدادات من اللوحة (مدة التوقع، قيم الرهان، رصيد البداية). لو السيرفر مارِدّش بنلعب بالأصلية
let cfgCache = null
export default function DiceRoyale({ ctx } = {}) {
  const [cfg, setCfg] = useState(cfgCache)
  useEffect(() => {
    if (cfgCache) return
    const done = (c) => { cfgCache = c; setCfg(c) }
    pb.send('/api/kemet/dice/cfg', { requestKey: null }).then((c) => done({
      on: c.on !== false, open: (c.openSec || 35) * 1000, chips: Array.isArray(c.chips) && c.chips.length >= 2 ? c.chips : DEFAULT_CFG.chips, start: c.start || DEFAULT_CFG.start,
    })).catch(() => done({ on: true }))
  }, [])
  if (!cfg) return <div className="drl" role="status" style={{ display: 'grid', placeItems: 'center', minHeight: 240 }}>…</div>
  if (!cfg.on) return <div className="drl" role="status" style={{ display: 'grid', placeItems: 'center', minHeight: 240, padding: 24, textAlign: 'center' }}>🎲 ملك النرد متوقفة دلوقتي، ارجع بعدين</div>
  const { on: _on, ...c } = cfg
  return <DiceGame ctx={ctx} cfg={{ ...DEFAULT_CFG, ...c }} />
}

function DiceGame({ ctx, cfg }) {
  const [lang, setLang] = useState(() => { try { return localStorage.getItem(LS_LANG) || (ctx?.lang === 'en' ? 'en' : 'ar') } catch { return 'ar' } })
  const [snd, setSnd] = useState(() => { try { return localStorage.getItem(LS_SND) !== '0' } catch { return true } })
  const eng = useMemo(() => createEngine({ cfg, state: load() }), [])
  const [v, setV] = useState(() => eng.tick())
  const [chip, setChip] = useState(cfg.chips[0])
  const [rules, setRules] = useState(false)
  const [toast, setToast] = useState('')
  const audio = useRef(null)
  const lastPhase = useRef(v.phase)
  const reqN = useRef(0)
  const t = T[lang]
  const save = () => { try { localStorage.setItem(LS, JSON.stringify(eng.state)) } catch { /* */ } }
  const say = (m) => { setToast(m); clearTimeout(say.t); say.t = setTimeout(() => setToast(''), 1800) }

  useEffect(() => {
    const id = setInterval(() => { const nv = eng.tick(); setV(nv); save() }, 250)
    return () => clearInterval(id)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (v.phase === 'ROLLING' && lastPhase.current !== 'ROLLING' && snd) {
      try { if (!audio.current) audio.current = new Audio(`${A}roll.mp3`); audio.current.currentTime = 0; audio.current.play().catch(() => {}) } catch { /* */ }
    }
    lastPhase.current = v.phase
  }, [v.phase, snd])
  useEffect(() => { try { localStorage.setItem(LS_SND, snd ? '1' : '0') } catch { /* */ } if (!snd) audio.current?.pause() }, [snd])
  useEffect(() => { try { localStorage.setItem(LS_LANG, lang) } catch { /* */ } }, [lang])

  const bet = (key) => {
    const r = eng.place(key, chip, `r${v.round}-${++reqN.current}`)
    if (!r.ok) say(r.why === 'balance' ? t.noBal : r.why === 'closed' ? t.closed : '…')
    navigator.vibrate?.(10)
    setV(eng.view()); save()
  }
  const cancel = () => { const r = eng.cancel(); if (!r.ok) say(t.closed); setV(eng.view()); save() }
  const reset = () => { eng.reset(); setV(eng.view()); save() }
  const step = (d) => { const c = cfg.chips, i = Math.max(0, Math.min(c.length - 1, c.indexOf(chip) + d)); setChip(c[i]) }

  const open = v.phase === 'OPEN'
  const showDice = v.dice && (v.phase === 'ROLLING' || v.phase === 'RESULT')
  const wins = v.phase === 'RESULT' && v.dice ? new Set(winningKeys(v.dice)) : new Set()
  const mine = v.phase === 'RESULT' && v.last?.round === v.round ? v.last : null
  const Cell = ({ k, children, cls = '' }) => (
    <button type="button" className={`drl-cell ${cls} ${wins.has(k) ? 'win' : ''} ${v.bets[k] ? 'has' : ''}`} disabled={!open} onClick={() => bet(k)} aria-label={`${k}${v.bets[k] ? ` ${v.bets[k]}` : ''}`}>
      {children}
      {v.bets[k] > 0 && <i className="drl-stake"><img src={`${A}coin.webp`} alt="" />{fmt(v.bets[k], lang)}</i>}
    </button>
  )
  return (
    <div className={`drl ${ctx ? 'in-gc' : ''}`} dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang} style={{ '--drl-bg': `url(${A}bg.webp)`, '--drl-tile': `url(${A}tile.webp)`, '--drl-tileon': `url(${A}tile_on.webp)` }}>
      <header className="drl-top">
        <img className="drl-ic" src={`${A}icon.webp`} alt="" />
        <div className="drl-tt"><b>{t.title}</b><small>{t.round} #{fmt(v.round, lang)}</small></div>
        <button type="button" className="drl-btn" onClick={() => setSnd(!snd)} aria-pressed={!snd} aria-label="sound">{snd ? '🔊' : '🔇'}</button>
        <button type="button" className="drl-btn" onClick={() => setRules(true)}>{t.rules}</button>
        <button type="button" className="drl-btn" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>{t.lang}</button>
      </header>
      <p className="drl-sim">🧪 {t.sim}</p>


      <section className={`drl-stage ph-${v.phase}`}>
        <img className="drl-cup" src={`${A}cup.webp`} alt="" />
        <div className={`drl-dice ${v.phase === 'ROLLING' ? 'rolling' : ''}`}>
          {(showDice ? v.dice : [1, 2, 3]).map((d, i) => <img key={i} src={`${A}d${d}.webp`} alt={String(d)} style={{ '--i': i }} className={showDice ? '' : 'idle'} />)}
        </div>
        <div className="drl-phase">
          <b>{open ? t.open : t[v.phase]}</b>
          {(open || v.phase === 'RESULT') && <span className="drl-timer">{fmt(Math.ceil(v.left / 1000), lang)} {t.sec}</span>}
          {showDice && v.phase === 'RESULT' && <span className="drl-total">{isTriple(v.dice) ? t.triple : `= ${fmt(total(v.dice), lang)}`}</span>}
        </div>
        {v.phase === 'RESULT' && <div className={`drl-res ${mine?.net > 0 ? 'good' : ''}`}>{mine && mine.staked ? (mine.returned > 0 ? `${t.won} ${fmt(mine.returned, lang)}` : t.lost) : t.none}</div>}
      </section>

      <div className={`drl-arrows ${open ? 'go' : ''}`} dir="ltr" aria-hidden="true">
        <span className="l">‹‹‹‹</span><b>{open || v.phase === 'RESULT' ? fmt(Math.ceil(v.left / 1000), lang) : '…'}</b><span className="r">››››</span>
      </div>
      <div className="drl-board" dir="ltr">
        <div className="drl-grid">
          <Cell k="small" cls="side"><b>{t.small}</b><small>{t.smallH} · ×2</small></Cell>
          {SUMS.slice(0, 2).map((n) => <Cell key={n} k={`s${n}`}><b>{fmt(n, lang)}</b><small>×{fmt(SUM_MULT[n], lang)}</small></Cell>)}
          <Cell k="big" cls="side"><b>{t.big}</b><small>{t.bigH} · ×2</small></Cell>
          {SUMS.slice(2).map((n) => <Cell key={n} k={`s${n}`}><b>{fmt(n, lang)}</b><small>×{fmt(SUM_MULT[n], lang)}</small></Cell>)}
        </div>
        <p className="drl-h"><span>{fmt(210, lang)}X</span> {t.triples}</p>
        <div className="drl-tris">{TRIPLES.map((n) => <Cell key={n} k={`t${n}`} cls="tri"><img src={`${A}d${n}.webp`} alt="" /><img src={`${A}d${n}.webp`} alt="" /><img src={`${A}d${n}.webp`} alt="" /></Cell>)}</div>
      </div>

      <footer className="drl-foot">
        <div className="drl-bal"><img src={`${A}coin.webp`} alt="" /><span><small>{t.balance}</small><b>{fmt(v.balance, lang)}</b></span>
          <span><small>{t.today}</small><b className={v.dayNet >= 0 ? 'up' : 'down'}>{v.dayNet > 0 ? '+' : ''}{fmt(v.dayNet, lang)}</b></span>
          <span><small>{t.staked}</small><b>{fmt(v.staked, lang)}</b></span></div>
        <div className="drl-chips">
          <button type="button" className="drl-pm" onClick={() => step(-1)} aria-label="-"><img src={`${A}btn_minus.webp`} alt="−" /></button>
          <span className="drl-amt">{fmt(chip, lang)}</span>
          <button type="button" className="drl-pm" onClick={() => step(1)} aria-label="+"><img src={`${A}btn_plus.webp`} alt="+" /></button>
        </div>
        <div className="drl-acts">
          <button type="button" className="drl-btn" disabled={!open || !v.staked} onClick={cancel}>{t.cancel}</button>
          <button type="button" className="drl-btn" onClick={reset}>{t.reset}</button>
        </div>
        <div className="drl-hist" aria-label={t.last}>
          <small>{t.last}</small>
          <div>{v.history.map((h, i) => <span key={h.round} className={(isTriple(h.dice) ? 'tri' : total(h.dice) <= 10 ? 'sm' : 'bg') + (i === 0 ? ' new' : '')} title={h.dice.join(' ')}>{fmt(total(h.dice), lang)}</span>)}</div>
        </div>
        <small className="drl-free">{t.free}</small>
      </footer>

      {rules && <div className="drl-modal" role="dialog" aria-modal="true" onClick={() => setRules(false)}>
        <div className="drl-card" onClick={(e) => e.stopPropagation()}>
          <h3>{t.rules}</h3>
          <ul>{t.rulesBody.map((x) => <li key={x}>{x}</li>)}</ul>
          <p className="drl-free">{t.free}</p>
          <button type="button" className="drl-btn on" onClick={() => setRules(false)}>OK</button>
        </div>
      </div>}
      {toast && <div className="drl-toast" role="status">{toast}</div>}
    </div>
  )
}
