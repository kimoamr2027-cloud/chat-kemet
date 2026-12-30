// 🐉 كنوز التنين بالفيشات (نسخة 2.0) — شبكة ٣×٣ والتنين في النص، وعمود آخر النتايج على الشمال، والمفاتيح (الفيشات) على اليمين
// السيرفر: /api/kemet/chip/dragon/* — كوينز لعبة مجانية معزولة (مالهاش علاقة بكوينز الشات). لو «التنين» طلع محدش بيكسب
import { useState } from 'react'
import { useChip, fmt, short, pct } from './useChip.js'
import './chipdragon.css'

const A = `${import.meta.env.BASE_URL}games/dragon-treasure/`
const COIN = `${import.meta.env.BASE_URL}games/_shared/ui/coin.webp`
const N = { chest_purple: 'الصندوق البنفسجي', chest_legendary: 'الصندوق الأسطوري', chest_fire_dragon: 'صندوق تنين النار', chest_ice_dragon: 'صندوق تنين التلج', chest_royal: 'الصندوق الملكي', chest_green: 'الصندوق الأخضر', chest_red: 'الصندوق الأحمر', chest_blue: 'الصندوق الأزرق', dragon: 'التنين' }
const RING = [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [2, 1], [2, 0], [1, 0]]
const KEYS = ['key_silver', 'key_gold', 'key_crystal', 'dragon_token']

export default function ChipDragon({ ctx }) {
  const g = useChip('dragon', ctx)
  const { s, err, cfg, r, phase, left, alloc, staked, wins, chip, setChip, busy, toast, prefs, setPrefs } = g
  const [modal, setModal] = useState('')
  const [win0, setWin0] = useState(0)
  if (!s) return <div className="cdg-root"><p className="cdg-wait">{err || 'بنحمّل…'}</p></div>
  const bal = s.wallet.balance
  const show = phase === 'result' && r.result
  const lit = phase === 'locked' ? Math.floor(Date.now() / 150) % 8 : -1
  const ci = cfg.chips.indexOf(chip), vis = [win0, win0 + 1].filter((i) => i < cfg.chips.length)
  const step = (d) => { const n = Math.max(0, Math.min(cfg.chips.length - 2, win0 + d)); setWin0(n); if (!vis.includes(ci)) setChip(cfg.chips[n]) }
  return (
    <div className="cdg-root" dir="rtl" style={{ '--cdg-bg': `url(${A}background.webp)` }}>
      <header className="cdg-top">
        <button type="button" className="cdg-ib" onClick={() => setModal('rules')} aria-label="القواعد">?</button>
        <button type="button" className="cdg-ib" onClick={() => setPrefs((p) => ({ ...p, mute: !p.mute }))} aria-label="الصوت">{prefs.mute ? '🔇' : '🎵'}</button>
        <div className="cdg-me"><img src={COIN} alt="" /><b>{fmt(bal)}</b></div>
      </header>
      <div className="cdg-round"><small>الجولة: {r ? String(r.round_id).slice(-4) : '—'}</small><b className={phase === 'open' && left <= 3 ? 'hot' : ''}>{phase === 'open' ? left + 's' : phase === 'locked' ? 'بيفتح…' : phase === 'result' ? left + 's' : '—'}</b></div>
      {err && <p className="cdg-err">{err}</p>}
      <section className="cdg-main" dir="ltr">
        <div className="cdg-side" aria-label="آخر النتايج">
          {s.last.slice(0, 9).map((x, i) => <span key={x.k} className={i === 0 ? 'new' : ''}>{i === 0 && <em>NEW</em>}<img src={A + (x.r === 'dragon' ? 'dragon' : x.r) + '.webp'} alt={N[x.r]} /></span>)}
        </div>
        <div className="cdg-grid">
          {cfg.animals.map((a, i) => (
            <button key={a} type="button" style={{ gridRow: RING[i][0] + 1, gridColumn: RING[i][1] + 1 }} disabled={phase !== 'open' || busy} onClick={() => g.place(a)} aria-label={N[a] + ' ×' + cfg.mult[a]}
              className={`cdg-cell${lit === i ? ' lit' : ''}${show && wins.includes(a) ? ' win' : ''}${show && !wins.includes(a) ? ' dim' : ''}${alloc[a] > 0 ? ' mine' : ''}`}>
              <img src={A + a + '.webp'} alt="" />
              <b className="cdg-x">x{cfg.mult[a]}</b>
              {alloc[a] > 0 && <i className="cdg-bet">{short(alloc[a])}</i>}
            </button>
          ))}
          <div className={`cdg-dragon${show && r.result === 'dragon' ? ' win' : ''}`} style={{ gridRow: 2, gridColumn: 2 }}>
            <img src={A + 'dragon.webp'} alt="" />
            {show && r.result === 'dragon' && <img className="cdg-flame" src={A + 'dragon_flame.webp'} alt="" />}
          </div>
        </div>
        <div className="cdg-keys">
          <button type="button" className="cdg-pm" onClick={() => step(-1)} disabled={win0 === 0} aria-label="فيشات أقل">−</button>
          {vis.map((i) => (
            <button key={cfg.chips[i]} type="button" className={`cdg-key${chip === cfg.chips[i] ? ' on' : ''}`} disabled={bal < cfg.chips[i]} onClick={() => { setChip(cfg.chips[i]); g.sfx('chip') }}>
              <img src={A + KEYS[i % 4] + '.webp'} alt="" /><b>{short(cfg.chips[i])}</b>
            </button>
          ))}
          <button type="button" className="cdg-pm" onClick={() => step(1)} disabled={win0 >= cfg.chips.length - 2} aria-label="فيشات أكتر">+</button>
        </div>
      </section>
      <section className="cdg-foot">
        <div className="cdg-stat"><small>رهاني</small><b><img src={COIN} alt="" />{fmt(staked)}</b></div>
        <div className="cdg-stat today"><small>فوز الجولة</small><b><img src={COIN} alt="" />{fmt(show && s.mine ? s.mine.won || 0 : 0)}</b></div>
        <button type="button" className="cdg-cancel" disabled={phase !== 'open' || !staked || busy} onClick={g.cancel}>إلغاء الرهان</button>
      </section>
      {s.wallet.canRefill && <button type="button" className="cdg-refill" disabled={busy} onClick={g.refill}>🔑 تعبئة مجانية</button>}
      <p className="cdg-msg">
        {phase === 'open' && (staked ? `راهنت بـ ${fmt(staked)}` : 'اختار مفتاح واضغط على صندوق أو أكتر')}
        {phase === 'locked' && 'التنين بيختار…'}
        {show && <>{N[r.result]} — {!s.mine?.staked ? 'ماشاركتش' : s.mine.won ? <span className="w">🎉 كسبت {fmt(s.mine.won)}</span> : <span className="l">المرة الجاية</span>}</>}
        {phase === 'void' && 'الجولة اتلغت والرهانات رجعت'}
        {phase === 'paused' && 'الجولات واقفة دلوقتي'}
      </p>
      <p className="cdg-note">كوينز اللعبة مجانية ومحصورة فيها: مابتتشحنش ولا بتتحول ولا بتتسحب، ومالهاش علاقة بكوينز الشات.</p>
      {toast && <div className="cdg-toast">{toast}</div>}
      {modal && (
        <div className="cdg-modal" onClick={() => setModal('')}>
          <div onClick={(e) => e.stopPropagation()}>
            <h3>قواعد كنوز التنين</h3>
            <ul>
              <li>كل جولة: {cfg.sel} ثانية رهان ← {cfg.reveal} ثواني فتح ← {cfg.show} ثواني النتيجة. الوقت من السيرفر.</li>
              <li>اختار مفتاح ({cfg.chips.map(fmt).join(' / ')}) واضغط على صندوق أو أكتر، والضغط تاني بيزود.</li>
              <li>لو الصندوق اتفتح بتاخد الرهان × رقمه. لو «التنين» طلع محدش بيكسب في الجولة دي.</li>
              <li>تقدر تلغي رهانك قبل ما الوقت يخلص. لو رصيدك قل عن {fmt(s.wallet.refillBelow)} تقدر تعبيه مجاناً لـ {fmt(s.wallet.start)}.</li>
              <li>النتيجة بتتسحب على السيرفر بعشوائية آمنة، ومحدش (ولا الإدارة) يقدر يغيرها.</li>
            </ul>
            <table className="cdg-odds"><thead><tr><th>النتيجة</th><th>الفوز</th><th>الاحتمال</th></tr></thead>
              <tbody>{cfg.outcomes.map((o) => <tr key={o}><td>{N[o]}</td><td>{cfg.mult[o] ? '×' + cfg.mult[o] : '—'}</td><td>{pct(cfg.probs[o])}</td></tr>)}</tbody></table>
            <button type="button" className="cdg-ok" onClick={() => setModal('')}>تمام</button>
          </div>
        </div>
      )}
    </div>
  )
}
