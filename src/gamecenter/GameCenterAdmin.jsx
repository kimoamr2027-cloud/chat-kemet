// 🎮 لوحة إدارة مركز الألعاب: تشغيل/إيقاف، صيانة، ترتيب، اسم، صورة، تصنيف، إصدار + إحصائيات النهارده والأخطاء
import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { GC_CATEGORIES, GC_GAMES, iconUrl } from './registry.js'
import { gcAdmin, gcSave } from './api.js'
import { GameDock } from './GameCenter.jsx'
import './gamecenter.css'

const fmt = (n) => Number(n || 0).toLocaleString('en-US')
const err = (e) => e?.response?.message || 'حصلت مشكلة، جرب تاني'

function Row({ g, cfg, st, onSaved, showToast, onPreview }) {
  const c = cfg || {}
  const [f, setF] = useState(() => ({
    on: !!c.on, maint: !!c.maint, order: c.order ?? g.order,
    ar: c.name?.ar || '', en: c.name?.en || '', icon: c.icon || '', cat: c.cat || '', ver: c.ver || '',
  }))
  const [busy, setBusy] = useState(false)
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const save = (patch) => {
    const n = { ...f, ...patch }
    setF(n); setBusy(true)
    gcSave({ id: g.id, on: n.on, maint: n.maint, order: Number(n.order) || 0, name: { ar: n.ar, en: n.en }, icon: n.icon, cat: n.cat, ver: n.ver })
      .then(() => { showToast?.('اتحفظ ✅'); onSaved() })
      .catch((e) => showToast?.(err(e)))
      .finally(() => setBusy(false))
  }
  const vers = Object.keys(g.versions)
  // إعدادات خاصة باللعبة (لو اللعبة عندها) بتتحمّل لما الأدمن يفتحها بس
  const [more, setMore] = useState(false)
  const Extra = useMemo(() => (g.admin ? lazy(g.admin) : null), [g])
  return (
    <div className="gca-row">
      <div className="gca-top">
        <img src={iconUrl(f.icon || g.icon)} alt="" />
        <div>
          <b>{f.ar || g.name.ar}</b> <small dir="ltr">{g.id}</small>
          <div className="gca-state">
            {f.maint ? <span className="gc-badge maint">صيانة</span> : f.on ? <span className="gca-on">شغالة للكل</span> : <span className="gc-badge prev">معاينة (للأدمن بس)</span>}
          </div>
        </div>
      </div>
      <div className="gca-toggles">
        <label><input type="checkbox" checked={f.on} disabled={busy} onChange={(e) => save({ on: e.target.checked })} /> شغالة</label>
        <label><input type="checkbox" checked={f.maint} disabled={busy} onChange={(e) => save({ maint: e.target.checked })} /> وضع الصيانة</label>
        <button type="button" onClick={() => onPreview(g, f)}>▶ معاينة</button>
      </div>
      <div className="gca-fields">
        <label>الترتيب<input type="number" min="0" max="9999" value={f.order} onChange={(e) => set('order', e.target.value)} /></label>
        <label>الاسم عربي<input value={f.ar} placeholder={g.name.ar} maxLength={40} onChange={(e) => set('ar', e.target.value)} /></label>
        <label>الاسم إنجليزي<input dir="ltr" value={f.en} placeholder={g.name.en} maxLength={40} onChange={(e) => set('en', e.target.value)} /></label>
        <label>الصورة<input dir="ltr" value={f.icon} placeholder={g.icon} onChange={(e) => set('icon', e.target.value)} /></label>
        <label>التصنيف
          <select value={f.cat} onChange={(e) => set('cat', e.target.value)}>
            <option value="">الافتراضي ({g.cat})</option>
            {GC_CATEGORIES.filter((x) => x.id !== 'all').map((x) => <option key={x.id} value={x.id}>{x.ar}</option>)}
          </select>
        </label>
        <label>الإصدار
          <select value={f.ver} onChange={(e) => set('ver', e.target.value)}>
            <option value="">الأحدث ({g.latest})</option>
            {vers.map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </label>
      </div>
      <button type="button" className="gca-save" disabled={busy} onClick={() => save({})}>حفظ</button>
      {st && (g.luck ? (
        <p className="gca-stats">النهارده: {fmt(st.plays)} لفة · {fmt(st.players)} لاعب · اتراهن {fmt(st.bet)} · اتكسب {fmt(st.win)}{st.bet ? ` · رجع للاعبين ${Math.round((st.win / st.bet) * 100)}٪` : ''}</p>
      ) : <p className="gca-stats">النهارده: {fmt(st.plays)} جولة · {fmt(st.players)} لاعب</p>)}
      {Extra && (
        <>
          <button type="button" className="gca-more" aria-expanded={more} onClick={() => setMore((v) => !v)}>⚙️ إعدادات اللعبة {more ? '▴' : '▾'}</button>
          {more && <Suspense fallback={<p className="muted">بنحمّل…</p>}><Extra showToast={showToast} /></Suspense>}
        </>
      )}
    </div>
  )
}

export function GameCenterAdmin({ showToast }) {
  const [d, setD] = useState(null)
  const [preview, setPreview] = useState(null)
  const load = () => gcAdmin().then(setD).catch((e) => showToast?.(err(e)))
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!d) return <p className="muted">بنحمّل…</p>
  const openPreview = (g, f) => setPreview({ ...g, ver: f.ver && g.versions[f.ver] ? f.ver : g.latest, name: { ar: f.ar || g.name.ar, en: f.en || g.name.en }, icon: f.icon || g.icon, preview: !f.on })
  return (
    <div className="gca">
      <p className="muted">أي لعبة جديدة بتبدأ «معاينة»: الأدمن بس يشوفها ويجربها جوه الروم. لما تتأكد منها علّم «شغالة». وضع الصيانة بيقفل اللعب من السيرفر كمان.</p>
      {GC_GAMES.map((g) => (
        <Row key={g.id} g={g} cfg={d.games[g.id]} st={d.stats?.[g.id]} onSaved={load} showToast={showToast} onPreview={openPreview} />
      ))}
      <h3>سجل التغييرات</h3>
      {d.log?.length ? (
        <ul className="gca-log">{d.log.slice(0, 20).map((l, i) => <li key={i}><small dir="ltr">{l.t?.slice(0, 16).replace('T', ' ')}</small> {l.name} · {l.id}: <span dir="ltr">{l.diff}</span></li>)}</ul>
      ) : <p className="muted">مفيش تغييرات لسه</p>}
      <h3>آخر الأخطاء</h3>
      {d.errors?.length ? (
        <ul className="gca-log">{d.errors.map((x, i) => <li key={i}><small dir="ltr">{x.t?.slice(0, 16).replace('T', ' ')} · {x.id}@{x.ver}</small> <code dir="ltr">{x.msg}</code></li>)}</ul>
      ) : <p className="muted">مفيش أخطاء 👌</p>}
      {preview && <GameDock game={preview} onClose={() => setPreview(null)} />}
    </div>
  )
}
