// 🍲 فود رويال بالفيشات (نسخة 2.0) — نفس تقسيم شاشة ألعاب الأكل المعروفة: سلطة وبيتزا فوق والعداد في النص، ولوحة صفراء فيها ٨ أكلات، و٤ فيشات تحت
// السيرفر: /api/kemet/chip/food/* — كوينز لعبة مجانية معزولة (مالهاش علاقة بكوينز الشات)
import { useState } from 'react'
import { useChip, fmt, short, pct } from './useChip.js'
import './chipfood.css'

const A = `${import.meta.env.BASE_URL}games/food-royale/`
const N = { steak: 'ستيك', shrimp: 'جمبري', fish: 'سمك', lobster: 'استاكوزا', onion: 'بصل', tomato: 'طماطم', mushroom: 'مشروم', lettuce: 'خس', salad: 'سلطة', pizza: 'بيتزا' }
const ROWS = [['steak', 'shrimp', 'fish', 'lobster'], ['onion', 'tomato', 'mushroom', 'lettuce']]
const RING = ['steak', 'shrimp', 'fish', 'lobster', 'lettuce', 'mushroom', 'tomato', 'onion']

export default function ChipFood({ ctx }) {
  const g = useChip('food', ctx)
  const { s, err, cfg, r, phase, left, alloc, staked, wins, chip, setChip, busy, toast, prefs, setPrefs } = g
  const [modal, setModal] = useState('')
  const [hist, setHist] = useState(null)
  if (!s) return <div className="cfd-root"><p className="cfd-wait">{err || 'بنحمّل…'}</p></div>
  const bal = s.wallet.balance
  const lit = phase === 'locked' ? RING[Math.floor(Date.now() / 160) % 8] : null
  const show = phase === 'result' && r.result
  const openHist = () => { setModal('hist'); setHist(null); g.history().then(setHist).catch(() => setHist([])) }
  return (
    <div className="cfd-root" dir="rtl">
      <header className="cfd-top">
        <span className="cfd-rnd">جولة {r ? String(r.round_id).slice(-4) : '—'}</span>
        <div className="cfd-tools">
          <button type="button" onClick={openHist} aria-label="سجلي">🧾</button>
          <button type="button" onClick={() => setPrefs((p) => ({ ...p, mute: !p.mute }))} aria-label="الصوت">{prefs.mute ? '🔇' : '🔊'}</button>
          <button type="button" onClick={() => setModal('rules')} aria-label="القواعد">?</button>
        </div>
      </header>
      {err && <p className="cfd-err">{err}</p>}
      <section className="cfd-head" dir="ltr">
        <button type="button" className={`cfd-bub${show && r.result === 'salad' ? ' win' : ''}`} onClick={() => setModal('rules')}><img src={A + 'salad.webp'} alt="" /><small>{N.salad}</small></button>
        <div className={`cfd-timer ph-${phase}`}>
          <i className="cfd-ball" />
          <b className={phase === 'open' && left <= 3 ? 'hot' : ''}>{phase === 'open' ? left : phase === 'locked' ? 'رسم' : phase === 'result' ? left : '—'}</b>
          <small dir="rtl">رهانك {fmt(staked)}</small>
        </div>
        <button type="button" className={`cfd-bub${show && r.result === 'pizza' ? ' win' : ''}`} onClick={() => setModal('rules')}><img src={A + 'pizza.webp'} alt="" /><small>{N.pizza}</small></button>
      </section>
      <section className="cfd-board">
        {ROWS.map((row, i) => (
          <div className="cfd-row" key={i} dir="ltr">
            {row.map((f) => (
              <button key={f} type="button" disabled={phase !== 'open' || busy} onClick={() => g.place(f)} aria-label={N[f] + ' فوز ' + cfg.mult[f]}
                className={`cfd-dish${lit === f ? ' lit' : ''}${show && wins.includes(f) ? ' win' : ''}${show && !wins.includes(f) ? ' dim' : ''}${alloc[f] > 0 ? ' mine' : ''}`}>
                <small className="cfd-nm">{N[f]}</small>
                <span className="cfd-plate"><img src={A + f + '.webp'} alt="" />{alloc[f] > 0 && <i>{short(alloc[f])}</i>}</span>
                <em>فوز {cfg.mult[f]}</em>
              </button>
            ))}
          </div>
        ))}
      </section>
      <section className="cfd-hist" dir="ltr">
        <div>{s.last.map((x, i) => <span key={x.k} className={i === 0 ? 'new' : ''}>{i === 0 && <em>NEW</em>}<img src={A + x.r + '.webp'} alt={N[x.r]} /></span>)}</div>
        <button type="button" onClick={() => setModal('rules')} aria-label="الاحتمالات">📈</button>
      </section>
      <section className="cfd-chips" dir="ltr">
        {cfg.chips.map((c) => <button key={c} type="button" className={chip === c ? 'on' : ''} disabled={bal < c} onClick={() => { setChip(c); g.sfx('chip') }}>{fmt(c)}</button>)}
      </section>
      <section className="cfd-bar">
        <button type="button" className="cfd-undo" disabled={phase !== 'open' || !staked || busy} onClick={g.cancel} aria-label="إلغاء رهاني">↩</button>
        <div className="cfd-bal"><img src={`${import.meta.env.BASE_URL}games/_shared/ui/coin.webp`} alt="" /><b>{fmt(bal)}</b>
          <button type="button" disabled={!s.wallet.canRefill || busy} onClick={g.refill}>تعبئة رصيد</button></div>
      </section>
      <div className="cfd-news"><span>📢</span><p key={r?.round_id}>{r?.top?.length ? r.top.map((w) => `${w.name || 'عضو'} كسب ${short(w.n)}`).join(' · ') : 'اختار فيشة واضغط على الأكلة اللي متوقع تطلع'}</p></div>
      <p className="cfd-note">كوينز اللعبة مجانية ومحصورة فيها: مابتتشحنش ولا بتتحول ولا بتتسحب، ومالهاش علاقة بكوينز الشات.</p>
      {show && !modal && (
        <div className="cfd-pop" role="status">
          <div>
            <span className="cfd-face" aria-hidden="true">{!s.mine?.staked ? '🙂' : s.mine.won ? '🤩' : '🥺'}</span>
            <div className="cfd-poptxt">
              <small>جولة {String(r.round_id).slice(-4)} · ({left}s)</small>
              <p className="cfd-res"><img src={A + r.result + '.webp'} alt="" />{N[r.result]}{cfg.groups[r.result] ? ' (كلها كسبت)' : ' فوز ' + cfg.mult[r.result]}</p>
              <b>{!s.mine?.staked ? 'ماشاركتش في الجولة دي' : s.mine.won ? `🎉 كسبت ${fmt(s.mine.won)}` : 'للأسف فاتتك المرة دي'}</b>
            </div>
          </div>
        </div>
      )}
      {toast && <div className="cfd-toast">{toast}</div>}
      {modal && (
        <div className="cfd-modal" onClick={() => setModal('')}>
          <div onClick={(e) => e.stopPropagation()}>
            {modal === 'rules' ? <>
              <h3>قواعد فود رويال</h3>
              <ul>
                <li>كل جولة: {cfg.sel} ثانية رهان ← {cfg.reveal} ثواني رسم ← {cfg.show} ثواني النتيجة. الوقت من السيرفر.</li>
                <li>اختار فيشة ({cfg.chips.map(fmt).join(' / ')}) واضغط على أكلة أو أكتر، والضغط تاني بيزود.</li>
                <li>لو الأكلة طلعت بتاخد الرهان × رقم الفوز. «سلطة» بتكسّب كل الخضار، و«بيتزا» بتكسّب كل البروتين.</li>
                <li>تقدر تلغي رهانك قبل ما الوقت يخلص. لو رصيدك قل عن {fmt(s.wallet.refillBelow)} تقدر تعبيه مجاناً لـ {fmt(s.wallet.start)}.</li>
                <li>النتيجة بتتسحب على السيرفر بعشوائية آمنة، ومحدش (ولا الإدارة) يقدر يغيرها.</li>
              </ul>
              <table className="cfd-odds"><thead><tr><th>النتيجة</th><th>الفوز</th><th>الاحتمال</th></tr></thead>
                <tbody>{cfg.outcomes.map((o) => <tr key={o}><td>{N[o]}</td><td>{cfg.groups[o] ? 'كل واحدة برقمها' : '×' + cfg.mult[o]}</td><td>{pct(cfg.probs[o])}</td></tr>)}</tbody></table>
            </> : <>
              <h3>سجلي</h3>
              {!hist ? <p>بنحمّل…</p> : !hist.length ? <p>لسه مفيش</p> : <table className="cfd-odds"><tbody>{hist.map((x, i) => <tr key={i}><td>#{String(x.k).slice(-4)}</td><td>{{ grant: 'بداية', bet: 'رهان', cancel: 'إلغاء', win: 'مكسب', refund: 'استرجاع', refill: 'تعبئة' }[x.kind]} {N[x.animal] || ''}</td><td>{x.amount > 0 ? '+' : ''}{fmt(x.amount)}</td></tr>)}</tbody></table>}
            </>}
            <button type="button" className="cfd-ok" onClick={() => setModal('')}>تمام</button>
          </div>
        </div>
      )}
    </div>
  )
}
