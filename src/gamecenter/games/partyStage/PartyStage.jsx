// 🎉 حفلة المسرح (اسم مؤقت): جولات جماعية بالكوينز. كل الحسبة والوقت والنتيجة على السيرفر (/api/kemet/stage/*)
// العميل بيعرض بس: الوقت من ساعة السيرفر، وكل طلب كتابة ليه مفتاح فريد (لو النت قطع واتبعت تاني مفيش خصم مرتين)
// أي رقم كوينز بيتعرض بـ fmtC/fmtCs (×٣٠). الرسومات: لو ART = false بنعرض إيموجي مؤقت لحد ما الصور توصل في public/games/party-stage/
import { useCallback, useEffect, useRef, useState } from 'react'
import { pb } from '../../../pb/client.js'
import { fmtC, fmtCs } from '../../../cu.js'
import './stage.css'

const ART = true // ← true لما ملفات big1.webp … small4.webp (و _dance) و bg.webp و stage.webp تتحط في public/games/party-stage/
const A = `${import.meta.env.BASE_URL}games/party-stage/`
const EMO = { big1: '🐒', big2: '🐘', big3: '🐼', big4: '🐉', small1: '🐱', small2: '🐥', small3: '🦉', small4: '🐧', big: '⭐', small: '🍀' }
const pct = (p) => (Math.round(p * 1000) / 10) + '%'
const SKEY = 'kemet-stage-prefs'
const loadPrefs = () => { try { const v = JSON.parse(localStorage.getItem(SKEY) || '{}'); return { mute: !!v.mute, reduce: v.reduce != null ? !!v.reduce : matchMedia('(prefers-reduced-motion: reduce)').matches } } catch (_) { return { mute: false, reduce: false } } }
const newKey = () => (globalThis.crypto?.randomUUID?.().replace(/-/g, '') || (Date.now().toString(36) + Math.random().toString(36).slice(2, 14))).slice(0, 32)
const errMsg = (e) => e?.response?.message || e?.message || 'حصلت مشكلة، جرب تاني'
const avatar = (x) => (x.avatar ? pb.files.getURL({ collectionName: 'users', id: x.u }, x.avatar, { thumb: '100x100' }) : '')

function Char({ id, dance }) {
  if (!ART) return <span className={`pst-emo${dance ? ' dance' : ''}`} aria-hidden="true">{EMO[id]}</span>
  return <img className={dance ? 'dance' : ''} src={A + id + (dance ? '_dance' : '') + '.webp'} alt="" draggable="false" />
}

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
      if (k === 'chip') tone(880, 0.06, 'triangle')
      else if (k === 'tick') tone(520, 0.04, 'square', 0.02)
      else if (k === 'count') tone(700, 0.08, 'sine', 0.05)
      else if (k === 'win') { tone(523, 0.15); tone(659, 0.15, 'sine', 0.07, 0.12); tone(784, 0.35, 'sine', 0.07, 0.24) }
      else if (k === 'lose') tone(220, 0.22, 'sawtooth', 0.03)
    } catch (_) { /* */ }
  }, [mute])
}

export default function PartyStage({ ctx }) {
  const { reportError, active = true } = ctx || {}
  const [s, setS] = useState(null)
  const [err, setErr] = useState('')
  const [chip, setChip] = useState(null)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState('')
  const [sheet, setSheet] = useState('') // rules | history
  const [hist, setHist] = useState(null)
  const [prefs, setPrefs] = useState(loadPrefs)
  const [, setTick] = useState(0)
  const off = useRef(0), played = useRef(null), lit = useRef(0), lastLeft = useRef(-1)
  const sfx = useSfx(prefs.mute)
  useEffect(() => { try { localStorage.setItem(SKEY, JSON.stringify(prefs)) } catch (_) { /* */ } }, [prefs])
  const say = (m) => { setToast(m); clearTimeout(say.t); say.t = setTimeout(() => setToast(''), 2000) }

  const load = useCallback(() => pb.send('/api/kemet/stage/state', { requestKey: null }).then((r) => {
    off.current = r.now - Date.now()
    setS(r); setErr('')
  }).catch((e) => { setErr(e?.status === 0 ? 'النت فاصل، بنحاول نوصل تاني…' : errMsg(e)); if (e?.status && e.status !== 400) reportError?.(e) }), [reportError])
  useEffect(() => { load(); const iv = setInterval(() => { if (active !== false && !document.hidden) load() }, 1200); return () => clearInterval(iv) }, [load, active])
  useEffect(() => { const iv = setInterval(() => { setTick((x) => x + 1); lit.current++ }, 160); return () => clearInterval(iv) }, [])

  const now = Date.now() + off.current
  const r = s?.round
  const phase = !r ? 'paused' : r.status === 'VOID' ? 'void' : now < r.locks_at ? 'open' : now < r.reveal_at ? 'locked' : 'result'
  const left = !r ? 0 : Math.max(0, Math.ceil(((phase === 'open' ? r.locks_at : phase === 'locked' ? r.reveal_at : r.ends_at) - now) / 1000))
  const alloc = s?.alloc || {}
  const staked = Object.values(alloc).reduce((a, b) => a + b, 0)
  const cfg = s?.cfg
  const wins = r?.result ? (cfg.groups[r.result] || [r.result]) : []
  const cur = chip != null && cfg?.chips.includes(chip) ? chip : cfg?.chips[0]

  useEffect(() => { if (phase === 'locked' && !prefs.reduce) sfx('tick') }, [lit.current, phase]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (phase === 'open' && left <= 5 && left > 0 && left !== lastLeft.current) sfx('count'); lastLeft.current = left }, [left, phase]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (r && r.result && s.mine && played.current !== r.round_id) { played.current = r.round_id; if (s.mine.staked) sfx(s.mine.won ? 'win' : 'lose') }
  }, [r?.round_id, r?.result]) // eslint-disable-line react-hooks/exhaustive-deps

  async function write(path, body) {
    const key = newKey()
    const go = () => pb.send(path, { method: 'POST', body: { ...body, key }, requestKey: null })
    try { return await go() } catch (e) { if (e?.status === 0) return go(); throw e }
  }
  async function place(a) {
    if (phase !== 'open' || busy) return
    if ((s.wallet.coins || 0) < cur) { say('رصيدك مش كفاية'); return }
    setBusy(true)
    try { const x = await write('/api/kemet/stage/bet', { k: r.round_id, slot: a, chip: cur }); sfx('chip'); setS((p) => ({ ...p, alloc: x.alloc, wallet: { ...p.wallet, coins: x.coins } })) } catch (e) { say(errMsg(e)) } finally { setBusy(false) }
  }
  async function cancel() {
    if (busy) return
    setBusy(true)
    try { const x = await write('/api/kemet/stage/cancel', { k: r.round_id }); say('رجعلك ' + fmtC(x.back) + ' كوينز'); setS((p) => ({ ...p, alloc: {}, wallet: { ...p.wallet, coins: x.coins } })); load() } catch (e) { say(errMsg(e)) } finally { setBusy(false) }
  }
  function openHist() { setSheet('history'); setHist(null); pb.send('/api/kemet/stage/history', { requestKey: null }).then(setHist).catch((e) => { setHist([]); say(errMsg(e)) }) }

  if (!s) return <div className="pst-root"><p className="pst-wait">{err || 'بنحمّل…'}</p></div>
  const RING = [0, 1, 2, 3, 7, 6, 5, 4]
  const order = cfg.slots
  const litIdx = phase === 'locked' && !prefs.reduce ? RING[lit.current % 8] : -1
  const N = cfg.names
  const card = (a) => {
    const i = order.indexOf(a), big = cfg.groups.big.includes(a)
    return (
      <button key={a} type="button" disabled={phase !== 'open' || busy} onClick={() => place(a)} aria-label={`${N[a]} ×${cfg.mult[a]}`}
        className={`pst-ch${big ? ' big' : ''}${i === litIdx ? ' lit' : ''}${phase === 'result' && wins.includes(a) ? ' win' : ''}${phase === 'result' && !wins.includes(a) ? ' dim' : ''}${alloc[a] > 0 ? ' mine' : ''}`}>
        {alloc[a] > 0 && <i className="pst-mine">{fmtCs(alloc[a])}</i>}
        <Char id={a} />
        <span className="pst-x">×{cfg.mult[a]}</span>
      </button>
    )
  }
  const grpWin = phase === 'result' && cfg.groups[r?.result]
  return (
    <div className={`pst-root ph-${phase}${prefs.reduce ? ' reduce' : ''}${ART ? ' art' : ''}`} dir="rtl" style={ART ? { backgroundImage: `url(${A}bg.webp)` } : undefined}>
      <div className="pst-sky" aria-hidden="true"><i className="pst-moon" /><i className="pst-hills" /></div>
      <header className="pst-head">
        <h2 className="pst-title">حفلة المسرح</h2>
        <div className="pst-tools">
          <button type="button" className={prefs.mute ? 'off' : ''} onClick={() => setPrefs((p) => ({ ...p, mute: !p.mute }))} aria-label="الصوت">{prefs.mute ? '🔇' : '🔊'}</button>
          <button type="button" className={prefs.reduce ? '' : 'off'} onClick={() => setPrefs((p) => ({ ...p, reduce: !p.reduce }))} aria-label="تقليل الحركة">🌀</button>
        </div>
      </header>
      {err && <p className="pst-err">{err}</p>}
      <div className="pst-ticker">
        <small>No.{r ? String(r.round_id).slice(-4) : '—'}</small>
        <span>{s.ticker ? <>حصل <bdi>{s.ticker.name}</bdi> على <b>{fmtCs(s.ticker.n)}</b> كوينز</> : 'أول جولة… اختار شخصيتك!'}</span>
      </div>

      <section className="pst-stage" style={ART ? { '--spot': `url(${A}spotlight.webp)` } : undefined}>
        <div className="pst-row top">{cfg.groups.big.map(card)}</div>
        <div className="pst-mid">
          <span className={`pst-sign${grpWin && r.result === 'big' ? ' win' : ''}`}>{EMO.big}<small>{N.big}</small></span>
          <div className="pst-disc" style={ART ? { backgroundImage: `url(${A}stage.webp)` } : undefined}>
            {phase === 'open' && <><b className={`pst-count${left <= 5 ? ' hot' : ''}`}>{left}</b><small>وقت الرهان</small></>}
            {phase === 'locked' && <><b className="pst-count">…</b><small>الحفلة بدأت</small></>}
            {phase === 'result' && r.result && (cfg.groups[r.result]
              ? <div className="pst-grp">{cfg.groups[r.result].map((a) => <Char key={a} id={a} dance />)}</div>
              : <div className="pst-star"><Char id={r.result} dance /></div>)}
            {(phase === 'void' || phase === 'paused') && <small>{phase === 'void' ? 'الجولة اتلغت' : 'واقفة'}</small>}
          </div>
          <span className={`pst-sign${grpWin && r.result === 'small' ? ' win' : ''}`}>{EMO.small}<small>{N.small}</small></span>
        </div>
        <div className="pst-row bottom">{cfg.groups.small.map(card)}</div>
      </section>

      <section className="pst-hist" aria-label="آخر النتايج">
        <i className="pst-new">جديد</i>
        <div>{s.last.map((x, i) => <span key={x.k} className={i === 0 ? 'new' : ''} title={N[x.r]}>{ART && !cfg.groups[x.r] ? <img src={A + x.r + '.webp'} alt={N[x.r]} /> : EMO[x.r]}</span>)}</div>
      </section>

      <section className="pst-chips">
        {cfg.chips.map((c, i) => <button key={c} type="button" className={`pst-chip c${i}${cur === c ? ' on' : ''}`} disabled={phase !== 'open'} onClick={() => { setChip(c); sfx('chip') }}>{fmtCs(c)}</button>)}
      </section>
      <p className="pst-mybet">{phase === 'open' ? (staked > 0 ? <>رهانك في الجولة دي: <b>{fmtC(staked)}</b>{' '}<button type="button" className="pst-link" disabled={busy} onClick={cancel}>إلغاء</button></> : 'اختار قيمة ودوس على شخصية') : staked > 0 ? <>رهانك في الجولة دي: <b>{fmtC(staked)}</b></> : 'في الجولة الجاية…'}</p>

      <footer className="pst-foot">
        <button type="button" onClick={() => setSheet('rules')} aria-label="القواعد">?</button>
        <div className="pst-bal"><i>🪙</i><b>{fmtC(s.wallet.coins)}</b></div>
        <button type="button" onClick={openHist} aria-label="سجلي">☰</button>
      </footer>
      {cfg.next && <p className="pst-note">📢 إعدادات جديدة (نسخة {cfg.next.v}) هتبدأ من الجولة #{String(cfg.next.k).slice(-4)}</p>}

      {(phase === 'result' || phase === 'void' || phase === 'paused') && (
        <div className="pst-over" aria-live="polite">
          {phase === 'result' && r.result && <>
            <div className="pst-spot" style={ART ? { '--spot': `url(${A}spotlight.webp)` } : undefined}>{cfg.groups[r.result] ? <div className="pst-grp big">{cfg.groups[r.result].map((a) => <Char key={a} id={a} dance />)}</div> : <Char id={r.result} dance />}</div>
            <h3>{N[r.result]}{cfg.groups[r.result] ? ' كلهم!' : ` ×${cfg.mult[r.result]}`}</h3>
            {!s.mine?.staked ? <p className="pst-res">لم تشارك في هذه الجولة</p> : s.mine.won ? <p className="pst-res w">🎉 كسبت {fmtC(s.mine.won)} كوينز</p> : <p className="pst-res l">حظ أوفر المرة الجاية</p>}
            <small className="pst-next">الجولة الجاية بعد {left} ث</small>
            {r.top?.length > 0 && <div className="pst-top3">{r.top.map((x, i) => (
              <span key={x.u}><em>{['🥇', '🥈', '🥉'][i]}</em>{avatar(x) ? <img src={avatar(x)} alt="" /> : <i>👤</i>}<b>{fmtCs(x.n)}</b><small>{x.name || 'عضو'}</small></span>
            ))}</div>}
          </>}
          {phase === 'void' && <p className="pst-res">الجولة اتلغت ({r.note || 'إيقاف'}) والكوينز رجعت لأصحابها</p>}
          {phase === 'paused' && <p className="pst-res">الجولات واقفة دلوقتي، ارجع كمان شوية</p>}
        </div>
      )}
      {toast && <div className="pst-toast">{toast}</div>}

      {sheet && (
        <div className="pst-modal" onClick={() => setSheet('')}>
          <div onClick={(e) => e.stopPropagation()}>
            {sheet === 'rules' ? <>
              <h3>تفاصيل اللعبة</h3>
              <ul>
                <li>كل جولة: {cfg.sel} ثانية للرهان، وبعدين الحفلة تبدأ وشخصية واحدة تطلع على المسرح ({cfg.reveal} ثواني)، وبعدها النتيجة ({cfg.show} ثواني).</li>
                <li>اختار قيمة ({cfg.chips.map(fmtCs).join(' / ')}) ودوس على شخصية أو أكتر، وتقدر تزوّد على نفس الشخصية.</li>
                <li>لو الشخصية اللي راهنت عليها طلعت، بتاخد رهانك × مكسبها (شامل رهانك). لو لأ، الرهان بيروح.</li>
                {(cfg.weights.big > 0 || cfg.weights.small > 0) && <li>ساعات {[cfg.weights.big > 0 && `«${N.big}» كلهم`, cfg.weights.small > 0 && `«${N.small}» كلهم`].filter(Boolean).join(' أو ')} بيطلعوا مع بعض، وكل اللي راهن على أي واحد منهم بيكسب بمكسبه.</li>}
                <li>تقدر تلغي رهانك وترجع الكوينز قبل ما وقت الرهان يخلص.</li>
                <li>أقصى رهان في الجولة {fmtC(cfg.maxRound)} كوينز{s.wallet.dayLoss > 0 ? <>، وأقصى خسارة في اليوم {fmtC(s.wallet.dayLoss)} كوينز (خسرت النهارده {fmtC(s.wallet.lostToday)})</> : ''}.</li>
                <li>النتيجة بتتحدد على السيرفر بعشوائية آمنة لحظة قفل الرهان، ومش بتعتمد على رهانك أو رهانات حد، ومحدش (ولا الإدارة) يقدر يغيرها.</li>
                <li>مكاسب اللعبة كوينز للاستخدام جوه التطبيق بس، ومابتتحولش لفلوس ولا بتتسحب.</li>
              </ul>
              <table className="pst-odds">
                <thead><tr><th>الشخصية</th><th>المكسب</th><th>الاحتمال</th></tr></thead>
                <tbody>{cfg.outcomes.filter((o) => cfg.weights[o] > 0).map((o) => <tr key={o}><td>{EMO[o]} {N[o]}</td><td>{cfg.groups[o] ? 'كل واحد بمكسبه' : '×' + cfg.mult[o]}</td><td>{pct(cfg.probs[o])}</td></tr>)}</tbody>
              </table>
            </> : <>
              <h3>سجلي</h3>
              {!hist ? <p>بنحمّل…</p> : !hist.length ? <p>لسه مالعبتش</p> : (
                <ul className="pst-hlist">{hist.map((h, i) => <li key={i}><span>{({ bet: 'رهان', cancel: 'إلغاء', win: 'مكسب', refund: 'استرجاع' })[h.kind]} {h.slot ? EMO[h.slot] : ''} <small>#{String(h.k).slice(-4)}</small></span><b className={h.amount > 0 ? 'w' : ''}>{h.amount > 0 ? '+' : '−'}{fmtC(Math.abs(h.amount))}</b></li>)}</ul>
              )}
            </>}
            <button type="button" className="pst-btn" onClick={() => setSheet('')}>تمام</button>
          </div>
        </div>
      )}
    </div>
  )
}
