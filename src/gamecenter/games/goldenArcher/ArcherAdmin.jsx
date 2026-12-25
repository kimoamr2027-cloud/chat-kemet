// 🏹 إعدادات الرامي الذهبي جوه لوحة مركز الألعاب (مش لوحة منفصلة)
// المدة، النقاط، السرعة، حجم الأهداف، الصعوبة، الأوضاع، التحديات الشغالة، وإحصائيات آخر ٧ أيام
import { useEffect, useState } from 'react'
import { pb } from '../../../pb/client.js'

const EP = '/api/kemet/archer/admin'
const TYPES = [['normal', 'العادي'], ['gold', 'الذهبي'], ['special', 'البنفسجي']]
const RING = ['خارجي', 'وسط', 'مركز']
const fmt = (n) => Number(n || 0).toLocaleString('en-US')

export default function ArcherAdmin({ showToast }) {
  const [d, setD] = useState(null)
  const [f, setF] = useState(null)
  const [busy, setBusy] = useState(false)
  const load = () => pb.send(EP, { requestKey: null }).then((r) => { setD(r); setF(r.set) }).catch((e) => showToast?.(e?.response?.message || 'حصلت مشكلة'))
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!d || !f) return <p className="muted">بنحمّل…</p>
  const set = (patch) => setF((x) => ({ ...x, ...patch }))
  const deep = (k, t, v) => setF((x) => ({ ...x, [k]: { ...x[k], [t]: v } }))
  const dirty = JSON.stringify(f) !== JSON.stringify(d.set)
  const save = () => {
    setBusy(true)
    pb.send(EP, { method: 'POST', body: { set: f }, requestKey: null })
      .then((r) => { setD((x) => ({ ...x, set: r.set })); setF(r.set); showToast?.('اتحفظ ✅ (للجولات الجديدة)') })
      .catch((e) => showToast?.(e?.response?.message || 'حصلت مشكلة'))
      .finally(() => setBusy(false))
  }
  const cancel = (room) => pb.send(EP, { method: 'POST', body: { cancel: room }, requestKey: null }).then(() => { showToast?.('التحدي اتلغى'); load() }).catch((e) => showToast?.(e?.response?.message || 'حصلت مشكلة'))
  return (
    <div className="gca-arch">
      <div className="gca-fields">
        <label>مدة الجولة (ثانية)<input type="number" min="30" max="120" value={f.duration} onChange={(e) => set({ duration: Number(e.target.value) })} /></label>
        <label>الصعوبة
          <select value={f.difficulty} onChange={(e) => set({ difficulty: e.target.value })}>
            <option value="easy">سهلة</option><option value="normal">عادية</option><option value="hard">صعبة</option>
          </select>
        </label>
      </div>
      {TYPES.map(([k, n]) => (
        <fieldset key={k} className="gca-fs">
          <legend>الهدف {n}</legend>
          <div className="gca-fields">
            {RING.map((r, i) => (
              <label key={i}>{r}<input type="number" min="1" max="1000" value={f.points[k][i]} onChange={(e) => deep('points', k, f.points[k].map((v, j) => (j === i ? Number(e.target.value) : v)))} /></label>
            ))}
            <label>السرعة ×{f.speed[k]}<input type="range" min="0.5" max="2" step="0.05" value={f.speed[k]} onChange={(e) => deep('speed', k, Number(e.target.value))} /></label>
            <label>الحجم ×{f.size[k]}<input type="range" min="0.6" max="1.6" step="0.05" value={f.size[k]} onChange={(e) => deep('size', k, Number(e.target.value))} /></label>
          </div>
        </fieldset>
      ))}
      <div className="gca-toggles">
        <label><input type="checkbox" checked={f.modes.solo} onChange={(e) => deep('modes', 'solo', e.target.checked)} /> فردي</label>
        <label><input type="checkbox" checked={f.modes.duel} onChange={(e) => deep('modes', 'duel', e.target.checked)} /> ١ ضد ١</label>
        <label><input type="checkbox" checked={f.modes.room} onChange={(e) => deep('modes', 'room', e.target.checked)} /> تحدي الغرفة</label>
      </div>
      <div className="gca-toggles">
        <button type="button" className="gca-save" disabled={busy || !dirty} onClick={save}>حفظ إعدادات اللعبة</button>
        <button type="button" disabled={busy} onClick={() => setF(d.defaults)}>رجّع الافتراضي</button>
      </div>
      <h4>التحديات الشغالة</h4>
      {d.live.length ? (
        <ul className="gca-log">{d.live.map((c) => <li key={c.room}>{c.mode === 'duel' ? '١ ضد ١' : 'تحدي غرفة'} · <span dir="ltr">{c.room}</span> · {c.host} · {c.players} لاعب · {c.status === 'live' ? 'شغال' : 'مستني'} <button type="button" onClick={() => cancel(c.room)}>إلغاء</button></li>)}</ul>
      ) : <p className="muted">مفيش</p>}
      <h4>آخر ٧ أيام</h4>
      {d.stats.length ? (
        <ul className="gca-log">{d.stats.map((s) => <li key={s.day}><span dir="ltr">{s.day}</span>: {fmt(s.rounds)} جولة · {fmt(s.players)} لاعب · دقة {s.shots ? Math.round((s.hits / s.shots) * 100) : 0}٪ · {fmt(s.bulls)} مركز · أعلى نتيجة {fmt(s.best)}</li>)}</ul>
      ) : <p className="muted">لسه محدش لعب</p>}
    </div>
  )
}
