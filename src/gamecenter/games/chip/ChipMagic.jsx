// 🎩 كنز الساحر بالفيشات (نسخة 2.0) — عجلة فيها جواهر وتيجان و٧٧ ونجوم، و٣ رهانات تحتها (جوهرة ×٢، تاج ×٥، ٧٧ ×٨)، و٤ فيشات
// السيرفر: /api/kemet/chip/magic/* — كوينز لعبة مجانية معزولة (مالهاش علاقة بكوينز الشات). لو «النجمة» طلعت محدش بيكسب
import { useEffect, useRef, useState } from 'react'
import { useChip, fmt, short, pct } from './useChip.js'
import './chipmagic.css'

const A = `${import.meta.env.BASE_URL}games/magic-treasure/`
const COIN = `${import.meta.env.BASE_URL}games/_shared/ui/coin.webp`
const N = { gem: 'جوهرة', crown: 'تاج', seven: '77', star: 'نجمة' }
const ICON = { gem: 'blue_diamond', crown: 'crown', seven: 'golden_77', star: 'golden_star' }
// قطاعات العجلة (شكل بس): كل قطاع نوعه، والعجلة بتقف على قطاع من نوع النتيجة اللي السيرفر بعتها
const SECT = [['gem', 'blue_diamond'], ['crown', 'crown'], ['gem', 'emerald'], ['star', 'golden_star'], ['gem', 'ruby_heart'], ['seven', 'golden_77'], ['gem', 'purple_gem'], ['crown', 'crown'], ['gem', 'blue_diamond'], ['star', 'golden_star'], ['seven', 'golden_77'], ['crown', 'crown']]
const STEP = 360 / SECT.length
const CHIPC = ['#2b6cff', '#1fa64a', '#b03af0', '#e8323b']

export default function ChipMagic({ ctx }) {
  const g = useChip('magic', ctx)
  const { s, err, cfg, r, phase, left, alloc, staked, chip, setChip, busy, toast, prefs, setPrefs } = g
  const [modal, setModal] = useState('')
  const [rot, setRot] = useState(0)
  const [dur, setDur] = useState('0s')
  const spun = useRef(null), rolling = useRef(null)
  // وقت الرسم: العجلة بتلف لفات سريعة. أول ما السيرفر يبعت النتيجة: بتهدّي وتقف على قطاع من نوعها (العجلة بتعرض النتيجة بس، مابتختارهاش)
  useEffect(() => {
    if (!r || !cfg) return
    if (!r.result && g.phase === 'locked' && rolling.current !== r.round_id) {
       rolling.current = r.round_id; setDur(cfg.reveal + 's'); setRot((p) => p + 360 * Math.max(2, cfg.reveal))
    }
    if (r.result && spun.current !== r.round_id) {
      spun.current = r.round_id
      const opts = SECT.map((x, i) => (x[0] === r.result ? i : -1)).filter((i) => i >= 0)
      const idx = opts[r.round_id % opts.length]
      setDur('1.6s')
      setRot((p) => p - (((p % 360) + 360) % 360) + 360 * 2 + (360 - idx * STEP) % 360)
    }
  }, [r?.round_id, r?.result, g.phase]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!s) return <div className="cmg-root"><p className="cmg-wait">{err || 'بنحمّل…'}</p></div>
  const bal = s.wallet.balance
  const show = phase === 'result' && r.result
  return (
    <div className="cmg-root" dir="rtl" style={{ '--cmg-bg': `url(${A}stage_background.webp)` }}>
      <header className="cmg-top">
        <span className="cmg-bal"><img src={COIN} alt="" />{fmt(bal)}</span>
        <div className="cmg-tools">
          <button type="button" onClick={() => setPrefs((p) => ({ ...p, mute: !p.mute }))} aria-label="الصوت">{prefs.mute ? '🔇' : '🔊'}</button>
          <button type="button" onClick={() => setModal('rules')} aria-label="القواعد">?</button>
        </div>
      </header>
      <h1 className="cmg-title">عجلة كنز الساحر</h1>
      <div className="cmg-round"><b>{r ? String(r.round_id).slice(-2) : '--'}</b> الجولة</div>
      {err && <p className="cmg-err">{err}</p>}
      <section className="cmg-wheelbox">
        <i className="cmg-pointer" aria-hidden="true" />
        <div className="cmg-wheel" style={{ transform: `rotate(${rot}deg)`, transitionDuration: dur, transitionTimingFunction: dur === '1.6s' ? 'cubic-bezier(.15,.8,.2,1)' : 'linear' }}>
          {SECT.map((x, i) => <img key={i} src={A + x[1] + '.webp'} alt="" style={{ transform: `rotate(${i * STEP}deg) translateY(-225%) rotate(${-i * STEP}deg)` }} />)}
        </div>
        <div className="cmg-hub"><img src={A + 'magician_hat.webp'} alt="" /><small>كنز الساحر</small></div>
      </section>
      <div className={`cmg-state ph-${phase}`}>
        {phase === 'open' && <>اختار رهانك · <b className={left <= 3 ? 'hot' : ''}>{left}</b></>}
        {phase === 'locked' && 'العجلة بتلف…'}
        {show && <>{N[r.result]} — {!s.mine?.staked ? 'ماشاركتش' : s.mine.won ? <span className="w">🎉 كسبت {fmt(s.mine.won)}</span> : <span className="l">المرة الجاية</span>}</>}
        {phase === 'void' && 'الجولة اتلغت والرهانات رجعت'}
        {phase === 'paused' && 'الجولات واقفة دلوقتي'}
      </div>
      <h4 className="cmg-h">اختر جوهرتك</h4>
      <section className="cmg-bets">
        {cfg.animals.map((a) => (
          <button key={a} type="button" disabled={phase !== 'open' || busy} onClick={() => g.place(a)}
            className={`cmg-bet${show && r.result === a ? ' win' : ''}${show && r.result !== a ? ' dim' : ''}${alloc[a] > 0 ? ' mine' : ''}`}>
            <img src={A + ICON[a] + '.webp'} alt="" />
            <small>{N[a]}</small>
            <b>x{cfg.mult[a]}</b>
            {alloc[a] > 0 && <i>{short(alloc[a])}</i>}
          </button>
        ))}
      </section>
      <h4 className="cmg-h">اختر الفيشات</h4>
      <section className="cmg-chips" dir="ltr">
        {cfg.chips.map((c, i) => <button key={c} type="button" className={chip === c ? 'on' : ''} style={{ '--cc': CHIPC[i % 4] }} disabled={bal < c} onClick={() => { setChip(c); g.sfx('chip') }}>{short(c)}</button>)}
      </section>
      <section className="cmg-acts">
        <button type="button" disabled={phase !== 'open' || !staked || busy} onClick={g.cancel}>↩ إلغاء ({fmt(staked)})</button>
        {s.wallet.canRefill && <button type="button" className="gold" disabled={busy} onClick={g.refill}>✨ تعبئة مجانية</button>}
      </section>
      <div className="cmg-last"><small>آخر النتايج</small><div>{s.last.map((x, i) => <img key={x.k} className={i === 0 ? 'new' : ''} src={A + ICON[x.r] + '.webp'} alt={N[x.r]} />)}</div></div>
      <p className="cmg-note">كوينز اللعبة مجانية ومحصورة فيها: مابتتشحنش ولا بتتحول ولا بتتسحب، ومالهاش علاقة بكوينز الشات.</p>
      {toast && <div className="cmg-toast">{toast}</div>}
      {modal && (
        <div className="cmg-modal" onClick={() => setModal('')}>
          <div onClick={(e) => e.stopPropagation()}>
            <h3>قواعد كنز الساحر</h3>
            <ul>
              <li>كل جولة: {cfg.sel} ثانية رهان ← {cfg.reveal} ثواني لف ← {cfg.show} ثواني النتيجة. الوقت من السيرفر.</li>
              <li>اختار فيشة ({cfg.chips.map(fmt).join(' / ')}) واضغط على جوهرة أو تاج أو ٧٧، والضغط تاني بيزود.</li>
              <li>«جوهرة» بتكسب لو العجلة وقفت على أي جوهرة (×{cfg.mult.gem})، و«تاج» ×{cfg.mult.crown}، و«٧٧» ×{cfg.mult.seven}. لو وقفت على نجمة محدش بيكسب.</li>
              <li>تقدر تلغي رهانك قبل ما الوقت يخلص. لو رصيدك قل عن {fmt(s.wallet.refillBelow)} تقدر تعبيه مجاناً لـ {fmt(s.wallet.start)}.</li>
              <li>النتيجة بتتسحب على السيرفر بعشوائية آمنة، والعجلة بتعرضها بس. محدش (ولا الإدارة) يقدر يغيرها.</li>
            </ul>
            <table className="cmg-odds"><thead><tr><th>النتيجة</th><th>الفوز</th><th>الاحتمال</th></tr></thead>
              <tbody>{cfg.outcomes.map((o) => <tr key={o}><td>{N[o]}</td><td>{cfg.mult[o] ? '×' + cfg.mult[o] : '—'}</td><td>{pct(cfg.probs[o])}</td></tr>)}</tbody></table>
            <button type="button" className="cmg-ok" onClick={() => setModal('')}>تمام</button>
          </div>
        </div>
      )}
    </div>
  )
}
