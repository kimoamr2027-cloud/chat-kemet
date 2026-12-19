// 🎁 لوحة الأدمن: الترحيب والمكافآت
// الأدمن بيحدد محتوى صندوق الترحيب (قطع لأيام — مفيش كوينز) وحصة كل مشرف في اليوم
import { useEffect, useState } from 'react'
import { pb } from '../../pb/client.js'
import { useRooms } from '../../rooms.js'
import { ago } from '../../notifs.js'
import { ar } from '../../utils.js'
import './welcome.css'

const KINDS = [['frame', 'إطار'], ['entry', 'دخلة'], ['bubble', 'فقاعة'], ['wave', 'موجة'], ['theme', 'ثيم']]
const KN = Object.fromEntries(KINDS)
const err = (e) => e?.response?.message || e?.message || 'حصلت مشكلة'

export default function WelcomeAdmin({ showToast }) {
  const { rooms } = useRooms()
  const [d, setD] = useState(null)
  const [cfg, setCfg] = useState(null)
  const [busy, setBusy] = useState(false)
  const [add, setAdd] = useState({ kind: 'frame', id: '', days: 3 })
  const [newUid, setNewUid] = useState('')
  const load = () => pb.send('/api/kemet/rewards/admin', { method: 'GET' })
    .then((r) => { setD(r); setCfg(r.config) }).catch((e) => showToast?.(err(e)))
  useEffect(() => { load() }, [])
  if (!d || !cfg) return <p className="empty">بيحمّل...</p>

  const cat = d.catalog || {}
  const nameOf = (it) => (cat[it.kind] || []).find((x) => x.id === it.id)?.name || it.id
  const setBox = (p) => setCfg((c) => ({ ...c, box: { ...c.box, ...p } }))
  const setQ = (uid, n) => setCfg((c) => ({ ...c, quotas: { ...c.quotas, [uid]: n } }))
  const people = [...d.staff]
  for (const uid in cfg.quotas) if (!people.some((p) => p.uid === uid)) people.push({ uid, name: '', role: '' })
  const stat = Object.fromEntries((d.stats || []).map((s) => [s.by, s]))

  const addItem = () => {
    const id = add.id || cat[add.kind]?.[0]?.id
    if (!id) return
    if (cfg.box.items.length >= 8) return showToast?.('أقصى حاجة ٨ قطع في الصندوق')
    setBox({ items: [...cfg.box.items.filter((x) => x.kind !== add.kind || x.id !== id), { kind: add.kind, id, days: add.days }] })
  }
  const save = async () => {
    setBusy(true)
    try {
      const next = await pb.send('/api/kemet/rewards/admin', { method: 'POST', body: cfg })
      setCfg(next); showToast?.('✓ اتحفظت الإعدادات')
      if (next.box.items.length < cfg.box.items.length) showToast?.('في قطعة اتشالت لأنها مش موجودة في الكتالوج')
    } catch (e) { showToast?.(err(e)) }
    setBusy(false)
  }

  return (
    <div className="wa">
      <section className="wa-card">
        <h3>🎁 صندوق الترحيب</h3>
        <p className="wa-hint">المشرف بيهديه للعضو الجديد مرة واحدة بس. جواه قطع لأيام — مفيش كوينز.</p>
        <label className="wa-row">
          <input type="checkbox" checked={!!cfg.box.on} onChange={(e) => setBox({ on: e.target.checked })} />
          <span>الصندوق شغال</span>
        </label>
        <label className="wa-row">
          <span>يتهادى للأعضاء اللي عمر حسابهم لحد</span>
          <input type="number" min="1" max="30" value={cfg.box.newDays} onChange={(e) => setBox({ newDays: +e.target.value })} />
          <span>يوم</span>
        </label>
        <div className="wa-items">
          {!cfg.box.items.length && <p className="wa-hint">الصندوق فاضي — ضيف قطعة علشان المشرفين يقدروا يهدوه.</p>}
          {cfg.box.items.map((it, i) => (
            <div key={it.kind + it.id} className="wa-item">
              <b>{KN[it.kind]}</b><span>«{nameOf(it)}»</span>
              <input type="number" min="1" max="30" value={it.days} aria-label="عدد الأيام"
                onChange={(e) => setBox({ items: cfg.box.items.map((x, j) => (j === i ? { ...x, days: +e.target.value } : x)) })} />
              <small>يوم</small>
              <button type="button" className="pill-btn" onClick={() => setBox({ items: cfg.box.items.filter((_, j) => j !== i) })}>شيل</button>
            </div>
          ))}
        </div>
        <div className="wa-add">
          <select value={add.kind} onChange={(e) => setAdd({ ...add, kind: e.target.value, id: '' })}>
            {KINDS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
          </select>
          <select value={add.id} onChange={(e) => setAdd({ ...add, id: e.target.value })}>
            {(cat[add.kind] || []).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
          <input type="number" min="1" max="30" value={add.days} aria-label="عدد الأيام" onChange={(e) => setAdd({ ...add, days: +e.target.value })} />
          <button type="button" className="pill-btn pill-gold" onClick={addItem}>+ ضيف</button>
        </div>
      </section>

      <section className="wa-card">
        <h3>👮 حصة كل مشرف في اليوم</h3>
        <p className="wa-hint">عدد الصناديق اللي يقدر يهديها كل يوم. صفر = مايقدرش يهدي. الأدمن مالوش حد.</p>
        <div className="wa-table">
          {people.map((p) => {
            const s = stat[p.uid]
            return (
              <div key={p.uid} className="wa-person">
                <span className="wa-pname">{p.name || p.uid}{p.role && <small> · {p.role}</small>}</span>
                <input type="number" min="0" max="100" value={cfg.quotas[p.uid] || 0} aria-label="الحصة" onChange={(e) => setQ(p.uid, +e.target.value)} />
                <small className="wa-st">{s ? `هدى ${ar(s.given)} · النهارده ${ar(s.today)} · لسه نشيطين ${ar(s.active)}` : 'لسه ماهداش'}</small>
              </div>
            )
          })}
        </div>
        <div className="wa-add">
          <input placeholder="رقم عضو (ID) علشان تديله حصة" value={newUid} onChange={(e) => setNewUid(e.target.value.trim())} />
          <button type="button" className="pill-btn" disabled={!newUid} onClick={() => { setQ(newUid, 1); setNewUid('') }}>+ ضيف</button>
        </div>
      </section>

      <section className="wa-card">
        <h3>🌱 الأعضاء الجداد</h3>
        <label className="wa-row">
          <span>شارة «🌱 عضو جديد» تفضل</span>
          <input type="number" min="0" max="30" value={cfg.newBadgeDays} onChange={(e) => setCfg({ ...cfg, newBadgeDays: +e.target.value })} />
          <span>يوم (صفر = من غير شارة)</span>
        </label>
        <label className="wa-row">
          <span>غرفة الترحيب في جولة البداية</span>
          <select value={cfg.welcomeRoom || ''} onChange={(e) => setCfg({ ...cfg, welcomeRoom: e.target.value })}>
            <option value="">من غير</option>
            {(rooms || []).map((r) => <option key={r.id} value={r.id}>{r.name || r.id}</option>)}
          </select>
        </label>
      </section>

      <button type="button" className="btn-primary wa-save" disabled={busy} onClick={save}>{busy ? 'بيحفظ...' : 'احفظ الإعدادات'}</button>

      <section className="wa-card">
        <h3>📜 آخر الصناديق</h3>
        {!d.log.length && <p className="wa-hint">لسه محدش هدى صندوق.</p>}
        {d.log.map((l) => (
          <div key={l.id} className="wa-log">
            <span><b>{l.byName || l.by}</b> هدى <b>{l.uname || l.uid}</b></span>
            <small>{l.opened ? '✓ فتحه' : 'لسه مافتحوش'} · {ago(new Date(String(l.created).replace(' ', 'T')))}</small>
          </div>
        ))}
      </section>
    </div>
  )
}
