// 💣 إعدادات القنبلة المجنونة جوه لوحة مركز الألعاب (مش لوحة منفصلة)
import { useEffect, useState } from 'react'
import { pb } from '../../../pb/client.js'

const EP = '/api/kemet/bomb/admin'
const fmt = (n) => Number(n || 0).toLocaleString('en-US')

export default function BombAdmin({ showToast }) {
  const [d, setD] = useState(null), [f, setF] = useState(null), [busy, setBusy] = useState(false)
  const load = () => pb.send(EP, { requestKey: null }).then((r) => { setD(r); setF(r.set) }).catch((e) => showToast?.(e?.response?.message || 'حصلت مشكلة'))
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!d || !f) return <p className="muted">بنحمّل…</p>
  const set = (p) => setF((x) => ({ ...x, ...p }))
  const deep = (k, t, v) => setF((x) => ({ ...x, [k]: { ...x[k], [t]: v } }))
  const dirty = JSON.stringify(f) !== JSON.stringify(d.set)
  const save = () => {
    setBusy(true)
    pb.send(EP, { method: 'POST', body: { set: f }, requestKey: null })
      .then((r) => { setD((x) => ({ ...x, set: r.set })); setF(r.set); showToast?.('اتحفظ ✅ (للماتشات الجديدة)') })
      .catch((e) => showToast?.(e?.response?.message || 'حصلت مشكلة')).finally(() => setBusy(false))
  }
  const cancel = (room) => pb.send(EP, { method: 'POST', body: { cancel: room }, requestKey: null }).then(() => { showToast?.('الماتش اتلغى'); load() }).catch((e) => showToast?.(e?.response?.message || 'حصلت مشكلة'))
  return (
    <div className="gca-arch">
      <div className="gca-fields">
        <label>عداد أول جولة (ثانية)<input type="number" min="8" max="30" value={f.fuse} onChange={(e) => set({ fuse: Number(e.target.value) })} /></label>
        <label>أقل عداد (ثانية)<input type="number" min="4" max="20" value={f.fuseMin} onChange={(e) => set({ fuseMin: Number(e.target.value) })} /></label>
        <label>العداد بيقل كل جولة (ثانية)<input type="number" min="0" max="5" value={f.fuseStep} onChange={(e) => set({ fuseStep: Number(e.target.value) })} /></label>
        <label>انتظار الرمي (ثانية)<input type="number" min="1" max="5" step="0.5" value={f.throwCd} onChange={(e) => set({ throwCd: Number(e.target.value) })} /></label>
        <label>أقصى عدد لاعبين<select value={f.maxPlayers} onChange={(e) => set({ maxPlayers: Number(e.target.value) })}>{[2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
        <label>صعوبة البوتات<select value={f.ai} onChange={(e) => set({ ai: e.target.value })}><option value="easy">سهلة</option><option value="normal">عادية</option><option value="hard">صعبة</option></select></label>
        <label>قدرة جديدة كل (ثانية)<input type="number" min="3" max="20" value={f.power.every} onChange={(e) => deep('power', 'every', Number(e.target.value))} /></label>
      </div>
      <div className="gca-toggles">
        <label><input type="checkbox" checked={f.power.speed} onChange={(e) => deep('power', 'speed', e.target.checked)} /> ⚡ سرعة</label>
        <label><input type="checkbox" checked={f.power.shield} onChange={(e) => deep('power', 'shield', e.target.checked)} /> 🛡 درع</label>
      </div>
      <div className="gca-toggles">
        <label><input type="checkbox" checked={f.modes.solo} onChange={(e) => deep('modes', 'solo', e.target.checked)} /> ضد البوتات</label>
        <label><input type="checkbox" checked={f.modes.online} onChange={(e) => deep('modes', 'online', e.target.checked)} /> أونلاين</label>
      </div>
      <div className="gca-toggles">
        <button type="button" className="gca-save" disabled={busy || !dirty} onClick={save}>حفظ إعدادات اللعبة</button>
        <button type="button" disabled={busy} onClick={() => setF(d.defaults)}>رجّع الافتراضي</button>
      </div>
      <h4>الماتشات الشغالة ({d.matches} في الذاكرة)</h4>
      {d.live.length ? (
        <ul className="gca-log">{d.live.map((c) => <li key={c.room}><span dir="ltr">{c.room}</span> · {c.host} · {c.players} لاعب{c.fill ? ' + بوتات' : ''} · {c.status === 'live' ? 'شغال' : 'مستني'} <button type="button" onClick={() => cancel(c.room)}>إلغاء</button></li>)}</ul>
      ) : <p className="muted">مفيش</p>}
      <h4>آخر ٧ أيام</h4>
      {d.stats.length ? (
        <ul className="gca-log">{d.stats.map((s) => <li key={s.day}><span dir="ltr">{s.day}</span>: {fmt(s.online)} أونلاين · {fmt(s.solo)} ضد البوتات · {fmt(s.draws)} تعادل · {fmt(s.players)} لاعب</li>)}</ul>
      ) : <p className="muted">لسه محدش لعب</p>}
    </div>
  )
}
