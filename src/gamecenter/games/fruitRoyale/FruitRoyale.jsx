// 🍇 فروت رويال (GAME 006) — جولة مشتركة كل ٣٠ ثانية: ٢٠ ثانية رهان على الفواكه ← العجلة بتلف ← النتيجة
// النتيجة بتتحدد على السيرفر لحظة ما الرهان يقفل. الرهان بالكوينز العادية، والمكسب «كوينز حظ»
// الأصوات متولّدة بالـ Web Audio ومش متوصلة بالمايك (مابتروحش للروم)
import { useCallback, useEffect, useRef, useState } from 'react'
import { pb } from '../../../pb/client.js'
import './fruit-royale.css'
import { cv, fmtCs } from '../../../cu.js'

const T = {
  ar: {
    title: 'فروت رويال', bal: 'رصيدك', lucky: 'كوينز الحظ', bet: 'راهن على فاكهة', closed: 'الرهان قفل', spin: 'العجلة بتلف…', next: 'الجولة الجاية بعد',
    left: 'فاضل', mine: 'رهانك', total: 'على الفاكهة', players: 'لاعب', last: 'آخر النتايج', win: 'كسبت', lose: 'حظ أوفر المرة الجاية', noBet: 'ماراهنتش الجولة دي',
    winners: 'الفايزين في الجولة', none: 'محدش كسب الجولة دي', how: 'إزاي بتلعب', close: 'تمام', sound: 'الصوت', mute: 'كتم', vol: 'مستوى الصوت', guest: 'سجّل حسابك الأول علشان تلعب',
    err: 'حصلت مشكلة، جرب تاني', max: (n) => `أقصى رهان في الجولة ${n}`, repeat: 'كرر رهاني', back: 'رجوع لمركز الألعاب',
    note: 'الرهان من الكوينز العادية، والمكسب «كوينز حظ» بتتصرف في الهدايا بس. أقصى رهان ١٥٬٠٠٠ في الجولة، وأقصى خسارة في اليوم ٣ مليون',
    howText: ['كل جولة ٣٠ ثانية، وكل اللي في التطبيق بيلعبوا نفس الجولة.', 'أول ٢٠ ثانية: اختار قيمة الفيشة (٣٠٠ أو ١٬٥٠٠ أو ٣٬٠٠٠) ودوس على الفاكهة اللي متوقع العجلة تقف عليها. تقدر تراهن على أكتر من فاكهة.', 'لما الرهان يقفل، السيرفر بيختار النتيجة والعجلة بتلف.', 'لو العجلة وقفت على فاكهة راهنت عليها، بتكسب رهانك عليها × المضاعف المكتوب عليها.', 'الفواكه اللي مضاعفها أكبر فرصتها أقل.'],
  },
  en: {
    title: 'Fruit Royale', bal: 'Balance', lucky: 'Lucky coins', bet: 'Bet on a fruit', closed: 'Betting closed', spin: 'Spinning…', next: 'Next round in',
    left: 'Left', mine: 'Your bet', total: 'On fruit', players: 'players', last: 'Last results', win: 'You won', lose: 'Better luck next time', noBet: 'No bet this round',
    winners: 'Round winners', none: 'No winners this round', how: 'How to play', close: 'OK', sound: 'Sound', mute: 'Mute', vol: 'Volume', guest: 'Sign up first to play',
    err: 'Something went wrong, try again', max: (n) => `Max ${n} per round`, repeat: 'Repeat my bet', back: 'Back to Game Center',
    note: 'Bets use regular coins; winnings are lucky coins, usable on gifts only. Max 15,000 per round, max daily loss 3M',
    howText: ['Each round is 30 seconds and everyone in the app plays the same round.', 'First 20 seconds: pick a chip (300, 1,500 or 3,000) and tap the fruit you think the wheel will stop on. You can bet on several fruits.', 'When betting closes, the server picks the result and the wheel spins.', 'If it stops on a fruit you bet on, you win that bet × the fruit’s multiplier.', 'Higher multipliers come up less often.'],
  },
}
const NAMES = { ar: { cherries: 'كريز', strawberry: 'فراولة', apple: 'تفاح', grapes: 'عنب', orange: 'برتقان', pineapple: 'أناناس', banana: 'موز', watermelon: 'بطيخ' }, en: { cherries: 'Cherries', strawberry: 'Strawberry', apple: 'Apple', grapes: 'Grapes', orange: 'Orange', pineapple: 'Pineapple', banana: 'Banana', watermelon: 'Watermelon' } }
const fmt = (n) => cv(n).toLocaleString('en-US') // كوينز بوحدة العرض (cu.js)
const cnt = (n) => Number(n || 0).toLocaleString('en-US')
const SKEY = 'kemet-fruit-sound'
const loadSound = () => { try { const v = JSON.parse(localStorage.getItem(SKEY) || '{}'); return { vol: v.vol >= 0 && v.vol <= 1 ? v.vol : 0.5, mute: !!v.mute } } catch (_) { return { vol: 0.5, mute: false } } }

// أصوات بسيطة متولّدة (مفيش ملفات)
function useSfx(snd) {
  const ref = useRef({ ctx: null, g: null })
  useEffect(() => { try { localStorage.setItem(SKEY, JSON.stringify(snd)) } catch (_) { /* */ } if (ref.current.g) ref.current.g.gain.value = snd.vol * 0.5 }, [snd])
  useEffect(() => () => { try { ref.current.ctx?.close() } catch (_) { /* */ } }, [])
  return useCallback((k) => {
    if (snd.mute || snd.vol <= 0) return
    try {
      const r = ref.current
      if (!r.ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; r.ctx = new AC(); r.g = r.ctx.createGain(); r.g.gain.value = snd.vol * 0.5; r.g.connect(r.ctx.destination) }
      if (r.ctx.state === 'suspended') r.ctx.resume().catch(() => {})
      const tone = (type, f, t, d, p) => { const o = r.ctx.createOscillator(), g = r.ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(p, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(r.g); o.start(t); o.stop(t + d + 0.05) }
      const t = r.ctx.currentTime
      if (k === 'chip') { tone('triangle', 900, t, 0.08, 0.15); tone('sine', 1400, t + 0.03, 0.06, 0.08) }
      if (k === 'tick') tone('square', 1300, t, 0.03, 0.05)
      if (k === 'close') { tone('triangle', 600, t, 0.15, 0.12); tone('triangle', 400, t + 0.12, 0.2, 0.12) }
      if (k === 'win') [523, 659, 784, 1047, 1319].forEach((f, i) => tone('triangle', f, t + i * 0.1, 0.3, 0.14))
      if (k === 'lose') [392, 330].forEach((f, i) => tone('sine', f, t + i * 0.18, 0.3, 0.1))
    } catch (_) { /* */ }
  }, [snd])
}

export default function FruitRoyale({ ctx }) {
  const { room = '', lang = 'ar', reportError, base = import.meta.env.BASE_URL } = ctx || {}
  const t = T[lang] || T.ar, N = NAMES[lang] || NAMES.ar
  const img = (k) => base + 'games/fruit-royale/' + k + '.webp'
  const guest = !!pb.authStore.record?.guest
  const [s, setS] = useState(null)
  const [chip, setChip] = useState(10)
  const [msg, setMsg] = useState('')
  const [now, setNow] = useState(Date.now())
  const [rot, setRot] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [result, setResult] = useState(null) // { f, my }
  const [prevBet, setPrevBet] = useState(null)
  const [how, setHow] = useState(false)
  const [snd, setSnd] = useState(loadSound)
  const [sndOpen, setSndOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const off = useRef(0), spunK = useRef(0), lastTick = useRef(0), myBets = useRef({}), pend = useRef(false)
  const play = useSfx(snd)

  const load = useCallback(async (mine) => {
    if (pend.current) return
    pend.current = true
    try {
      const r = await pb.send('/api/kemet/fruit/state' + (mine ? '?mine=' + mine : ''), { requestKey: null })
      off.current = r.now - Date.now()
      setS(r)
      return r
    } catch (e) { setMsg(e?.response?.message || t.err); reportError?.(e) } finally { pend.current = false }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [load])
  useEffect(() => { const iv = setInterval(() => setNow(Date.now()), 200); return () => clearInterval(iv) }, [])
  const sNow = now + off.current
  const cfg = s?.cfg
  const fruits = cfg?.fruits || []
  const phase = !s ? 'bet' : sNow < s.close ? 'bet' : sNow < s.close + cfg.spin ? 'spin' : sNow < s.end ? 'show' : 'next'
  // تحديث كل ٢ ثانية وقت الرهان (مجموع الرهانات)، وطلب عند كل تغيير مرحلة
  useEffect(() => { if (phase === 'bet' && Math.floor(sNow / 2000) !== Math.floor((sNow - 200) / 2000)) load() }, [Math.floor(sNow / 200)]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!s) return
    if (phase === 'next') load()
    if (phase === 'spin' && !s.res) load()
    if (phase === 'bet' && sNow > s.close - 3000 && Math.ceil((s.close - sNow) / 1000) !== lastTick.current) { lastTick.current = Math.ceil((s.close - sNow) / 1000); play('tick') }
  }, [phase, Math.floor(sNow / 500)]) // eslint-disable-line react-hooks/exhaustive-deps
  // أول ما النتيجة توصل: العجلة تلف لحد الفاكهة الكسبانة
  useEffect(() => {
    if (!s?.res || spunK.current === s.k) return
    spunK.current = s.k
    const i = fruits.indexOf(s.res.f)
    const late = sNow - s.close // لو فتحت اللعبة في النص، لفة أقصر
    const target = 360 * (late > cfg.spin ? 0 : 6) - i * 45
    setResult(null)
    if (late > cfg.spin) { setRot((r) => r - (((r % 360) + 360) % 360) + target); showResult(s); return }
    play('close')
    setSpinning(true)
    setRot((r) => r - (((r % 360) + 360) % 360) + 360 * 6 + target)
    const dur = Math.max(1500, cfg.spin - Math.max(0, late) - 300)
    setTimeout(() => { setSpinning(false); showResult(s) }, dur)
  }, [s?.res?.f, s?.k]) // eslint-disable-line react-hooks/exhaustive-deps
  async function showResult(st) {
    const bets = myBets.current[st.k]
    const total = bets ? Object.values(bets).reduce((a, b) => a + b, 0) : 0
    let my = null
    if (total) { const r = await load(st.k); my = r?.my || null; setPrevBet(bets) }
    setResult({ f: st.res.f, my, total })
    if (total) play(my && my.win > 0 ? 'win' : 'lose')
  }
  // الجولة الجديدة: نشيل النتيجة
  useEffect(() => { if (phase === 'bet') setResult(null) }, [s?.k]) // eslint-disable-line react-hooks/exhaustive-deps

  const placeBet = async (f, n = chip) => {
    if (busy || guest || phase !== 'bet') return
    setBusy(true); setMsg('')
    try {
      const r = await pb.send('/api/kemet/fruit/bet', { method: 'POST', body: { f, n, k: s.k, room }, requestKey: null })
      myBets.current[r.k] = r.mine
      setS((x) => ({ ...x, mine: r.mine, coins: r.coins, lucky: r.lucky, pot: { ...x.pot, [f]: (x.pot[f] || 0) + n } }))
      play('chip')
    } catch (e) { setMsg(e?.response?.message || t.err) } finally { setBusy(false) }
  }
  const repeat = async () => {
    if (!prevBet) return
    for (const f of Object.keys(prevBet)) {
      let left = prevBet[f]
      for (const c of [100, 50, 10]) while (left >= c) { await placeBet(f, c); await new Promise((r) => setTimeout(r, 140)); left -= c }
    }
  }
  // وقت اللفة: رهاني يفضل ظاهر، والرصيد مايتغيرش لحد ما العجلة تقف (علشان المكسب مايبانش قبل النتيجة)
  const mine = (s && phase !== 'bet' && !Object.keys(s.mine || {}).length && myBets.current[s.k]) || s?.mine || {}
  const balRef = useRef(null)
  if (s && (phase === 'bet' || result || !balRef.current)) balRef.current = { coins: s.coins, lucky: s.lucky }
  const bal = balRef.current
  const myTotal = Object.values(mine).reduce((a, b) => a + b, 0)
  if (s && myTotal) myBets.current[s.k] = mine
  const secs = s ? Math.max(0, Math.ceil(((phase === 'bet' ? s.close : s.end) - sNow) / 1000)) : 0
  const winF = phase !== 'bet' && result ? result.f : null

  return (
    <div className="fr-root" dir={lang === 'en' ? 'ltr' : 'rtl'} style={{ backgroundImage: `url(${img('background')})` }}>
      <div className="fr-top">
        <span className="fr-bal"><img src={img('coin')} alt="" /> {bal ? fmt(bal.coins) : '…'}</span>
        <span className="fr-bal lk">🍀 {bal ? fmt(bal.lucky) : '…'}</span>
        <span className="fr-sp" />
        <button type="button" className="fr-ib" onClick={() => setHow(true)} aria-label={t.how}>?</button>
        <button type="button" className="fr-ib" onClick={() => setSndOpen(true)} aria-label={t.sound}>{snd.mute ? '🔇' : '🔊'}</button>
      </div>

      <div className={`fr-status fr-ph-${phase}`}>
        {phase === 'bet' ? <><b>{t.bet}</b><i className={secs <= 5 ? 'hot' : ''}>{secs}</i></> : phase === 'spin' ? <b>{t.spin}</b> : <><b>{t.next}</b><i>{secs}</i></>}
      </div>

      <div className="fr-wheel-box">
        <img className="fr-pointer" src={img('wheel_pointer')} alt="" />
        <div className={`fr-wheel ${spinning ? 'fr-spinning' : ''}`} style={{ transform: `rotate(${rot}deg)`, transitionDuration: spinning ? Math.max(1.5, (cfg?.spin || 6000) / 1000 - 0.5) + 's' : '0s' }}>
          <img className="fr-wheel-img" src={img('wheel')} alt="" />
          {fruits.map((f, i) => (
            <div key={f} className={`fr-seg ${winF === f && !spinning ? 'won' : ''}`} style={{ transform: `rotate(${i * 45}deg)` }}>
              <img src={img(f)} alt={N[f]} />
            </div>
          ))}
        </div>
        {s?.players > 0 && phase === 'bet' && <span className="fr-players">👥 {cnt(s.players)} {t.players}</span>}
      </div>

      {result && phase !== 'bet' && !spinning && (
        <div className="fr-result" style={{ backgroundImage: `url(${img('result')})` }}>
          <img className="fr-rfruit" src={img(result.f)} alt="" />
          <div>
            <b>{N[result.f]} ×{cfg.x[result.f]}</b>
            {!result.total ? <small>{t.noBet}</small> : result.my?.win > 0 ? <strong className="w">{t.win} {fmt(result.my.win)} 🍀</strong> : <small>{t.lose}</small>}
          </div>
          {s.winners?.length > 0 && <img className="fr-trophy" src={img('trophy')} alt="" />}
        </div>
      )}

      <div className="fr-board">
        {fruits.map((f) => (
          <button type="button" key={f} className={`fr-cell ${mine[f] ? 'on' : ''} ${winF === f && !spinning ? 'won' : ''}`} disabled={phase !== 'bet' || busy || guest} onClick={() => placeBet(f)}>
            <img src={img(f)} alt="" />
            <em>×{cfg.x[f]}</em>
            <span className="fr-pot">{fmt(s.pot[f] || 0)}</span>
            {mine[f] > 0 && <span className="fr-my"><img src={img('coin')} alt="" />{fmt(mine[f])}</span>}
          </button>
        ))}
      </div>

      <div className="fr-chips">
        {(cfg?.chips || [10, 50, 100]).map((c) => (
          <button type="button" key={c} className={`fr-chip ${chip === c ? 'on' : ''}`} onClick={() => setChip(c)}><img src={img('coin')} alt="" /><b>{fmtCs(c)}</b></button>
        ))}
        {prevBet && phase === 'bet' && !myTotal && <button type="button" className="fr-rep" disabled={busy} onClick={repeat}>↻ {t.repeat}</button>}
      </div>
      <div className="fr-sub">{t.mine}: <b>{fmt(myTotal)}</b> / {fmt(cfg?.max || 500)}{guest && <> · {t.guest}</>}</div>

      {s?.last?.length > 0 && (
        <div className="fr-last"><small>{t.last}</small><div>{s.last.map((r) => <img key={r.k} src={img(r.f)} alt={N[r.f]} title={N[r.f]} />)}</div></div>
      )}
      {phase === 'show' && result && (
        <div className="fr-win">
          <small>{t.winners}</small>
          {s.winners?.length ? <ol>{s.winners.map((w, i) => <li key={w.u}><i>{i + 1}</i><span>{w.name}</span><b>+{fmt(w.n)} 🍀</b></li>)}</ol> : <p>{t.none}</p>}
        </div>
      )}
      <p className="fr-note">{t.note}</p>
      {ctx?.back && <button type="button" className="fr-link" onClick={ctx.back}>{t.back}</button>}

      {msg && <div className="fr-toast" role="alert" onClick={() => setMsg('')}>{msg}</div>}
      {how && (
        <div className="fr-modal" role="dialog" onClick={(e) => { if (e.target === e.currentTarget) setHow(false) }}>
          <div>
            <b>{t.how}</b>
            <ol>{t.howText.map((x, i) => <li key={i}>{x}</li>)}</ol>
            <div className="fr-pay">{fruits.map((f) => <span key={f}><img src={img(f)} alt="" /> ×{cfg.x[f]}</span>)}</div>
            <button type="button" className="fr-btn" onClick={() => setHow(false)}>{t.close}</button>
          </div>
        </div>
      )}
      {sndOpen && (
        <div className="fr-modal" role="dialog" onClick={(e) => { if (e.target === e.currentTarget) setSndOpen(false) }}>
          <div>
            <b>{t.sound}</b>
            <label className="fr-chk"><input type="checkbox" checked={snd.mute} onChange={(e) => setSnd((x) => ({ ...x, mute: e.target.checked }))} /> {t.mute}</label>
            <label>{t.vol}<input type="range" min="0" max="1" step="0.05" value={snd.vol} onChange={(e) => setSnd((x) => ({ ...x, vol: Number(e.target.value) }))} /></label>
            <button type="button" className="fr-btn" onClick={() => { setSndOpen(false); play('chip') }}>{t.close}</button>
          </div>
        </div>
      )}
    </div>
  )
}
