// 🍲 فود رويال — لعبة توقع ترفيهية بنقاط مجانية بس (مفيش كوينز). كل الحسبة على السيرفر (/api/kemet/food/*)
// العجلة ثابتة والأكل دايماً معدول؛ الإضاءة هي اللي بتلف على الخانات وبتهدى لحد الأكلة الكسبانة (بوقت السيرفر، فالكل بيشوف نفس اللحظة)
// الأصوات متولّدة (Web Audio) ومستقلة عن صوت الغرفة ومش بتروح للمايك
import { useCallback, useEffect, useRef, useState } from 'react'
import { pb } from '../../../pb/client.js'
import { Avatar } from '../../../components/ui.jsx'
import { useUser } from '../../../dm.js'
import './food.css'

const SALAD = ['lettuce', 'mushroom', 'tomato', 'onion'], PIZZA = ['steak', 'shrimp', 'fish', 'lobster']
const T = {
  ar: {
    title: 'فود رويال', round: 'جولة', pts: 'نقاط اللعبة', today: 'النهارده', help: 'إزاي بتلعب', top: 'الأفضل', last: 'آخر النتايج', sound: 'الصوت والمؤثرات',
    select: 'اختار أكلة', lock: 'الاختيارات اتقفلت', spin: 'بنختار الأكلة…', show: 'النتيجة', next: 'الجولة الجاية بعد', mine: 'اختيارك', none: 'لسه مااخترتش',
    win: 'توقعك صح!', lose: 'المرة الجاية إن شاء الله', noPick: 'مااخترتش في الجولة دي', players: 'المشاركين', noPlayers: 'لسه محدش اختار', winners: 'الفايزين',
    salad: 'فعالية السلطة 🥗 — كل الخضار كسبت ×5', pizza: 'فعالية البيتزا 🍕 — كل البروتين كسب بمضاعفه', day: 'اليوم', week: 'الأسبوع', all: 'الكل', rank: 'ترتيبك',
    close: 'تمام', mute: 'كتم صوت اللعبة', vol: 'مستوى الصوت', low: 'تقليل المؤثرات (للموبايلات الضعيفة)', guest: 'سجّل حسابك الأول علشان تلعب', err: 'حصلت مشكلة، جرب تاني', offline: 'النت فاصل — بنحاول نوصل تاني…',
    free: 'نقاط ترفيهية مجانية: مش بتتشحن ولا بتتباع ولا بتتحول ولا بتتسحب، ومالهاش أي قيمة',
    how: (c) => [
      `كل جولة: ${c.sel} ثانية تختار فيها الأكلة اللي متوقع العجلة تقف عليها ← قفل ${c.lock} ثانية ← العجلة ${c.spin} ثواني ← النتيجة ${c.show} ثواني.`,
      'تقدر تغير اختيارك لحد ما الاختيارات تتقفل. اختيار واحد بس في الجولة.',
      `المشاركة مجانية تماماً. التوقع الصح بيكسب ${c.stake} × المضاعف نقطة، والغلط صفر.`,
      'النتيجة بتتسحب على السيرفر بعشوائية آمنة، ومش بتتأثر بنقاطك ولا باختيارات حد ولا بالنتايج اللي فاتت، ومحدش (ولا الإدارة) يقدر يغيرها.',
    ],
    probs: 'احتمالات كل نتيجة', evOff: 'الفعاليات الخاصة مقفولة دلوقتي', nextCfg: (k) => `في إعدادات جديدة هتبدأ من الجولة #${k}`,
  },
  en: {
    title: 'Food Royale', round: 'Round', pts: 'Game points', today: 'Today', help: 'How to play', top: 'Top', last: 'Last results', sound: 'Sound & effects',
    select: 'Pick a food', lock: 'Picks locked', spin: 'The wheel is choosing…', show: 'Result', next: 'Next round in', mine: 'Your pick', none: 'No pick yet',
    win: 'Correct!', lose: 'Better luck next round', noPick: 'You didn’t pick this round', players: 'Players', noPlayers: 'No picks yet', winners: 'Winners',
    salad: 'Salad event 🥗 — all veggies win ×5', pizza: 'Pizza event 🍕 — all proteins win their multiplier', day: 'Day', week: 'Week', all: 'All', rank: 'Your rank',
    close: 'OK', mute: 'Mute game sound', vol: 'Volume', low: 'Reduced effects (weak phones)', guest: 'Sign up first to play', err: 'Something went wrong', offline: 'Offline — reconnecting…',
    free: 'Free entertainment points: not purchasable, sellable, transferable or redeemable, with no value',
    how: (c) => [
      `Each round: ${c.sel}s to pick the food you think the wheel will land on → ${c.lock}s lock → ${c.spin}s wheel → ${c.show}s result.`,
      'You can change your pick until picks lock. One pick per round.',
      `Playing is free. A correct pick earns ${c.stake} × multiplier points; a wrong pick earns 0.`,
      'Results are drawn on the server with secure randomness, never based on your points, anyone’s picks or past results; nobody (not even admins) can change them.',
    ],
    probs: 'Probability of each result', evOff: 'Special events are currently off', nextCfg: (k) => `New settings start from round #${k}`,
  },
}
const NAMES = { ar: { lobster: 'لوبستر', fish: 'سمك', shrimp: 'جمبري', steak: 'ستيك', onion: 'بصل', tomato: 'طماطم', mushroom: 'مشروم', lettuce: 'خس', salad: 'سلطة', pizza: 'بيتزا' }, en: { lobster: 'Lobster', fish: 'Fish', shrimp: 'Shrimp', steak: 'Steak', onion: 'Onion', tomato: 'Tomato', mushroom: 'Mushroom', lettuce: 'Lettuce', salad: 'Salad', pizza: 'Pizza' } }
const fmt = (n) => Number(n || 0).toLocaleString('en-US')
const pct = (p) => (p * 100).toFixed(p < 0.1 ? 2 : 1) + '%'
const SKEY = 'kemet-food-prefs'
const loadPrefs = () => { try { const v = JSON.parse(localStorage.getItem(SKEY) || '{}'); return { vol: v.vol >= 0 && v.vol <= 1 ? v.vol : 0.5, mute: !!v.mute, low: !!v.low } } catch (_) { return { vol: 0.5, mute: false, low: false } } }

function useSfx(prefs) {
  const ref = useRef(null)
  useEffect(() => { if (ref.current) ref.current.g.gain.value = prefs.vol * 0.5 }, [prefs.vol])
  useEffect(() => () => { try { ref.current?.ac.close() } catch (_) { /* */ } }, [])
  return useCallback((k) => {
    if (prefs.mute || prefs.vol <= 0) return
    try {
      if (!ref.current) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const ac = new AC(), g = ac.createGain(); g.gain.value = prefs.vol * 0.5; g.connect(ac.destination); ref.current = { ac, g } }
      const { ac, g: out } = ref.current
      if (ac.state === 'suspended') ac.resume().catch(() => {})
      const tone = (type, f, t, d, p) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(p, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.05) }
      const t = ac.currentTime
      if (k === 'pick') { tone('triangle', 740, t, 0.1, 0.16); tone('sine', 1110, t + 0.05, 0.12, 0.1) }
      if (k === 'tick') tone('square', 1000, t, 0.05, 0.06)
      if (k === 'last') tone('square', 1400, t, 0.12, 0.1)
      if (k === 'step') tone('triangle', 520 + Math.random() * 80, t, 0.05, 0.08)
      if (k === 'reveal') { tone('sine', 660, t, 0.25, 0.14); tone('sine', 990, t + 0.12, 0.3, 0.12) }
      if (k === 'win') [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone('triangle', f, t + i * 0.09, 0.35, 0.13))
      if (k === 'event') [392, 523, 659, 784, 1047].forEach((f, i) => { tone('sawtooth', f, t + i * 0.07, 0.25, 0.05); tone('triangle', f * 2, t + i * 0.07, 0.3, 0.08) })
    } catch (_) { /* */ }
  }, [prefs.mute, prefs.vol])
}

function Person({ u, name }) {
  const x = useUser(u)
  return <span className="fdr-person" title={name}><Avatar uid={u} src={x?.avatar} text={(name || '؟').charAt(0)} size={30} round /></span>
}

export default function FoodRoyale({ ctx }) {
  const { lang = 'ar', reportError, active = true } = ctx || {}
  const base = (ctx && ctx.base) || import.meta.env.BASE_URL
  const A = base + 'games/food-royale/'
  const t = T[lang] || T.ar, N = NAMES[lang] || NAMES.ar
  const guest = !!pb.authStore.record?.guest
  const [s, setS] = useState(null)
  const [me, setMe] = useState(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [offline, setOffline] = useState(false)
  const [prefs, setPrefs] = useState(loadPrefs)
  const [modal, setModal] = useState('')
  const [topP, setTopP] = useState('day')
  const [topD, setTopD] = useState(null)
  const [, setTick] = useState(0)
  const [hi, setHi] = useState(-1) // الخانة المنورة وقت اللف
  const [count, setCount] = useState(0) // عداد النقاط المتحرك
  const off = useRef(0), sRef = useRef(null), pend = useRef(false), prev = useRef({ k: 0, phase: '', sec: -1 }), raf = useRef(0)
  sRef.current = s
  const play = useSfx(prefs)
  const sNow = () => Date.now() + off.current

  const load = useCallback(async () => {
    if (pend.current) return
    pend.current = true
    const t0 = Date.now()
    try {
      const r = await pb.send('/api/kemet/food/state', { requestKey: null })
      off.current = r.now - (t0 + (Date.now() - t0) / 2)
      setS(r); if (r.me) setMe(r.me); setOffline(false)
    } catch (e) { if (!e?.status) setOffline(true); else { setMsg(e?.response?.message || t.err); reportError?.(e) } } finally { pend.current = false }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { try { localStorage.setItem(SKEY, JSON.stringify(prefs)) } catch (_) { /* */ } }, [prefs])
  // تحديث: كل ثانية ونص، وطلب فوري عند تغيير المرحلة. بيقف لما اللعبة متصغرة أو الصفحة مخفية
  useEffect(() => {
    load()
    const iv = setInterval(() => { if (active !== false && !document.hidden) load() }, 1500)
    const on = () => load()
    window.addEventListener('online', on)
    return () => { clearInterval(iv); window.removeEventListener('online', on) }
  }, [load, active])
  useEffect(() => { const iv = setInterval(() => setTick((x) => x + 1), 200); return () => clearInterval(iv) }, [])

  const now = sNow()
  const phase = !s ? 'select' : now < s.selEnd ? 'select' : now < s.lockEnd ? 'lock' : now < s.spinEnd ? 'spin' : now < s.end ? 'show' : 'next'
  const foods = s?.cfg?.foods || []
  const res = s?.res
  const target = res ? (res.ev ? -1 : foods.indexOf(res.f)) : -1
  // طلب حالة جديدة لما الوقت المحلي يعدّي مرحلة
  useEffect(() => { if (s && (phase === 'next' || (phase === 'spin' && !res))) load() }, [phase, !!res]) // eslint-disable-line react-hooks/exhaustive-deps

  // الإضاءة المتتابعة: بتسرّع وبعدين تهدى لحد الخانة الكسبانة (أو بتلف لحد آخر اللفة في الفعاليات)
  useEffect(() => {
    cancelAnimationFrame(raf.current)
    if (!s || phase !== 'spin' || !res) { if (phase !== 'show') setHi(-1); return }
    const D = Math.max(1000, s.spinEnd - s.lockEnd - 300), end = target >= 0 ? target : 7
    const N8 = 8 * (prefs.low ? 2 : 4) + end
    let last = -1
    const step = () => {
      const u = Math.min(1, (sNow() - s.lockEnd) / D)
      const e = u < 0.15 ? 0.5 * (u / 0.15) * (u / 0.15) * 0.15 : 0.075 + (1 - Math.pow(1 - (u - 0.15) / 0.85, 3)) * 0.925 // تسارع ثم تباطؤ
      const i = Math.floor(e * N8 + 1e-6) % 8
      if (i !== last) { last = i; setHi(i); play('step') }
      if (u < 1) raf.current = requestAnimationFrame(step)
    }
    raf.current = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf.current)
  }, [phase, res?.k]) // eslint-disable-line react-hooks/exhaustive-deps

  // أصوات المراحل + عداد النقاط
  const left = s ? Math.max(0, Math.ceil(((phase === 'select' ? s.selEnd : s.end) - now) / 1000)) : 0
  useEffect(() => {
    const p = prev.current
    if (!s) return
    if (phase === 'select' && left !== p.sec && left <= 5 && left > 0) play(left === 1 ? 'last' : 'tick')
    if (phase !== p.phase && phase === 'show' && res) {
      play(res.ev ? 'event' : 'reveal')
      if (s.myPts > 0) setTimeout(() => play('win'), 350)
    }
    prev.current = { k: s.k, phase, sec: left }
  })
  useEffect(() => {
    if (phase !== 'show' || !(s?.myPts > 0)) { setCount(0); return }
    let a = 0; const target = s.myPts, t0 = performance.now()
    const f = (ts) => { const u = Math.min(1, (ts - t0) / 900); setCount(Math.round(target * (1 - Math.pow(1 - u, 3)))); if (u < 1) a = requestAnimationFrame(f) }
    a = requestAnimationFrame(f)
    return () => cancelAnimationFrame(a)
  }, [phase, s?.myPts])
  useEffect(() => {
    if (modal !== 'top') return
    pb.send('/api/kemet/food/top?p=' + topP, { requestKey: null }).then(setTopD).catch(() => setTopD({ list: [], me: null }))
  }, [modal, topP])

  const choose = async (f) => {
    if (busy || guest || phase !== 'select') return
    if (s.mine === f) return
    setBusy(true); setMsg('')
    try {
      const r = await pb.send('/api/kemet/food/pick', { method: 'POST', body: { f, k: s.k }, requestKey: null })
      setS((x) => { const c = { ...x.counts }; if (x.mine) c[x.mine] = Math.max(0, (c[x.mine] || 0) - 1); c[f] = (c[f] || 0) + 1; return { ...x, mine: r.mine, counts: c, players: x.players + (x.mine ? 0 : 1) } })
      play('pick')
    } catch (e) { setMsg(e?.response?.message || t.err) } finally { setBusy(false) }
  }

  const showing = phase === 'show' && res
  const winSet = showing ? (res.ev === 'salad' ? SALAD : res.ev === 'pizza' ? PIZZA : [res.f]) : []
  const cfg = s?.cfg
  const won = showing && s.myPts > 0

  return (
    <div className={`fdr-root ${prefs.low ? 'low' : ''}`} dir={lang === 'en' ? 'ltr' : 'rtl'} style={{ backgroundImage: `url(${A}bg.webp)` }}>
      <div className="fdr-top">
        <img className="fdr-badge" src={A + 'badge.webp'} alt="" />
        <b className="fdr-name">{t.title}</b>
        {s && <span className="fdr-chip">{t.round} #{s.k}</span>}
        <span className="fdr-sp" />
        <span className="fdr-pts" title={t.pts}>⭐ {fmt(me?.total)}</span>
        <button type="button" className="fdr-ib" onClick={() => setModal('help')} aria-label={t.help}>?</button>
        <button type="button" className="fdr-ib" onClick={() => setModal('top')} aria-label={t.top}>🏆</button>
        <button type="button" className="fdr-ib" onClick={() => setModal('sound')} aria-label={t.sound}>{prefs.mute ? '🔇' : '🔊'}</button>
      </div>
      <div className="fdr-sub"><span>{t.today}: <b>{fmt(me?.today)}</b></span><span>{t.players}: <b>{fmt(s?.players)}</b></span></div>

      <div className="fdr-board" dir="ltr" style={{ backgroundImage: `url(${A}board.webp)` }}>
        <div className="fdr-head">
          <span className={`fdr-bowl ${showing && res.ev === 'salad' ? 'win' : ''}`}><img src={A + 'salad.webp'} alt="" /><small>{N.salad}</small></span>
          <div className={`fdr-timer ph-${phase}`} dir="auto">
            <img src={A + 'ball.webp'} alt="" />
            <b className={phase === 'select' && left <= 5 ? 'hot' : ''}>{phase === 'select' || phase === 'show' ? left : '…'}</b>
            <small>{phase === 'select' ? t.select : phase === 'lock' ? t.lock : phase === 'spin' ? t.spin : t.next}</small>
          </div>
          <span className={`fdr-bowl ${showing && res.ev === 'pizza' ? 'win' : ''}`}><img src={A + 'pizza.webp'} alt="" /><small>{N.pizza}</small></span>
        </div>
        {[[0, 1, 2, 3], [7, 6, 5, 4]].map((row, ri) => (
          <div className="fdr-row" key={ri}>
            {row.map((i) => {
              const f = foods[i]
              if (!f) return null
              const isWin = winSet.indexOf(f) >= 0
              return (
                <button type="button" key={f} className={`fdr-slot ${s?.mine === f ? 'mine' : ''} ${hi === i ? 'hi' : ''} ${isWin ? 'win' : ''} ${showing && !isWin ? 'dim' : ''}`}
                  disabled={phase !== 'select' || busy || guest} onClick={() => choose(f)} aria-label={N[f]}>
                  <small className="fdr-nm">{N[f]}</small>
                  <img className="fdr-food" src={A + f + '.webp'} alt="" />
                  <em>×{cfg.x[f]}</em>
                  {phase === 'select' && s.counts[f] > 0 && <span className="fdr-cnt">{s.counts[f]}</span>}
                </button>
              )
            })}
          </div>
        ))}
      </div>

      {showing && (
        <div className={`fdr-result pop ${won ? 'won' : ''}`} style={{ backgroundImage: `url(${A}banner.webp)` }}>
          <span className="fdr-face" aria-hidden="true">{!s.mine ? '🙂' : won ? '🤩' : '🥺'}</span>
          {res.ev ? <img className="fdr-evimg" src={A + res.ev + '.webp'} alt="" /> : <img className="fdr-evimg" src={A + res.f + '.webp'} alt="" />}
          <div>
            <b>{res.ev ? t[res.ev] : `${N[res.f]} ×${cfg.x[res.f]}`}</b>
            {!s.mine ? <small>{t.noPick}</small> : won ? <strong>{t.win} +{fmt(count)} ⭐</strong> : <small>{t.lose}</small>}
          </div>
          {won && <img className="fdr-trophy" src={A + 'trophy.webp'} alt="" />}
        </div>
      )}
      {won && !prefs.low && <div className="fdr-confetti" aria-hidden="true">{Array.from({ length: 24 }, (_, i) => <i key={i} style={{ left: (i * 41) % 100 + '%', animationDelay: (i % 8) * 0.12 + 's', background: ['#ffd35a', '#b06bff', '#58c8ff', '#ff6ad5'][i % 4] }} />)}</div>}

      <div className="fdr-panel">
        <div className="fdr-mine">{t.mine}: {s?.mine ? <><img src={A + s.mine + '.webp'} alt="" /><b>{N[s.mine]} ×{cfg.x[s.mine]}</b></> : <span>{t.none}</span>}</div>
        <div className="fdr-people">
          {s?.people?.length ? s.people.map((p) => <Person key={p.u} u={p.u} name={p.name} />) : <em>{t.noPlayers}</em>}
          {s?.players > (s?.people?.length || 0) && <span className="fdr-more">+{s.players - s.people.length}</span>}
        </div>
        {showing && s.winners?.length > 0 && <div className="fdr-winners"><small>{t.winners}</small>{s.winners.map((w) => <span key={w.u}>{w.name} +{fmt(w.n)}</span>)}</div>}
        <div className="fdr-last"><small>{t.last}</small><div>{(s?.last || []).map((r) => <img key={r.k} src={A + r.f + '.webp'} alt={N[r.f]} title={'#' + r.k + ' ' + N[r.f]} />)}</div></div>
        <p className="fdr-note">{t.free}</p>
      </div>
      <div className="fdr-news" aria-live="polite"><span>📢</span><p key={s?.last?.[0]?.k}>{s?.winners?.length ? s.winners.slice(0, 3).map((w) => `${w.name} +${fmt(w.n)}`).join(' · ') : s?.last?.[0] ? `${t.last}: ${N[s.last[0].f]}` : t.free}</p></div>

      {offline && <div className="fdr-toast">{t.offline}</div>}
      {msg && <div className="fdr-toast" role="alert" onClick={() => setMsg('')}>{msg}</div>}
      {guest && <div className="fdr-toast soft">{t.guest}</div>}

      {modal && (
        <div className="fdr-modal" role="dialog" onClick={(e) => { if (e.target === e.currentTarget) setModal('') }}>
          <div>
            {modal === 'help' && cfg && <>
              <b>{t.help}</b>
              <ol>{t.how(cfg).map((x, i) => <li key={i}>{x}</li>)}</ol>
              <p className="fdr-subt">{t.probs}:</p>
              <div className="fdr-probs">{foods.map((f) => <span key={f}><img src={A + f + '.webp'} alt="" />×{cfg.x[f]}<b>{pct(cfg.probs.foods[f])}</b></span>)}</div>
              {cfg.salad.on || cfg.pizza.on ? <div className="fdr-probs ev">
                {cfg.salad.on && <span><img src={A + 'salad.webp'} alt="" />{t.salad}<b>{pct(cfg.probs.salad)}</b></span>}
                {cfg.pizza.on && <span><img src={A + 'pizza.webp'} alt="" />{t.pizza}<b>{pct(cfg.probs.pizza)}</b></span>}
              </div> : <p className="fdr-subt">{t.evOff}</p>}
              {cfg.next && <p className="fdr-subt">{t.nextCfg(cfg.next.k)}</p>}
              <p className="fdr-subt">{t.free}</p>
            </>}
            {modal === 'top' && <>
              <b>{t.top}</b>
              <div className="fdr-tabs">{['day', 'week', 'all'].map((p) => <button type="button" key={p} className={topP === p ? 'on' : ''} onClick={() => { setTopD(null); setTopP(p) }}>{t[p]}</button>)}</div>
              {!topD ? <p className="fdr-subt">…</p> : topD.list.length ? <ol className="fdr-lb">{topD.list.map((r, i) => <li key={r.uid}><i>{i + 1}</i><span>{r.name}</span><b>{fmt(r.n)}</b></li>)}</ol> : <p className="fdr-subt">{t.noPlayers}</p>}
              {topD?.me && <p className="fdr-subt">{t.rank}: #{topD.me.rank} · {fmt(topD.me.n)}</p>}
              {me?.hist?.length > 0 && <div className="fdr-hist">{me.hist.map((h) => <span key={h.k} className={h.n ? 'w' : ''}><img src={A + h.p + '.webp'} alt="" />→<img src={A + h.r + '.webp'} alt="" />{h.n ? '+' + fmt(h.n) : '0'}</span>)}</div>}
            </>}
            {modal === 'sound' && <>
              <b>{t.sound}</b>
              <label className="fdr-chk"><input type="checkbox" checked={prefs.mute} onChange={(e) => setPrefs((x) => ({ ...x, mute: e.target.checked }))} /> {t.mute}</label>
              <label>{t.vol}<input type="range" min="0" max="1" step="0.05" value={prefs.vol} onChange={(e) => setPrefs((x) => ({ ...x, vol: Number(e.target.value) }))} /></label>
              <label className="fdr-chk"><input type="checkbox" checked={prefs.low} onChange={(e) => setPrefs((x) => ({ ...x, low: e.target.checked }))} /> {t.low}</label>
            </>}
            <button type="button" className="fdr-btn" onClick={() => setModal('')}>{t.close}</button>
          </div>
        </div>
      )}
    </div>
  )
}
