// 💎 LUCKY GEMS: الواجهة (الرصيد والرهان والنتيجة) حوالين مشهد Phaser
// اللعبة دي بتتحمّل بس لما العضو يفتحها (Phaser كله في ملف لوحده)
import { useEffect, useRef, useState } from 'react'
import { pb } from '../../../pb/client.js'
import { createGems, SYMBOLS } from './scene.js'
import './lucky-gems.css'
import { cv } from '../../../cu.js'

const BETS = [10, 50, 100, 200, 500]
const T = {
  ar: { bal: 'رصيدك', lucky: 'كوينز الحظ', bet: 'الرهان', spin: 'لف', win: 'كسبت', lose: 'حظ أوفر المرة الجاية', lines: 'خطوط', loading: 'بنحمّل اللعبة…', err: 'حصلت مشكلة، جرب تاني', note: 'الرهان من الكوينز العادية، والمكسب «كوينز حظ» بتتصرف في الهدايا بس', pay: 'جدول المكاسب', x3: '٣ زي بعض', x4: '٤', x5: '٥', guest: 'سجّل حسابك الأول علشان تلعب', odds: 'الاحتمال', rtp: 'بيرجع للاعب', left: 'لفات النهارده', fun: 'اللعبة للترفيه بس، والمكسب كوينز حظ مالهاش قيمة فلوس', freeTitle: 'مكافآت مجانية', freeSpin: 'لفة مجانية', daily: 'هدية اليوم', task: 'العب {n} لفات', got: 'استلمت' },
  en: { bal: 'Balance', lucky: 'Lucky coins', bet: 'Bet', spin: 'Spin', win: 'You won', lose: 'Better luck next time', lines: 'lines', loading: 'Loading game…', err: 'Something went wrong, try again', note: 'Bets use regular coins; winnings are lucky coins, usable on gifts only', pay: 'Paytable', x3: '3 in a row', x4: '4', x5: '5', guest: 'Sign up first to play', odds: 'Odds', rtp: 'Return to player', left: 'Spins today', fun: 'For fun only — winnings are lucky coins with no cash value', freeTitle: 'Free rewards', freeSpin: 'Free spin', daily: 'Daily gift', task: 'Play {n} spins', got: 'You got' },
}
// الجدول الأصلي (لحد ما إعدادات اللوحة توصل) — للعرض بس، الحسبة الحقيقية على السيرفر
const DEF_INFO = { chips: BETS, pay3: [6, 10, 16, 25, 40, 60, 100, 200], pay4: [20, 30, 50, 80, 120, 250, 500, 1000], pay5: [50, 80, 120, 200, 400, 800, 2000, 5000], lines: 5 }
const nonceOf = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 12))
const fmt = (n) => cv(n).toLocaleString('en-US') // كوينز بوحدة العرض (cu.js)
const errMsg = (e, t) => e?.response?.message || t.err

export default function LuckyGems({ ctx }) {
  const { room = '', lang = 'ar', active = true, reportError, base = import.meta.env.BASE_URL } = ctx || {}
  const t = T[lang] || T.ar
  const box = useRef(null)
  const h = useRef(null)
  const busyRef = useRef(false)
  const betRef = useRef(BETS[0])
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [bet, setBet] = useState(BETS[0])
  const [me, setMe] = useState(null)
  const [msg, setMsg] = useState(null)
  const [pay, setPay] = useState(false)
  // 💎 الإعدادات من لوحة الإدارة: فئات الرهان والمضاعفات (والاحتمالات لو الإدارة عارضاها)
  const [info, setInfo] = useState(DEF_INFO)
  betRef.current = bet

  const loadMe = () => pb.send('/api/kemet/luck/me', { requestKey: null }).then(setMe).catch(() => {})
  const loadInfo = () => pb.send('/api/kemet/gems/info', { requestKey: null }).then((r) => {
    if (!r?.chips?.length) return
    setInfo(r)
    setBet((b) => (r.chips.includes(b) ? b : r.chips[0]))
  }).catch(() => {})

  async function spin(free = false) {
    if (busyRef.current || !h.current) return
    busyRef.current = true; setBusy(true); setMsg(null)
    const before = h.current.grid()
    h.current.startSpin()
    try {
      // رقم مميز للفة: لو النت قطع وحاولنا تاني، السيرفر مايخصمش مرتين
      const body = { game: 'gems', bet: betRef.current, room, nonce: nonceOf(), ...(free === true ? { free: true } : {}) }
      let res
      try { res = await pb.send('/api/kemet/luck/play', { method: 'POST', body, requestKey: null }) } catch (e) {
        if (e?.status) throw e
        res = await pb.send('/api/kemet/luck/play', { method: 'POST', body, requestKey: null })
      }
      await h.current.stopAt(res.r.g)
      h.current.showLines(res.r.lines)
      setMe((m) => (m ? { ...m, coins: res.coins, lucky: res.lucky } : m))
      loadInfo()
      setMsg(res.win > 0 ? { ok: true, text: `${t.win} ${fmt(res.win)} 🍀`, x: res.x } : { ok: false, text: t.lose })
    } catch (e) {
      await h.current.stopAt(before)
      setMsg({ ok: false, err: true, text: errMsg(e, t) })
    } finally {
      busyRef.current = false; setBusy(false)
    }
  }
  async function claim(kind) {
    try {
      const r = await pb.send('/api/kemet/gems/claim', { method: 'POST', body: { kind }, requestKey: null })
      setMe((m) => (m ? { ...m, coins: r.coins, lucky: r.lucky } : m))
      setMsg({ ok: true, text: `${t.got} ${fmt(r.amount)} 🍀` })
    } catch (e) { setMsg({ ok: false, err: true, text: errMsg(e, t) }) }
    loadInfo()
  }
  const spinRef = useRef(spin)
  spinRef.current = spin

  useEffect(() => {
    loadMe()
    loadInfo()
    let handle
    try {
      handle = createGems(box.current, {
        base,
        onPlay: () => spinRef.current(),
        onReady: () => setReady(true),
        onError: (e) => reportError?.(e),
      })
      h.current = handle
    } catch (e) { reportError?.(e) }
    return () => { handle?.destroy(); h.current = null }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // لما النافذة تتصغّر: نوقف الرسم علشان البطارية والصوت
  useEffect(() => { if (active) h.current?.resume(); else h.current?.pause() }, [active])

  return (
    <div className="lgm" dir={lang === 'en' ? 'ltr' : 'rtl'}>
      <div className="lgm-top">
        <span className="lgm-bal">🪙 {me ? fmt(me.coins) : '…'}</span>
        <span className="lgm-bal lgm-lucky">🍀 {me ? fmt(me.lucky) : '…'}</span>
        <button type="button" className="lgm-pay-btn" onClick={() => setPay((v) => !v)}>{t.pay}</button>
      </div>
      <div className="lgm-stage" style={{ backgroundImage: `url(${base}games/lucky-gems/background.webp)` }}>
        {/* اللعبة نفسها: زرار اللف جوه المشهد، ومن الكيبورد بـ Enter أو Space */}
        <div ref={box} className="lgm-canvas" dir="ltr" role="button" tabIndex={0} aria-label={`${t.spin} · ${fmt(bet)}`}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); spin() } }} />
        {!ready && <div className="lgm-loading">{t.loading}</div>}
        {pay && (
          <div className="lgm-paytable" onClick={() => setPay(false)}>
            <table>
              <thead><tr><th /><th>{t.x3}</th><th>{t.x4}</th><th>{t.x5}</th>{info.weights && <th>{t.odds}</th>}</tr></thead>
              <tbody>
                {SYMBOLS.map((s, i) => ({ s, i })).reverse().map(({ s, i }) => (
                  <tr key={s}><td><img src={`${base}games/lucky-gems/symbol_${s}.webp`} alt={s} /></td><td>×{info.pay3[i] / info.lines}</td><td>×{info.pay4[i] / info.lines}</td><td>×{info.pay5[i] / info.lines}</td>{info.weights && <td>{info.weights[i]}%</td>}</tr>
                ))}
              </tbody>
            </table>
            <small>{info.lines} {t.lines} · ×{lang === 'en' ? 'bet' : 'الرهان'}{info.rtp ? ` · ${t.rtp} ${info.rtp}%` : ''}{info.dayPlays ? ` · ${t.left} ${info.left}/${info.dayPlays}` : ''}</small>
            <small>{t.fun}</small>
          </div>
        )}
      </div>
      <div className={`lgm-msg ${msg ? (msg.ok ? 'ok' : msg.err ? 'err' : '') : ''}`} aria-live="polite">{msg ? msg.text : '\u00a0'}</div>
      <div className="lgm-bets" role="group" aria-label={t.bet}>
        {info.chips.map((b) => (
          <button key={b} type="button" disabled={busy} className={bet === b ? 'on' : ''} onClick={() => setBet(b)}>{fmt(b)}</button>
        ))}
      </div>
      {info.free?.on && (
        <div className="lgm-free" role="group" aria-label={t.freeTitle}>
          {info.free.spinsLeft > 0 && <button type="button" disabled={busy} onClick={() => spin(true)}>🎁 {t.freeSpin} ({info.free.spinsLeft}) · {fmt(info.free.freeBet)}</button>}
          {info.free.daily > 0 && <button type="button" disabled={info.free.dailyDone} onClick={() => claim('daily')}>{info.free.dailyDone ? '✓ ' : '🍀 '}{t.daily} +{fmt(info.free.daily)}</button>}
          {info.free.taskReward > 0 && (
            <button type="button" disabled={info.free.taskDone || info.free.taskNow < info.free.taskPlays} onClick={() => claim('task')}>
              {info.free.taskDone ? '✓ ' : '🎯 '}{t.task.replace('{n}', info.free.taskPlays)} {info.free.taskNow}/{info.free.taskPlays} · +{fmt(info.free.taskReward)}
            </button>
          )}
        </div>
      )}
      <small className="lgm-note">{t.note}</small>
    </div>
  )
}
