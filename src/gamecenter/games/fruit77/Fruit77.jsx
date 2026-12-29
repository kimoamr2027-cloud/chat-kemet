// 🍉 فروت 77 — عجلة فواكه ترفيهية بكوينز مجانية معزولة في اللعبة دي بس (مالهاش علاقة بمحفظة الشات). كل الحسبة والوقت والنتيجة على السيرفر (/api/kemet/f77/*)
// العميل بيعرض بس: الوقت من ساعة السيرفر، والعجلة بتلف لحد القطاع اللي السيرفر بعته بعد القفل بالظبط. كل طلب كتابة ليه مفتاح فريد
// فلو النت قطع واتبعت تاني السيرفر مابيخصمش مرتين. الأصوات متولّدة (Web Audio)
import { useCallback, useEffect, useRef, useState } from 'react'
import { pb } from '../../../pb/client.js'
import './fruit77.css'

const A = `${import.meta.env.BASE_URL}games/fruit-77/`
const NAMES = { lemon: 'ليمون', raspberry: 'توت', kiwi: 'كيوي', plum: 'برقوق', strawberry: 'فراولة', banana: 'موز', melon: 'بطيخ', cherry: 'كريز', seven: '77' }
// صور الفواكه اللي وصلت؛ الباقي بإيموجي مؤقت لحد ما صورها توصل
const HAS = { plum: 1, melon: 1, cherry: 1, seven: 1, lemon: 1, raspberry: 1, kiwi: 1, banana: 1, strawberry: 1 }
const EMO = { lemon: '🍋', raspberry: '🫐', kiwi: '🥝', banana: '🍌', strawberry: '🍓' }
const Fruit = ({ x, className }) => HAS[x] ? <img className={className} src={A + x + '.webp'} alt={NAMES[x]} /> : <span className={(className || '') + ' f7z-emo'} role="img" aria-label={NAMES[x]}>{EMO[x] || '❔'}</span>
const fmt = (n) => Number(n || 0).toLocaleString('en-US')
const short = (n) => (n >= 1000 ? fmt(n / 1000) + 'K' : String(n))
const pct = (p) => (Math.round(p * 1000) / 10) + '%'
const UI = `${import.meta.env.BASE_URL}games/_shared/ui/`
// مكان كل خانة في شبكة الماكينة ٣×٣ مع عقارب الساعة من فوق شمال، والعداد في النص
const RING = [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [2, 1], [2, 0], [1, 0]]
const CHIP_IMG = ['chip_red', 'chip_blue', 'chip_green', 'chip_purple']
const AKEY = 'kemet-f77-auto'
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
  const [lit, setLit] = useState(-1)
  const [, setTick] = useState(0)
  const off = useRef(0), played = useRef(null), spun = useRef(null), chase = useRef(0)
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
  const n = cfg?.sectors.length || 9

  // أول ما السيرفر يبعت القطاع (بعد القفل): النور بيلف على خانات الشبكة ويهدى لحد ما يقف على القطاع ده بالظبط
  useEffect(() => {
    if (!r || r.sector == null || spun.current === r.round_id) return
    spun.current = r.round_id
    cancelAnimationFrame(chase.current)
    const late = phase === 'result', ring = RING.length
    if (late || prefs.reduce || r.sector >= ring || cfg.sectors.length !== ring) { setLit(r.sector < ring ? r.sector : -1); return }
    const end = 3 * ring + r.sector
    const t0 = Date.now(), D = Math.max(1200, (r.reveal_at - (Date.now() + off.current)) - 250)
    let last = -1
    sfx('spin')
    const step = () => {
      const u = Math.min(1, (Date.now() - t0) / D), e = 1 - (1 - u) ** 3, k = Math.min(end, Math.floor(e * (end + 1)))
      if (k !== last) { last = k; setLit(k % ring) }
      if (u < 1) chase.current = requestAnimationFrame(step); else setLit(r.sector)
    }
    chase.current = requestAnimationFrame(step)
  }, [r?.round_id, r?.sector]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => cancelAnimationFrame(chase.current), [])
  useEffect(() => { if (phase === 'open') setLit(-1) }, [phase])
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
  const [auto, setAuto] = useState(() => { try { return localStorage.getItem(AKEY) === '1' } catch (_) { return false } })
  useEffect(() => { try { localStorage.setItem(AKEY, auto ? '1' : '0') } catch (_) { /* */ } }, [auto])
  const autoDone = useRef(null)
  useEffect(() => {
    if (!auto || phase !== 'open' || !r || autoDone.current === r.round_id || staked > 0 || !prevSum || busy) return
    if (s.wallet.balance < prevSum) { setAuto(false); say('رصيدك مش كفاية للتلقائي'); return }
    autoDone.current = r.round_id; repeat()
  }) // eslint-disable-line react-hooks/exhaustive-deps
  const openHist = () => { setModal('hist'); setHist(null); pb.send('/api/kemet/f77/history', { requestKey: null }).then(setHist).catch((e) => { setHist([]); say(errMsg(e)) }) }

  if (!s) return <div className="f7z-root"><p className="f7z-wait">{err || 'بنحمّل…'}</p></div>
  const bal = s.wallet.balance
  const win = phase === 'result' ? r.result : null
  return (
    <div className={`f7z-root${prefs.reduce ? ' reduce' : ''}`} dir="rtl" style={{ '--f7bgimg': `url(${A}bg.webp)` }}>
      <header className="f7z-top">
        <div className="f7z-side">
          <span className="f7z-rnd">الجولة {r ? String(r.round_id).slice(-4) : '—'}</span>
          <button type="button" className={'f7z-ib' + (prefs.mute ? ' off' : '')} onClick={() => setPrefs((p) => ({ ...p, mute: !p.mute }))} aria-label="الصوت">{prefs.mute ? '🔇' : '🔊'}</button>
        </div>
        <div className="f7z-sign">
          <b className="f7z-name">FRUIT 77</b>
          <div className="f7z-reels">{[0, 1, 2].map((i) => <span key={i}>{s.last[i] ? <Fruit x={s.last[i].r} /> : '·'}</span>)}</div>
        </div>
        <div className="f7z-side end">
          <button type="button" className="f7z-ib" onClick={() => setModal('rules')} aria-label="القواعد">?</button>
          <button type="button" className="f7z-ib" onClick={openHist} aria-label="سجل الجولات">📜</button>
          <span className="f7z-bal"><img src={UI + 'coin.webp'} alt="" />{short(bal)}</span>
        </div>
      </header>
      {err && <p className="f7z-err">{err}</p>}
      <section className="f7z-cab">
        <div className="f7z-grid" dir="ltr">
          {cfg.sectors.slice(0, RING.length).map((x, i) => (
            <button key={i} type="button" style={{ gridRow: RING[i][0] + 1, gridColumn: RING[i][1] + 1 }}
              className={`f7z-cell c${i % 2}${cfg.mult[x] >= 20 ? ' hot' : ''}${lit === i ? ' lit' : ''}${phase === 'result' && r.sector === i && r.result === x ? ' win' : ''}${alloc[x] > 0 ? ' mine' : ''}`}
              disabled={phase !== 'open' || busy} onClick={() => place(x)} aria-label={NAMES[x] + ' ×' + cfg.mult[x]}>
              <Fruit x={x} />
              <span className="f7z-x">×{cfg.mult[x]}</span>
              {alloc[x] > 0 && <i className="f7z-mine">{short(alloc[x])}</i>}
            </button>
          ))}
          <div className="f7z-count" style={{ gridRow: 2, gridColumn: 2 }}>
            {phase === 'result' && r.result ? <Fruit x={r.result} /> : <b className={phase === 'open' && left <= 3 ? 'hot' : ''}>{String(left).padStart(2, '0')}</b>}
            <small>{phase === 'open' ? 'اختار' : phase === 'locked' ? 'بتلف' : phase === 'result' ? 'النتيجة' : phase === 'void' ? 'اتلغت' : 'واقفة'}</small>
          </div>
        </div>
        {win && !modal && (
          <div className="f7z-res" role="status">
            <div className="f7z-resbox">
              <span className="f7z-rest">({left}s)</span>
              <h4>نتائج الجولة {String(r.round_id).slice(-4)}: <Fruit x={win} /></h4>
              <p><span>أرباح الجولة دي</span><b><img src={UI + 'coin.webp'} alt="" />{fmt(s.mine?.won || 0)}</b></p>
              <p><span>اخترت في الجولة دي</span><b><img src={UI + 'coin.webp'} alt="" />{fmt(s.mine?.staked || 0)}</b></p>
              <div className="f7z-resline">{!s.mine?.staked ? 'ماشاركتش في الجولة دي' : s.mine.won ? '🎉 مبروك كسبت' : 'المرة الجاية إن شاء الله'}</div>
            </div>
          </div>
        )}
        <div className="f7z-hist"><small>نتيجة</small>{s.last.map((x, i) => <span key={x.k} className={i === 0 ? 'new' : ''}><Fruit x={x.r} /></span>)}</div>
        <div className="f7z-chips">
          {cfg.chips.map((c, i) => (
            <div key={c} className="f7z-chipcol">
              <button type="button" className={`f7z-chip${chip === c ? ' on' : ''}`} disabled={phase !== 'open' || bal < c} onClick={() => { setChip(c); sfx('chip') }}><img src={UI + CHIP_IMG[i % 4] + '.webp'} alt="" />{short(c)}</button>
              <span className={`f7z-push${chip === c ? ' on' : ''}`} aria-hidden="true" />
            </div>
          ))}
        </div>
        <div className="f7z-foot">
          <div className="f7z-stat"><small>أنا</small><b><img src={UI + 'coin.webp'} alt="" />{fmt(phase === 'result' && s.mine ? s.mine.won || 0 : staked)}</b></div>
          <div className="f7z-stat"><small>اليوم يفوز</small><b><img src={UI + 'coin.webp'} alt="" />{fmt(s.today || 0)}</b></div>
          <button type="button" className={`f7z-auto${auto ? ' on' : ''}`} onClick={() => { if (!auto && !prevSum) { say('العب جولة الأول، والتلقائي هيكررها'); return } setAuto(!auto) }}>{auto ? 'إيقاف' : 'تلقائي'}</button>
        </div>
      </section>
      <p className="f7z-msg">
        {phase === 'result' && r.result && <>النتيجة: {NAMES[r.result]} — {!s.mine?.staked ? <small>ماشاركتش في الجولة دي</small> : s.mine.won ? <span className="w">🎉 كسبت {fmt(s.mine.won)}</span> : <span className="l">المرة الجاية</span>}</>}
        {phase === 'open' && <small>{staked > 0 ? `اخترت بـ ${fmt(staked)}` : 'اختار قيمة واضغط على فاكهة'}</small>}
        {phase === 'void' && <>الجولة اتلغت ({r.note || 'إيقاف'}) والقيم رجعت لأصحابها</>}
        {phase === 'paused' && <>الجولات واقفة دلوقتي، ارجع كمان شوية</>}
      </p>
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
                <li>الماكينة فيها {n} فواكه حوالين العداد، وكل فاكهة ليها مضاعف (مكتوب جوه خانتها). النور بيلف ويقف على فاكهة واحدة.</li>
                <li>اختار قيمة ({cfg.chips.map(fmt).join(' / ')}) واضغط على رمز أو أكتر، والضغط تاني بيزود القيمة.</li>
                <li>لو المؤشر وقف على رمزك: بتاخد القيمة × المضاعف (شاملة القيمة الأصلية). غير كده القيمة بتروح. لو ماشاركتش رصيدك مابيتغيرش.</li>
                <li>«إلغاء» بيرجع كل قيم الجولة قبل القفل. «كرر» بيعيد اختيارات آخر جولة شاركت فيها لو الجولة دي فاضية ورصيدك يكفي.</li>
                <li>لو رصيدك قل عن {fmt(s.wallet.refillBelow)} تقدر تجدده مجاناً لـ {fmt(s.wallet.start)} في جولة مفتوحة من غير اختيار ({cfg.refillDay} مرة في اليوم).</li>
                <li>النتيجة بتتسحب على السيرفر بعشوائية آمنة قبل أي اختيار، وبيتنشر «ختم» ليها من أول الجولة علشان تتأكد إنها ماتغيرتش. مش بتعتمد على رصيدك أو اختياراتك، ومحدش (ولا الإدارة) يقدر يغيرها.</li>
              </ul>
              <table className="f7z-odds">
                <thead><tr><th>الفاكهة</th><th>المضاعف</th><th>الاحتمال</th></tr></thead>
                <tbody>{cfg.symbols.map((x) => <tr key={x}><td>{NAMES[x]}</td><td>×{cfg.mult[x]}</td><td>{pct(cfg.probs[x])}</td></tr>)}</tbody>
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
