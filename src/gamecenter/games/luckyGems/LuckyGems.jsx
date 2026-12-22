// 💎 LUCKY GEMS: الواجهة (الرصيد والرهان والنتيجة) حوالين مشهد Phaser
// اللعبة دي بتتحمّل بس لما العضو يفتحها (Phaser كله في ملف لوحده)
import { useEffect, useRef, useState } from 'react'
import { pb } from '../../../pb/client.js'
import { createGems, SYMBOLS } from './scene.js'
import './lucky-gems.css'

const BETS = [10, 50, 100, 200, 500]
const T = {
  ar: { bal: 'رصيدك', lucky: 'كوينز الحظ', bet: 'الرهان', spin: 'لف', win: 'كسبت', lose: 'حظ أوفر المرة الجاية', lines: 'خطوط', loading: 'بنحمّل اللعبة…', err: 'حصلت مشكلة، جرب تاني', note: 'المكسب «كوينز حظ»: بتتصرف في الألعاب والهدايا بس', pay: 'جدول المكاسب', x3: '٣ زي بعض', x4: '٤', x5: '٥', guest: 'سجّل حسابك الأول علشان تلعب' },
  en: { bal: 'Balance', lucky: 'Lucky coins', bet: 'Bet', spin: 'Spin', win: 'You won', lose: 'Better luck next time', lines: 'lines', loading: 'Loading game…', err: 'Something went wrong, try again', note: 'Winnings are lucky coins: usable in games and gifts only', pay: 'Paytable', x3: '3 in a row', x4: '4', x5: '5', guest: 'Sign up first to play' },
}
// نفس جدول السيرفر (lucklib.js) — للعرض بس، الحسبة الحقيقية على السيرفر
const PAY3 = [6, 10, 16, 25, 40, 60, 100, 200], PAY4 = [20, 30, 50, 80, 120, 250, 500, 1000], PAY5 = [50, 80, 120, 200, 400, 800, 2000, 5000]
const fmt = (n) => Number(n || 0).toLocaleString('en-US')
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
  betRef.current = bet

  const loadMe = () => pb.send('/api/kemet/luck/me', { requestKey: null }).then(setMe).catch(() => {})

  async function spin() {
    if (busyRef.current || !h.current) return
    busyRef.current = true; setBusy(true); setMsg(null)
    const before = h.current.grid()
    h.current.startSpin()
    try {
      const res = await pb.send('/api/kemet/luck/play', { method: 'POST', body: { game: 'gems', bet: betRef.current, room }, requestKey: null })
      await h.current.stopAt(res.r.g)
      h.current.showLines(res.r.lines)
      setMe((m) => (m ? { ...m, coins: res.coins, lucky: res.lucky } : m))
      setMsg(res.win > 0 ? { ok: true, text: `${t.win} ${fmt(res.win)} 🍀`, x: res.x } : { ok: false, text: t.lose })
    } catch (e) {
      await h.current.stopAt(before)
      setMsg({ ok: false, err: true, text: errMsg(e, t) })
    } finally {
      busyRef.current = false; setBusy(false)
    }
  }
  const spinRef = useRef(spin)
  spinRef.current = spin

  useEffect(() => {
    loadMe()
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
              <thead><tr><th /><th>{t.x3}</th><th>{t.x4}</th><th>{t.x5}</th></tr></thead>
              <tbody>
                {SYMBOLS.map((s, i) => ({ s, i })).reverse().map(({ s, i }) => (
                  <tr key={s}><td><img src={`${base}games/lucky-gems/symbol_${s}.webp`} alt={s} /></td><td>×{PAY3[i] / 5}</td><td>×{PAY4[i] / 5}</td><td>×{PAY5[i] / 5}</td></tr>
                ))}
              </tbody>
            </table>
            <small>5 {t.lines} · ×{lang === 'en' ? 'bet' : 'الرهان'}</small>
          </div>
        )}
      </div>
      <div className={`lgm-msg ${msg ? (msg.ok ? 'ok' : msg.err ? 'err' : '') : ''}`} aria-live="polite">{msg ? msg.text : '\u00a0'}</div>
      <div className="lgm-bets" role="group" aria-label={t.bet}>
        {BETS.map((b) => (
          <button key={b} type="button" disabled={busy} className={bet === b ? 'on' : ''} onClick={() => setBet(b)}>{fmt(b)}</button>
        ))}
      </div>
      <small className="lgm-note">{t.note}</small>
    </div>
  )
}
