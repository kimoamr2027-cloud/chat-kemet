// 🍉 فروت 77 — عجلة فواكه ترفيهية بكوينز مجانية معزولة في اللعبة دي بس (مالهاش علاقة بمحفظة الشات). كل الحسبة والوقت والنتيجة على السيرفر (/api/kemet/f77/*)
// العميل بيعرض بس: الوقت من ساعة السيرفر، والعجلة بتلف لحد القطاع اللي السيرفر بعته بعد القفل بالظبط. كل طلب كتابة ليه مفتاح فريد
// فلو النت قطع واتبعت تاني السيرفر مابيخصمش مرتين. الأصوات متولّدة (Web Audio)
import { useCallback, useEffect, useRef, useState } from 'react'
import { pb } from '../../../pb/client.js'
import './fruit77.css'

const A = `${import.meta.env.BASE_URL}games/fruit-77/`
const NAMES = { plum: 'برقوق', melon: 'بطيخ', seven: '77' }
const COL = { plum: '#2a1f4a', melon: '#14514a', seven: '#8f4f22' }
const fmt = (n) => Number(n || 0).toLocaleString('en-US')
const short = (n) => (n >= 1000 ? fmt(n / 1000) + 'K' : String(n))
const pct = (p) => (Math.round(p * 1000) / 10) + '%'
const SKEY = 'kemet-f77-prefs'
const loadPrefs = () => { try { const v = JSON.parse(localStorage.getItem(SKEY) || '{}'); return { mute: !!v.mute, reduce: v.reduce != null ? !!v.reduce : matchMedia('(prefers-reduced-motion: reduce)').matches } } catch (_) { return { mute: false, reduce: false } } }
const newKey = () => (globalThis.crypto?.randomUUID?.().replace(/-/g, '') || (Date.now().toString(36) + Math.random().toString(36).slice(2, 14))).slice(0, 32)
const errMsg = (e) => e?.response?.message || e?.message || 'حصلت مشكلة، جرب تاني'
const sumOf = (o) => Object.values(o || {}).reduce((a, b) => a + (b | 0), 0)

function useSfx(mute) {
  const ref = useRef(null)
  useEffect(() => () => { try { ref.current?.close() } catch (_) { /* */ } }, [])
  return useCallback((k) => {
    if (mute) return
    try {
      if (!ref.current) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ref.current = new AC() }
      const ac = ref.current
      if (ac.state === 'suspended') ac.resume().catch(() => {})
      const tone = (f, d, type = 'sine', vol = 0.07, at = 0) => {
        const o = ac.createOscillator(), g = ac.createGain(), t0 = ac.currentTime + at
        o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d)
        o.connect(g).connect(ac.destination); o.start(t0); o.stop(t0 + d)
      }
      if (k === 'chip') tone(700, 0.07, 'triangle')
      else if (k === 'spin') { for (let i = 0; i < 14; i++) tone(500 + i * 10, 0.04, 'square', 0.02, i * 0.22) }
      else if (k === 'win') { tone(523, 0.15); tone(784, 0.3, 'sine', 0.07, 0.14) }
      else if (k === 'lose') tone(200, 0.22, 'sawtooth', 0.035)
    } catch (_) { /* */ }
  }, [mute])
}

export default function Fruit77({ ctx }) {
  const { reportError, active = true } = ctx || {}
  const [s, setS] = useState(null)
  const [err, setErr] = useState('')
  const [chip, setChip] = useState(100)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState('')
  const [modal, setModal] = useState('')
  const [hist, setHist] = useState(null)
  const [prefs, setPrefs] = useState(loadPrefs)
  const [angle, setAngle] = useState(0)
  const [, setTick] = useState(0)
  const off = useRef(0), played = useRef(null), spun = useRef(null), angleRef = useRef(0)
  const sfx = useSfx(prefs.mute)
  useEffect(() => { try { localStorage.setItem(SKEY, JSON.stringify(prefs)) } catch (_) { /* */ } }, [prefs])
  const say = (m) => { setToast(m); clearTimeout(say.t); say.t = setTimeout(() => setToast(''), 1800) }

  const load = useCallback(() => pb.send('/api/kemet/f77/state', { requestKey: null }).then((r) => {
    off.current = r.now - Date.now()
    setS(r); setErr('')
  }).catch((e) => { setErr(e?.status === 0 ? 'النت فاصل، بنحاول نوصل تاني…' : errMsg(e)); if (e?.status && e.status !== 400) reportError?.(e) }), [reportError])
  useEffect(() => { load(); const iv = setInterval(() => { if (active !== false && !document.hidden) load() }, 1000); return () => clearInterval(iv) }, [load, active])
  useEffect(() => { const iv = setInterval(() => setTick((x) => x + 1), 250); return () => clearInterval(iv) }, [])

  const now = Date.now() + off.current
  const r = s?.round
  const phase = !r ? 'paused' : r.status === 'VOID' ? 'void' : now < r.locks_at ? 'open' : now < r.reveal_at ? 'locked' : 'result'
  const left = !r ? 0 : Math.max(0, Math.ceil(((phase === 'open' ? r.locks_at : phase === 'locked' ? r.reveal_at : r.ends_at) - now) / 1000))
  const alloc = s?.alloc || {}, staked = sumOf(alloc), prev = s?.prev || {}, prevSum = sumOf(prev)
  const cfg = s?.cfg
  const n = cfg?.sectors.length || 9, deg = 360 / n

  // أول ما السيرفر يبعت القطاع (بعد القفل): العجلة تلف لحد القطاع ده بالظبط تحت المؤشر الثابت
  useEffect(() => {
    if (!r || r.sector == null || spun.current === r.round_id) return
    spun.current = r.round_id
    const target = (360 - r.sector * deg) % 360
    const late = phase === 'result'
    const base = Math.ceil(angleRef.current / 360) + (prefs.reduce || late ? 1 : 6)
    const a = base * 360 + target
    angleRef.current = a; setAngle(a)
    if (!late && !prefs.reduce) sfx('spin')
  }, [r?.round_id, r?.sector]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (r && r.result && s.mine && played.current !== r.round_id) { played.current = r.round_id; if (s.mine.staked) sfx(s.mine.won ? 'win' : 'lose') }
  }, [r?.round_id, r?.result]) // eslint-disable-line react-hooks/exhaustive-deps

  async function write(path, body) {
    const key = newKey()
    const go = () => pb.send(path, { method: 'POST', body: { ...body, key }, requestKey: null })
    try { return await go() } catch (e) { if (e?.status === 0) return go(); throw e }
  }
  const act = async (fn) => { if (busy) return; setBusy(true); try { await fn() } catch (e) { say(errMsg(e)) } finally { setBusy(false) } }
  const place = (sym) => phase === 'open' && act(async () => { const x = await write('/api/kemet/f77/submit', { k: r.round_id, symbol: sym, chip }); sfx('chip'); setS((p) => ({ ...p, alloc: x.alloc, wallet: { ...p.wallet, balance: x.balance, canRefill: false } })) })
  const repeat = () => act(async () => { const x = await write('/api/kemet/f77/repeat', { k: r.round_id }); sfx('chip'); setS((p) => ({ ...p, alloc: x.alloc, wallet: { ...p.wallet, balance: x.balance, canRefill: false } })) })
  const cancel = () => act(async () => { const x = await write('/api/kemet/f77/cancel', { k: r.round_id }); say('رجعلك ' + fmt(x.back)); setS((p) => ({ ...p, alloc: {}, wallet: { ...p.wallet, balance: x.balance } })); load() })
  const refill = () => act(async () => { const x = await write('/api/kemet/f77/refill', {}); say('🌱 رصيدك اتجدد'); setS((p) => ({ ...p, wallet: { ...p.wallet, balance: x.balance, canRefill: false } })) })
  const openHist = () => { setModal('hist'); setHist(null); pb.send('/api/kemet/f77/history', { requestKey: null }).then(setHist).catch((e) => { setHist([]); say(errMsg(e)) }) }

  if (!s) return <div className="f7z-root"><p className="f7z-wait">{err || 'بنحمّل…'}</p></div>
  const bal = s.wallet.balance
  const win = phase === 'result' ? r.result : null
  const grad = cfg.sectors.map((x, i) => `${COL[x]} ${i * deg}deg ${(i + 1) * deg}deg`).join(', ')
  return (
    <div className={`f7z-root${prefs.reduce ? ' reduce' : ''}`} dir="rtl">
      <header className="f7z-top">
        <img className="f7z-logo" src={A + 'game_icon.webp'} alt="" />
        <div className="f7z-title"><b>فروت 77</b><small>كوينز ترفيه مجانية للعبة دي بس</small></div>
        <div className="f7z-tools">
          <button type="button" onClick={() => setModal('rules')} aria-label="القواعد">📜</button>
          <button type="button" onClick={openHist} aria-label="سجل الجولات">🧾</button>
          <button type="button" className={prefs.mute ? 'off' : ''} onClick={() => setPrefs((p) => ({ ...p, mute: !p.mute }))} aria-label="الصوت">{prefs.mute ? '🔇' : '🔊'}</button>
          <button type="button" className={prefs.reduce ? '' : 'off'} onClick={() => setPrefs((p) => ({ ...p, reduce: !p.reduce }))} aria-label="تقليل الحركة">🌀</button>
        </div>
      </header>
      {err && <p className="f7z-err">{err}</p>}
      <section className="f7z-bar">
        <div><small>رصيدك</small><b>{fmt(bal)}</b></div>
        <div className="f7z-phase"><span>{phase === 'open' ? 'اختار رمزك' : phase === 'locked' ? 'العجلة بتلف…' : phase === 'result' ? 'النتيجة' : phase === 'void' ? 'الجولة اتلغت' : 'الجولات واقفة'}</span><b>{left}</b></div>
        <div className="f7z-rnd"><small>جولة</small><b>#{r ? String(r.round_id).slice(-5) : '—'}</b></div>
      </section>
      <section className="f7z-wheelbox">
        <div className="f7z-pointer" aria-hidden="true" />
        <div className="f7z-wheel" style={{ background: `conic-gradient(from ${-deg / 2}deg, ${grad})`, transform: `rotate(${angle}deg)`, transitionDuration: prefs.reduce ? '0s' : (cfg.spin - 0.4) + 's' }}>
          {cfg.sectors.map((x, i) => (
            <div key={i} className={`f7z-sec${phase === 'result' && r.sector === i ? ' win' : ''}`} style={{ transform: `rotate(${i * deg}deg) translateY(-138%)` }}>
              <img src={A + x + '.webp'} alt={NAMES[x]} />
            </div>
          ))}
        </div>
        <div className="f7z-hub">{phase === 'result' && r.result ? <img src={A + r.result + '.webp'} alt="" /> : <b>{left}</b>}</div>
      </section>
      <p className="f7z-msg">
        {phase === 'result' && r.result && <>النتيجة: {NAMES[r.result]} — {!s.mine?.staked ? <small>ماشاركتش في الجولة دي</small> : s.mine.won ? <span className="w">🎉 كسبت {fmt(s.mine.won)}</span> : <span className="l">المرة الجاية</span>}</>}
        {phase === 'open' && <small>{staked > 0 ? `اخترت بـ ${fmt(staked)}` : 'اختار قيمة واضغط على رمز'}</small>}
        {phase === 'void' && <>الجولة اتلغت ({r.note || 'إيقاف'}) والقيم رجعت لأصحابها</>}
        {phase === 'paused' && <>الجولات واقفة دلوقتي، ارجع كمان شوية</>}
      </p>
      {phase === 'result' && r.top?.length > 0 && <div className="f7z-top3">{r.top.map((x, i) => <span key={x.u}><i>{['🥇', '🥈', '🥉'][i]}</i>{x.name || 'عضو'}<b>{short(x.n)}</b></span>)}</div>}
      <section className="f7z-hist">{s.last.map((x, i) => <img key={x.k} className={i === 0 ? 'new' : ''} src={A + x.r + '.webp'} alt={NAMES[x.r]} />)}</section>
      <section className="f7z-picks">
        {cfg.symbols.map((x) => (
          <button key={x} type="button" className={`f7z-pick${win === x ? ' win' : ''}${win && win !== x ? ' dim' : ''}`} disabled={phase !== 'open' || busy} onClick={() => place(x)} aria-label={NAMES[x] + ' ×' + cfg.mult[x]}>
            {alloc[x] > 0 && <i className="f7z-mine">{short(alloc[x])}</i>}
            <img src={A + x + '.webp'} alt="" />
            <b>{NAMES[x]}</b><span className="f7z-x">×{cfg.mult[x]}</span>
          </button>
        ))}
      </section>
      <section className="f7z-chips">
        {cfg.chips.map((c) => <button key={c} type="button" className={`f7z-chip${chip === c ? ' on' : ''}`} disabled={phase !== 'open' || bal < c} onClick={() => { setChip(c); sfx('chip') }}>{short(c)}</button>)}
      </section>
      <section className="f7z-actions">
        <button type="button" className="f7z-btn" disabled={phase !== 'open' || staked > 0 || !prevSum || bal < prevSum || busy} onClick={repeat}>🔁 كرر</button>
        <button type="button" className="f7z-btn" disabled={phase !== 'open' || !staked || busy} onClick={cancel}>↩️ إلغاء</button>
        <button type="button" className="f7z-btn" disabled={!s.wallet.canRefill || busy} onClick={refill}>🌱 تجديد</button>
      </section>
      {cfg.next && <p className="f7z-note">📢 في إعدادات جديدة (نسخة {cfg.next.v}) هتبدأ من الجولة #{String(cfg.next.k).slice(-5)}</p>}
      <p className="f7z-note">كوينز ترفيه مجانية محصورة في اللعبة دي: مابتتشحنش ولا بتتباع ولا بتتحول ولا بتتسحب ولا بتتبدل بأي حاجة، ومالهاش علاقة بكوينز الشات أو الهدايا.</p>
      {toast && <div className="f7z-toast">{toast}</div>}
      {modal && (
        <div className="f7z-modal" onClick={() => setModal('')}>
          <div onClick={(e) => e.stopPropagation()}>
            {modal === 'rules' ? <>
              <h3>📜 قواعد فروت 77</h3>
              <ul>
                <li>كل جولة: {cfg.sel} ثانية اختيار ← {cfg.spin} ثواني دوران ← {cfg.show} ثواني النتيجة. الوقت من السيرفر.</li>
                <li>العجلة فيها {n} قطاعات: ٤ برقوق و٤ بطيخ وقطاع 77 واحد.</li>
                <li>اختار قيمة ({cfg.chips.map(fmt).join(' / ')}) واضغط على رمز أو أكتر، والضغط تاني بيزود القيمة.</li>
                <li>لو المؤشر وقف على رمزك: بتاخد القيمة × المضاعف (شاملة القيمة الأصلية). غير كده القيمة بتروح. لو ماشاركتش رصيدك مابيتغيرش.</li>
                <li>«إلغاء» بيرجع كل قيم الجولة قبل القفل. «كرر» بيعيد اختيارات آخر جولة شاركت فيها لو الجولة دي فاضية ورصيدك يكفي.</li>
                <li>لو رصيدك قل عن {fmt(s.wallet.refillBelow)} تقدر تجدده مجاناً لـ {fmt(s.wallet.start)} في جولة مفتوحة من غير اختيار ({cfg.refillDay} مرة في اليوم).</li>
                <li>النتيجة بتتسحب على السيرفر بعشوائية آمنة قبل أي اختيار، وبيتنشر «ختم» ليها من أول الجولة علشان تتأكد إنها ماتغيرتش. مش بتعتمد على رصيدك أو اختياراتك، ومحدش (ولا الإدارة) يقدر يغيرها.</li>
              </ul>
              <table className="f7z-odds">
                <thead><tr><th>الرمز</th><th>القطاعات</th><th>المضاعف</th><th>الاحتمال</th></tr></thead>
                <tbody>{cfg.symbols.map((x) => <tr key={x}><td>{NAMES[x]}</td><td>{cfg.sectors.filter((y) => y === x).length}</td><td>×{cfg.mult[x]}</td><td>{pct(cfg.probs[x])}</td></tr>)}</tbody>
              </table>
              <p className="f7z-small">دي الاحتمالات الحقيقية للعبة دي (نسخة الإعدادات {cfg.v})، مش احتمالات أي لعبة تانية، ومفيش أي نظام مكسب أو خسارة مخفي.</p>
              {r?.commit && <p className="f7z-small f7z-commit">ختم الجولة: {r.commit.slice(0, 16)}…{r.salt ? ` · القطاع ${r.sector} · الملح ${r.salt}` : ''}</p>}
            </> : <>
              <h3>🧾 سجل جولاتك</h3>
              {!hist ? <p>بنحمّل…</p> : !hist.length ? <p>لسه مشاركتش في أي جولة</p> : (
                <table className="f7z-odds"><thead><tr><th>الجولة</th><th>النتيجة</th><th>اخترت</th><th>كسبت</th></tr></thead>
                  <tbody>{hist.map((x) => <tr key={x.k}><td>#{String(x.k).slice(-5)}</td><td>{x.status === 'VOID' ? 'اتلغت' : NAMES[x.result] || '…'}</td><td>{fmt(x.staked)}</td><td>{x.refunded ? 'رجعت ' + fmt(x.refunded) : fmt(x.won)}</td></tr>)}</tbody></table>
              )}
            </>}
            <button type="button" className="f7z-btn gold" onClick={() => setModal('')}>تمام</button>
          </div>
        </div>
      )}
    </div>
  )
}
