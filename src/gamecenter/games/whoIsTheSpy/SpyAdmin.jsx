// 🕵️ إعدادات مين الجاسوس جوه لوحة مركز الألعاب (مش لوحة منفصلة): الأوقات، النقاط، الأماكن، الأسئلة، الماتشات الشغالة
import { useEffect, useState } from 'react'
import { pb } from '../../../pb/client.js'

const EP = '/api/kemet/spy/admin'
const fmt = (n) => Number(n || 0).toLocaleString('en-US')

export default function SpyAdmin({ showToast }) {
  const [d, setD] = useState(null), [f, setF] = useState(null), [busy, setBusy] = useState(false)
  const [cat, setCat] = useState('public'), [nl, setNl] = useState({ ar: '', en: '' }), [nq, setNq] = useState({ ar: '', en: '' })
  const err = (e) => showToast?.(e?.response?.message || 'حصلت مشكلة')
  const load = () => pb.send(EP, { requestKey: null }).then((r) => { setD(r); setF(r.set) }).catch(err)
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!d || !f) return <p className="muted">بنحمّل…</p>
  const post = (body, ok) => {
    setBusy(true)
    return pb.send(EP, { method: 'POST', body, requestKey: null })
      .then((r) => { setD(r); setF(r.set); if (ok) showToast?.(ok) })
      .catch(err).finally(() => setBusy(false))
  }
  const set = (p) => setF((x) => ({ ...x, ...p }))
  const pts = (k, v) => setF((x) => ({ ...x, pts: { ...x.pts, [k]: v } }))
  const dirty = JSON.stringify(f) !== JSON.stringify(d.set)
  const toggle = (ids, on) => post({ off: on ? d.off.filter((x) => !ids.includes(x)) : [...new Set(d.off.concat(ids))] })
  const all = d.locs.concat(d.extra)
  const inCat = all.filter((l) => l.cat === cat)
  const onCount = all.length - d.off.length
  return (
    <div className="gca-arch">
      <div className="gca-fields">
        <label>أقل عدد لاعبين<input type="number" min="3" max="12" value={f.min} onChange={(e) => set({ min: Number(e.target.value) })} /></label>
        <label>أقصى عدد لاعبين<input type="number" min="3" max="12" value={f.max} onChange={(e) => set({ max: Number(e.target.value) })} /></label>
        <label>مدة النقاش الافتراضية<select value={f.talk} onChange={(e) => set({ talk: Number(e.target.value) })}>{f.talks.map((x) => <option key={x} value={x}>{x / 60} دقيقة</option>)}</select></label>
        <label>مدة التصويت (ثانية)<input type="number" min="20" max="180" value={f.vote} onChange={(e) => set({ vote: Number(e.target.value) })} /></label>
        <label>وقت تخمين الجاسوس (ثانية)<input type="number" min="10" max="60" value={f.guess} onChange={(e) => set({ guess: Number(e.target.value) })} /></label>
        <label>دور كل لاعب في النقاش بالدور (ثانية)<input type="number" min="10" max="120" value={f.turn} onChange={(e) => set({ turn: Number(e.target.value) })} /></label>
        <label>نقاط فوز الجاسوس<input type="number" min="0" max="1000" value={f.pts.spy} onChange={(e) => pts('spy', Number(e.target.value))} /></label>
        <label>نقاط فوز كل محقق<input type="number" min="0" max="1000" value={f.pts.det} onChange={(e) => pts('det', Number(e.target.value))} /></label>
        <label>نقاط المشاركة<input type="number" min="0" max="100" value={f.pts.play} onChange={(e) => pts('play', Number(e.target.value))} /></label>
      </div>
      <p className="muted">النقاط للتسلية بس — مالهاش أي علاقة بالكوينز أو الهدايا أو الأرباح. جاسوس واحد في كل ماتش.</p>
      <div className="gca-toggles">
        <button type="button" className="gca-save" disabled={busy || !dirty} onClick={() => post({ set: f }, 'اتحفظ ✅ (للماتشات الجديدة)')}>حفظ إعدادات اللعبة</button>
        <button type="button" disabled={busy} onClick={() => setF(d.defaults)}>رجّع الافتراضي</button>
      </div>

      <h4>الأماكن ({fmt(onCount)} شغالين من {fmt(all.length)})</h4>
      <div className="gca-toggles">
        <select value={cat} onChange={(e) => setCat(e.target.value)}>{Object.entries(d.cats).map(([k, v]) => <option key={k} value={k}>{v.ar}</option>)}</select>
        <button type="button" disabled={busy} onClick={() => toggle(inCat.map((l) => l.id), true)}>شغّل القسم كله</button>
        <button type="button" disabled={busy} onClick={() => toggle(inCat.map((l) => l.id), false)}>وقّف القسم كله</button>
      </div>
      <div className="gca-toggles" style={{ flexWrap: 'wrap' }}>
        {inCat.map((l) => (
          <label key={l.id}>
            <input type="checkbox" disabled={busy} checked={!d.off.includes(l.id)} onChange={(e) => toggle([l.id], e.target.checked)} /> {l.ar}
            {l.id.startsWith('x-') && <button type="button" disabled={busy} onClick={() => post({ delLoc: l.id }, 'اتشال')} aria-label="حذف">✕</button>}
          </label>
        ))}
      </div>
      <div className="gca-toggles">
        <input placeholder="مكان جديد بالعربي" value={nl.ar} onChange={(e) => setNl((x) => ({ ...x, ar: e.target.value }))} maxLength={40} />
        <input placeholder="English (اختياري)" value={nl.en} onChange={(e) => setNl((x) => ({ ...x, en: e.target.value }))} maxLength={40} />
        <button type="button" disabled={busy || !nl.ar.trim()} onClick={() => post({ addLoc: { cat, ...nl } }, 'اتضاف ✅').then(() => setNl({ ar: '', en: '' }))}>ضيف للقسم</button>
      </div>

      <h4>أسئلة النقاش ({fmt(d.qs + d.extraQs.length)})</h4>
      {d.extraQs.length > 0 && <ul className="gca-log">{d.extraQs.map((q, i) => <li key={i}>{q[0]} <button type="button" disabled={busy} onClick={() => post({ delQ: i }, 'اتشال')}>حذف</button></li>)}</ul>}
      <div className="gca-toggles">
        <input placeholder="سؤال جديد بالعربي" value={nq.ar} onChange={(e) => setNq((x) => ({ ...x, ar: e.target.value }))} maxLength={120} />
        <input placeholder="English (اختياري)" value={nq.en} onChange={(e) => setNq((x) => ({ ...x, en: e.target.value }))} maxLength={120} />
        <button type="button" disabled={busy || !nq.ar.trim()} onClick={() => post({ addQ: [nq.ar, nq.en] }, 'اتضاف ✅').then(() => setNq({ ar: '', en: '' }))}>ضيف سؤال</button>
      </div>

      <h4>الماتشات الشغالة</h4>
      {d.live.length ? (
        <ul className="gca-log">{d.live.map((c) => <li key={c.room}><span dir="ltr">{c.room}</span> · {c.host} · {c.players} لاعب · {c.status === 'live' ? 'شغال (' + c.phase + ')' : 'مستني'} <button type="button" onClick={() => post({ cancel: c.room }, 'الماتش اتلغى')}>إلغاء</button></li>)}</ul>
      ) : <p className="muted">مفيش</p>}
      <h4>آخر ٧ أيام</h4>
      {d.stats.length ? (
        <ul className="gca-log">{d.stats.map((s) => <li key={s.day}><span dir="ltr">{s.day}</span>: {fmt(s.games)} ماتش · الجاسوس كسب {fmt(s.spy)} · المحققين كسبوا {fmt(s.det)} · {fmt(s.players)} لاعب</li>)}</ul>
      ) : <p className="muted">لسه محدش لعب</p>}
    </div>
  )
}
