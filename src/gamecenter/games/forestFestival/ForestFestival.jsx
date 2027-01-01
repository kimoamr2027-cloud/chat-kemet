// 🌳 مهرجان الغابة — لعبة توقعات بكوينز الشات (الأرقام بتتعرض ×30 زي باقي الشات). كل الحسبة والوقت والنتيجة على السيرفر (/api/kemet/forest/*)
// العميل بيعرض بس: الوقت المتبقي محسوب من ساعة السيرفر (فرق الساعة بيتظبط مع كل لقطة)، وكل طلب كتابة ليه مفتاح فريد
// فلو النت قطع واتبعت تاني، السيرفر مابيخصمش مرتين. الأصوات متولّدة (Web Audio) ومستقلة عن صوت الغرفة
import { useCallback, useEffect, useRef, useState } from 'react'
import { pb } from '../../../pb/client.js'
import { cv } from '../../../cu.js'
import './forest.css'

const A = `${import.meta.env.BASE_URL}games/forest-festival/`
const UI = `${import.meta.env.BASE_URL}games/_shared/ui/`
const COIN = `${import.meta.env.BASE_URL}coin-sm.webp` // نفس أيقونة كوينز الشات
const CHIP_IMG = ['chip_green', 'chip_blue', 'chip_purple', 'chip_red']
const NAMES = { fox: 'الثعلب', wolf: 'الذئب', tiger: 'النمر', lion: 'الأسد', squirrel: 'السنجاب', deer: 'الأيل', sheep: 'الخروف', rabbit: 'الأرنب', wild: 'البرية', leaf: 'الأعشاب', storm: 'العاصفة' }
const fmt = (n) => Number(n || 0).toLocaleString('en-US')
const short = (n) => (n >= 1000 ? fmt(n / 1000) + 'K' : String(n))
const showC = (n) => fmt(cv(n)) // كوينز بالرقم اللي العضو بيشوفه
const shortC = (n) => short(cv(n))
const pct = (p) => (Math.round(p * 1000) / 10) + '%'
const SKEY = 'kemet-forest-prefs'
const loadPrefs = () => { try { const v = JSON.parse(localStorage.getItem(SKEY) || '{}'); return { mute: !!v.mute, reduce: v.reduce != null ? !!v.reduce : matchMedia('(prefers-reduced-motion: reduce)').matches } } catch (_) { return { mute: false, reduce: false } } }
const newKey = () => (globalThis.crypto?.randomUUID?.().replace(/-/g, '') || (Date.now().toString(36) + Math.random().toString(36).slice(2, 14))).slice(0, 32)
const errMsg = (e) => e?.response?.message || e?.message || 'حصلت مشكلة، جرب تاني'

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
      if (k === 'chip') tone(660, 0.08, 'triangle')
      else if (k === 'tick') tone(440, 0.05, 'square', 0.025)
      else if (k === 'win') { tone(523, 0.15); tone(784, 0.3, 'sine', 0.07, 0.14) }
      else if (k === 'lose') tone(220, 0.22, 'sawtooth', 0.035)
    } catch (_) { /* */ }
  }, [mute])
}

export default function ForestFestival({ ctx }) {
  const { reportError, active = true } = ctx || {}
  const [s, setS] = useState(null)
  const [err, setErr] = useState('')
  const [chipSel, setChip] = useState(null)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState('')
  const [rules, setRules] = useState(false)
  const [prefs, setPrefs] = useState(loadPrefs)
  const [, setTick] = useState(0)
  const off = useRef(0), lastK = useRef(null), played = useRef(null), lit = useRef(0)
  const sfx = useSfx(prefs.mute)
  useEffect(() => { try { localStorage.setItem(SKEY, JSON.stringify(prefs)) } catch (_) { /* */ } }, [prefs])
  // 🔒 اللعبة ثابتة على الشاشة: مفيش تكبير وتصغير بالصوابع (آيفون بيتجاهل user-scalable=no)
  const rootRef = useRef(null)
  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    const stop = (e) => e.preventDefault()
    const pinch = (e) => { if (e.touches && e.touches.length > 1) e.preventDefault() }
    el.addEventListener('gesturestart', stop); el.addEventListener('gesturechange', stop); el.addEventListener('touchmove', pinch, { passive: false })
    return () => { el.removeEventListener('gesturestart', stop); el.removeEventListener('gesturechange', stop); el.removeEventListener('touchmove', pinch) }
  }, [s == null])
  const say = (m) => { setToast(m); clearTimeout(say.t); say.t = setTimeout(() => setToast(''), 1800) }

  const load = useCallback(() => pb.send('/api/kemet/forest/state', { requestKey: null }).then((r) => {
    off.current = r.now - Date.now()
    setS(r); setErr('')
  }).catch((e) => { setErr(e?.status === 0 ? 'النت فاصل، بنحاول نوصل تاني…' : errMsg(e)); if (e?.status && e.status !== 400) reportError?.(e) }), [reportError])
  useEffect(() => { load(); const iv = setInterval(() => { if (active !== false && !document.hidden) load() }, 1200); return () => clearInterval(iv) }, [load, active])
  useEffect(() => { const iv = setInterval(() => { setTick((x) => x + 1); lit.current++ }, 180); return () => clearInterval(iv) }, [])

  const now = Date.now() + off.current
  const r = s?.round
  const phase = !r ? 'paused' : r.status === 'VOID' ? 'void' : now < r.locks_at ? 'open' : now < r.reveal_at ? 'locked' : 'result'
  const left = !r ? 0 : Math.max(0, Math.ceil(((phase === 'open' ? r.locks_at : phase === 'locked' ? r.reveal_at : r.ends_at) - now) / 1000))
  const alloc = s?.alloc || {}
  const staked = Object.values(alloc).reduce((a, b) => a + b, 0)
  const cfg = s?.cfg
  const chip = cfg && cfg.chips.includes(chipSel) ? chipSel : cfg?.chips[0]
  const wins = r?.result ? (cfg.groups[r.result] || (r.result === 'storm' ? [] : [r.result])) : []
  const storm = phase === 'result' && r?.result === 'storm'

  // صوت التكتكة وقت الكشف، وصوت النتيجة مرة واحدة لكل جولة
  useEffect(() => { if (phase === 'locked' && !prefs.reduce) sfx('tick') }, [Math.floor(lit.current / 1), phase]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (r && r.result && s.mine && played.current !== r.round_id) { played.current = r.round_id; if (s.mine.staked) sfx(s.mine.won ? 'win' : 'lose') }
    if (r && lastK.current !== r.round_id) lastK.current = r.round_id
  }, [r?.round_id, r?.result]) // eslint-disable-line react-hooks/exhaustive-deps

  // طلب كتابة بمفتاح فريد، ولو النت قطع بنعيد نفس الطلب بنفس المفتاح مرة واحدة
  async function write(path, body) {
    const key = newKey()
    const go = () => pb.send(path, { method: 'POST', body: { ...body, key }, requestKey: null })
    try { return await go() } catch (e) { if (e?.status === 0) return go(); throw e }
  }
  async function place(a) {
    if (phase !== 'open' || busy) return
    setBusy(true)
    try { const x = await write('/api/kemet/forest/predict', { k: r.round_id, animal: a, chip }); sfx('chip'); setS((p) => ({ ...p, alloc: x.alloc, wallet: { ...p.wallet, balance: x.balance } })) } catch (e) { say(errMsg(e)) } finally { setBusy(false) }
  }
  async function cancel() {
    if (busy) return
    setBusy(true)
    try { const x = await write('/api/kemet/forest/cancel', { k: r.round_id }); say('رجعلك ' + showC(x.back)); setS((p) => ({ ...p, alloc: {}, wallet: { ...p.wallet, balance: x.balance } })); load() } catch (e) { say(errMsg(e)) } finally { setBusy(false) }
  }

  if (!s) return <div className="ffz-root"><p className="ffz-wait">{err || 'بنحمّل…'}</p></div>
  const bal = s.wallet.balance
  const RING = [0, 1, 2, 3, 7, 6, 5, 4] // لفة حوالين المسرح
  // 🌙 قبل الكشف: الغابة بتضلم (وضع ليلي) والنور بيلف على الحيوانات واحد واحد
  const litIdx = phase === 'locked' ? RING[Math.floor(lit.current / (prefs.reduce ? 3 : 1)) % 8] : -1
  return (
    <div ref={rootRef} className={`ffz-root${prefs.reduce ? ' reduce' : ''}${phase === 'locked' ? ' night' : ''}${storm ? ' storm' : ''}`} dir="rtl" style={{ '--ffbg': `url(${A}bg.webp)` }}>
      <header className="ffz-top">
        <span className="ffz-rnd">No.{r ? String(r.round_id).slice(-4) : '—'}</span>
        <div className="ffz-tools">
          <button type="button" className={prefs.mute ? 'off' : ''} onClick={() => setPrefs((p) => ({ ...p, mute: !p.mute }))} aria-label="الصوت">{prefs.mute ? '🔇' : '🔊'}</button>
          <button type="button" className={prefs.reduce ? '' : 'off'} onClick={() => setPrefs((p) => ({ ...p, reduce: !p.reduce }))} aria-label="تقليل الحركة">🌀</button>
        </div>
      </header>
      <h1 className="ffz-title"><span className="g">مهرجان</span> <span className="y">الغابة</span></h1>
      {err && <p className="ffz-err">{err}</p>}
      <div className="ffz-ticker">
        {phase === 'result' && r.top?.length > 0 ? <>🏆 {r.top[0].name || 'عضو'} كسب <b>{shortC(r.top[0].n)}</b></> : phase === 'open' ? <>{staked > 0 ? <>راهنت بـ <b>{showC(staked)}</b></> : 'اختار قيمة واضغط على حيوان'}</> : phase === 'locked' ? 'الكشف…' : phase === 'void' ? 'الجولة اتلغت والقيم رجعت' : phase === 'paused' ? 'الجولات واقفة دلوقتي' : ''}
      </div>
      <div className="ffz-stagebox">
      <section className={`ffz-stage ph-${phase}`} dir="ltr">
        {(() => {
          const order = cfg.animals.slice()
          const isGrp = phase === 'result' && cfg.groups[r?.result]
          // أماكن الحيوانات حوالين الترابيزة (نسب من المسرح): البرية فوق، والأعشاب تحت
          const POS = [[13, 26], [36, 12], [64, 12], [87, 26], [13, 70], [36, 85], [64, 85], [87, 70]]
          const list = cfg.groups.wild.concat(cfg.groups.leaf)
          return <>
            {list.map((a, n) => {
              const i = order.indexOf(a)
              return (
                <button key={a} type="button" disabled={phase !== 'open' || busy} onClick={() => place(a)} aria-label={NAMES[a] + ' ×' + cfg.mult[a]} style={{ left: POS[n][0] + '%', top: POS[n][1] + '%' }}
                  className={`ffz-ani${i === litIdx ? ' lit' : ''}${phase === 'result' && wins.includes(a) ? ' win' : ''}${phase === 'result' && !wins.includes(a) ? ' dim' : ''}${alloc[a] > 0 ? ' mine' : ''}`}>
                  {alloc[a] > 0 && <i className="ffz-mine">{shortC(alloc[a])}</i>}
                  <img src={A + a + '.webp'} alt="" />
                  <span className={`ffz-x${cfg.mult[a] >= 25 ? ' big' : ''}`}>×{cfg.mult[a]}</span>
                </button>
              )
            })}
            <span className={`ffz-sign l${isGrp && r.result === 'wild' ? ' win' : ''}`} title="البرية">🐾<small>البرية</small></span>
            <span className={`ffz-sign r${isGrp && r.result === 'leaf' ? ' win' : ''}`} title="الأعشاب">🌿<small>الأعشاب</small></span>
            <div className="ffz-stump" dir="rtl">
              {(phase === 'open' || phase === 'locked') && <><b className="ffz-count">{left}</b><small>{phase === 'open' ? 'في رهان' : 'الكشف…'}</small></>}
              {storm && <div className="ffz-stormwin"><b>🌩️</b><small>عاصفة!</small></div>}
              {phase === 'result' && r.result && !storm && (cfg.groups[r.result]
                ? <div className="ffz-grpwin">{cfg.groups[r.result].map((a) => <img key={a} src={A + a + '.webp'} alt="" />)}</div>
                : <img className="ffz-star" src={A + r.result + '.webp'} alt={NAMES[r.result]} />)}
              {(phase === 'void' || phase === 'paused') && <small>{phase === 'void' ? 'اتلغت' : 'واقفة'}</small>}
            </div>
          </>
        })()}
      </section>
        {phase === 'result' && r.result && <p className="ffz-res">{storm ? '🌩️ عاصفة — محدش كسب الجولة دي' : NAMES[r.result]} — {!s.mine?.staked ? <small>ماشاركتش في الجولة دي</small> : s.mine.won ? <span className="w">🎉 كسبت {showC(s.mine.won)} كوين</span> : <span className="l">المرة الجاية</span>}</p>}
      </div>
      <section className="ffz-hist" dir="ltr">
        <div>{s.last.map((x, i) => <span key={x.k} className={i === 0 ? 'new' : ''} title={NAMES[x.r]}>{i === 0 && <em>NEW</em>}{x.r === 'storm' ? '🌩️' : cfg.groups[x.r] ? (x.r === 'wild' ? '🐾' : '🌿') : <img src={A + x.r + '.webp'} alt={NAMES[x.r]} />}</span>)}</div>
        <button type="button" className="ffz-trend" onClick={() => setRules(true)} aria-label="الاحتمالات">📈</button>
      </section>
      <section className="ffz-chips" dir="ltr">
        {cfg.chips.map((c, ci) => <button key={c} type="button" style={{ '--chip': `url(${UI}${CHIP_IMG[ci % 4]}.webp)` }} className={`ffz-chip${chip === c ? ' on' : ''}${bal < c ? ' low' : ''}`} onClick={() => { setChip(c); sfx('chip'); if (bal < c) say('رصيدك مش مكفي للقيمة دي — اشحن كوينز') }}>{showC(c)}</button>)}
      </section>
      <section className="ffz-foot">
        <button type="button" className="ffz-round" onClick={() => setRules(true)} aria-label="القواعد">?</button>
        <span className="ffz-bal"><img src={COIN} alt="" />{showC(bal)}</span>
        <button type="button" className="ffz-round" disabled={phase !== 'open' || !staked || busy} onClick={cancel} aria-label="إلغاء اختياري">↩️</button>
      </section>
      {toast && <div className="ffz-toast">{toast}</div>}
      {rules && (
        <div className="ffz-modal" onClick={() => setRules(false)}>
          <div onClick={(e) => e.stopPropagation()}>
            <h3>📜 قواعد مهرجان الغابة</h3>
            <ul>
              <li>بتلعب بكوينز الشات: الرهان بيتخصم من رصيدك، والمكسب بيدخل رصيدك كوينز (الكوينز اللي بتكسبها مابتعملش ماس).</li>
              {cfg.next && <li>📢 في إعدادات جديدة (نسخة {cfg.next.v}) هتبدأ من الجولة #{String(cfg.next.k).slice(-5)}</li>}
              <li>كل جولة: {cfg.sel} ثانية اختيار ← {cfg.reveal} ثواني كشف ← {cfg.show} ثواني النتيجة. الوقت من السيرفر.</li>
              <li>اختار قيمة ({cfg.chips.map(shortC).join(' / ')} كوين) واضغط على حيوان أو أكتر، وتقدر تزود نفس الحيوان.</li>
              <li>لو الحيوان طلع: بتاخد القيمة × المضاعف (شاملة القيمة الأصلية). لو لأ: القيمة بتروح.</li>
              <li>«البرية» بتكسب الثعلب والذئب والنمر والأسد، و«الأعشاب» بتكسب السنجاب والأيل والخروف والأرنب، كل واحد بمضاعفه.</li>
              <li>تقدر تلغي اختيارك وترجع قيمته قبل ما الوقت يخلص. لو ماشاركتش رصيدك مابيتغيرش.</li>
              <li>🌩️ «العاصفة»: ساعات بتطلع بدل الحيوانات، ومحدش بيكسب في الجولة دي.</li>
              <li>في المتوسط اللعبة بترجّع {cfg.rtp}٪ من الرهانات للاعبين (الفرص الحقيقية في الجدول تحت).</li>
              <li>النتيجة بتتسحب على السيرفر بعشوائية آمنة، ومش بتعتمد على رصيدك أو اختياراتك أو اختيارات حد، ومحدش (ولا الإدارة) يقدر يغيرها.</li>
            </ul>
            <table className="ffz-odds">
              <thead><tr><th>النتيجة</th><th>المضاعف</th><th>الاحتمال</th></tr></thead>
              <tbody>{cfg.outcomes.map((o) => <tr key={o}><td>{NAMES[o]}</td><td>{o === 'storm' ? 'محدش بيكسب' : cfg.groups[o] ? 'كل حيوان بمضاعفه' : '×' + cfg.mult[o]}</td><td>{pct(cfg.probs[o])}</td></tr>)}</tbody>
            </table>
            <p className="ffz-small">دي الأوزان الحقيقية للعبة دي (نسخة الإعدادات {cfg.v})، ومفيش أي نظام مكسب أو خسارة مخفي.</p>
            <button type="button" className="ffz-btn gold" onClick={() => setRules(false)}>تمام</button>
          </div>
        </div>
      )}
    </div>
  )
}
