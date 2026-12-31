// 🎁 لوحة الأدمن: الترحيب والمكافآت
// الأدمن بيحدد محتوى صندوق الترحيب (قطع لأيام — مفيش كوينز) وحصة كل مشرف في اليوم
import { useEffect, useState } from 'react'
import { pb } from '../../pb/client.js'
import { useRooms } from '../../rooms.js'
import { ago } from '../../notifs.js'
import { ar } from '../../utils.js'
import TracksAdmin from './TracksAdmin.jsx'
import './welcome.css'
import { fmtC } from '../../cu.js'
import CoinInput from '../CoinInput.jsx'

// 🪙 مستوى الكوينز المجانية (الترحيب + هدايا التسجيل + مكافآت الألعاب + الغرفة الصوتية) — الأرقام بالداخلي، والعرض ×٣٠
const FREE = [['full', 'زي ما هي', 1], ['half', 'النص', 0.5], ['quarter', 'الربع', 0.25]]
const DAILY7 = [50, 50, 75, 75, 100, 100, 250]
const FREE_ROWS = [['هدية الترحيب', 300], ['هدايا التسجيل (٧ أيام)', DAILY7], ['مكافأة الفوز في لعبة', 30], ['أقصى مكافآت ألعاب في اليوم', 150], ['نص ساعة في الغرفة الصوتية', 50]]
const scl = (n, m) => Math.max(1, Math.round(n * m))
function FreeCoinsCard({ showToast }) {
  const [lv, setLv] = useState(null)
  const [pick, setPick] = useState(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { pb.send('/api/kemet/free', { method: 'GET' }).then((r) => { setLv(r.level); setPick(r.level) }).catch(() => setLv('full')) }, [])
  if (!lv) return null
  const save = async () => {
    setBusy(true)
    try { const r = await pb.send('/api/kemet/free', { method: 'POST', body: { level: pick } }); setLv(r.level); showToast?.('✓ اتحفظ — بيتطبق على الكوينز الجاية بس') } catch (e) { showToast?.(err(e)) }
    setBusy(false)
  }
  return (
    <section className="wa-card wa-free">
      <h3>🪙 الكوينز المجانية</h3>
      <p className="wa-hint">الكوينز اللي العضو بياخدها ببلاش. لو قلّلتها، الناس هتشحن أكتر. الأرصدة الموجودة والشحن والأسعار مش هيتغيروا.</p>
      <div className="wa-free-pick" role="radiogroup" aria-label="مستوى الكوينز المجانية">
        {FREE.map(([k, t]) => <button key={k} type="button" role="radio" aria-checked={pick === k} className={`pill-btn ${pick === k ? 'pill-gold' : ''}`} onClick={() => setPick(k)}>{t}{lv === k ? ' ✓' : ''}</button>)}
      </div>
      <table className="wa-free-tbl">
        <thead><tr><th /> {FREE.map(([k, t]) => <th key={k} className={pick === k ? 'on' : ''}>{t}</th>)}</tr></thead>
        <tbody>{FREE_ROWS.map(([t, n]) => <tr key={t}><td>{t}</td>{FREE.map(([k, , m]) => <td key={k} className={pick === k ? 'on' : ''}>{fmtC(Array.isArray(n) ? n.reduce((a, x) => a + scl(x, m), 0) : scl(n, m))}</td>)}</tr>)}</tbody>
      </table>
      <button type="button" className="btn btn-primary" disabled={busy || pick === lv} onClick={save}>{pick === lv ? 'ده المستوى الحالي' : '💾 حفظ'}</button>
    </section>
  )
}

// 🎁 هدية كل يوم بعد الـ٧ أيام: المالك بيحدد رقمها (٠ = مقفولة، والهدية بتقف بعد ٧ أيام زي الأول)
function DailyAfterCard({ showToast }) {
  const [cur, setCur] = useState(null)
  const [n, setN] = useState(0)
  const [busy, setBusy] = useState(false)
  useEffect(() => { pb.send('/api/kemet/free', { method: 'GET' }).then((r) => { setCur(r.after || 0); setN(r.after || 0) }).catch(() => setCur(0)) }, [])
  if (cur === null) return null
  const save = async () => {
    setBusy(true)
    try { const r = await pb.send('/api/kemet/free/daily', { method: 'POST', body: { n } }); setCur(r.after); setN(r.after); showToast?.(r.after ? `✓ اتحفظ — كل عضو عدّى ٧ أيام هياخد ${fmtC(r.after)} كوين كل يوم` : '✓ اتقفلت — الهدية بتقف بعد ٧ أيام') } catch (e) { showToast?.(e?.response?.message || 'حصلت مشكلة') }
    setBusy(false)
  }
  return (
    <section className="wa-card">
      <h3>🎁 هدية كل يوم</h3>
      <p className="wa-hint">بعد هدايا التسجيل (أول ٧ أيام)، العضو ياخد الرقم ده كل يوم. كوينز مجانية، مابتعملش أرباح للمضيفين. اكتب ٠ علشان تقفلها.</p>
      <label className="wa-row">كام كوين كل يوم
        <CoinInput value={n} min={0} max={5000} onChange={setN} />
      </label>
      <p className="wa-hint">{cur ? `دلوقتي: ${fmtC(cur)} كوين كل يوم` : 'دلوقتي: مقفولة'}</p>
      <button type="button" className="btn btn-primary" disabled={busy || n === cur} onClick={save}>{n === cur ? 'ده الرقم الحالي' : '💾 حفظ'}</button>
    </section>
  )
}

const KINDS = [['frame', 'إطار'], ['entry', 'دخلة'], ['bubble', 'فقاعة'], ['wave', 'موجة'], ['theme', 'ثيم']]
const KN = Object.fromEntries(KINDS)
const err = (e) => e?.response?.message || e?.message || 'حصلت مشكلة'

export default function WelcomeAdmin({ showToast }) {
  const { rooms } = useRooms()
  const [d, setD] = useState(null)
  const [cfg, setCfg] = useState(null)
  const [busy, setBusy] = useState(false)
  const [newUid, setNewUid] = useState('')
  const load = () => pb.send('/api/kemet/rewards/admin', { method: 'GET' })
    .then((r) => { setD(r); setCfg(r.config) }).catch((e) => showToast?.(err(e)))
  useEffect(() => { load() }, [])
  if (!d || !cfg) return <p className="empty">بيحمّل...</p>

  const cat = d.catalog || {}
  const setBox = (p) => setCfg((c) => ({ ...c, box: { ...c.box, ...p } }))
  const setQ = (uid, n) => setCfg((c) => ({ ...c, quotas: { ...c.quotas, [uid]: n } }))
  const people = [...d.staff]
  for (const uid in cfg.quotas) if (!people.some((p) => p.uid === uid)) people.push({ uid, name: '', role: '' })
  const stat = Object.fromEntries((d.stats || []).map((s) => [s.by, s]))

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
      <FreeCoinsCard showToast={showToast} />
      <DailyAfterCard showToast={showToast} />
      <section className="wa-card">
        <h3>🎁 صندوق الترحيب</h3>
        <p className="wa-hint">المشرف بيهديه للعضو الجديد مرة واحدة بس. جواه قطع لأيام — مفيش كوينز.</p>
        <label className="wa-row">
          <input type="checkbox" checked={!!cfg.box.on} onChange={(e) => setBox({ on: e.target.checked })} />
          <span>الصندوق شغال</span>
        </label>
        <label className="wa-row">
          <input type="checkbox" checked={!!cfg.box.auto} onChange={(e) => setBox({ auto: e.target.checked })} />
          <span>يوصل لوحده للعضو الجديد</span>
        </label>
        <label className="wa-row">
          <span>يتهادى للأعضاء اللي عمر حسابهم لحد</span>
          <input type="number" min="1" max="30" value={cfg.box.newDays} onChange={(e) => setBox({ newDays: +e.target.value })} />
          <span>يوم</span>
        </label>
        <ItemsEditor cat={cat} items={cfg.box.items} onChange={(items) => setBox({ items })} showToast={showToast} empty="الصندوق فاضي — ضيف قطعة علشان المشرفين يقدروا يهدوه." />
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

      <section className="wa-card">
        <h3>🔥 أيام الدخول ورا بعض</h3>
        <p className="wa-hint">العضو اللي يفتح التطبيق كام يوم ورا بعض ياخد القطع دي. بعد آخر خطوة بتبدأ من الأول.</p>
        <label className="wa-row"><input type="checkbox" checked={!!cfg.streak.on} onChange={(e) => setCfg({ ...cfg, streak: { ...cfg.streak, on: e.target.checked } })} /><span>شغالة</span></label>
        <StepsEditor cat={cat} steps={cfg.streak.steps} unit="يوم" lo={1} hi={60} onChange={(steps) => setCfg((c) => ({ ...c, streak: { ...c.streak, steps } }))} showToast={showToast} />
      </section>

      <section className="wa-card">
        <h3>⭐ مكافآت المستوى</h3>
        <p className="wa-hint">لما العضو يوصل للمستوى ده ياخد القطع مرة واحدة.</p>
        <label className="wa-row"><input type="checkbox" checked={!!cfg.levels.on} onChange={(e) => setCfg({ ...cfg, levels: { ...cfg.levels, on: e.target.checked } })} /><span>شغالة</span></label>
        <StepsEditor cat={cat} steps={cfg.levels.steps} unit="مستوى" lo={2} hi={99} onChange={(steps) => setCfg((c) => ({ ...c, levels: { ...c.levels, steps } }))} showToast={showToast} />
      </section>

      <TracksAdmin showToast={showToast} />

      {[['wealth', '💰 مكافآت مستوى الثروة', 'مستوى الثروة بيزيد بالكوينز اللي العضو بيصرفها.'], ['charm', '✨ مكافآت مستوى السحر', 'مستوى السحر بيزيد بالهدايا اللي بتوصل للعضو.']].map(([k, title, hint]) => cfg[k] && (
        <section className="wa-card" key={k}>
          <h3>{title}</h3>
          <p className="wa-hint">{hint} لما يوصل للمستوى ده ياخد القطع مرة واحدة (قطع بس، من غير كوينز).</p>
          <label className="wa-row"><input type="checkbox" checked={!!cfg[k].on} onChange={(e) => setCfg((c) => ({ ...c, [k]: { ...c[k], on: e.target.checked } }))} /><span>شغالة</span></label>
          <StepsEditor cat={cat} steps={cfg[k].steps} unit="مستوى" lo={2} hi={150} onChange={(steps) => setCfg((c) => ({ ...c, [k]: { ...c[k], steps } }))} showToast={showToast} />
        </section>
      ))}

      <section className="wa-card">
        <h3>🎡 لفّة اليوم المجانية</h3>
        <p className="wa-hint">لفّة مجانية كل يوم، وكل خانة فيها قطعة لأيام. «الفرصة» = قد إيه الخانة دي بتطلع (رقم أكبر = بتطلع أكتر).</p>
        <label className="wa-row"><input type="checkbox" checked={!!cfg.wheel.on} onChange={(e) => setCfg({ ...cfg, wheel: { ...cfg.wheel, on: e.target.checked } })} /><span>شغالة</span></label>
        <ItemsEditor cat={cat} items={cfg.wheel.slots} weight onChange={(slots) => setCfg((c) => ({ ...c, wheel: { ...c.wheel, slots } }))} showToast={showToast} empty="العجلة فاضية — ضيف خانتين على الأقل." />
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

// قايمة قطع (نوع + قطعة + أيام) — ومع العجلة كمان «الفرصة»
function ItemsEditor({ cat, items, onChange, showToast, empty, weight = false }) {
  const [add, setAdd] = useState({ kind: 'frame', id: '', days: 3 })
  const nameOf = (it) => (cat[it.kind] || []).find((x) => x.id === it.id)?.name || it.id
  const set = (i, p) => onChange(items.map((x, j) => (j === i ? { ...x, ...p } : x)))
  const addItem = () => {
    const id = add.id || cat[add.kind]?.[0]?.id
    if (!id) return
    if (items.length >= 8) return showToast?.('أقصى حاجة ٨ قطع')
    onChange([...items.filter((x) => x.kind !== add.kind || x.id !== id), { kind: add.kind, id, days: add.days, ...(weight ? { w: 10 } : {}) }])
  }
  return (
    <>
      <div className="wa-items">
        {!items.length && <p className="wa-hint">{empty}</p>}
        {items.map((it, i) => (
          <div key={it.kind + it.id} className="wa-item">
            <b>{KN[it.kind]}</b><span>«{nameOf(it)}»</span>
            <input type="number" min="1" max="30" value={it.days} aria-label="عدد الأيام" onChange={(e) => set(i, { days: +e.target.value })} />
            <small>يوم</small>
            {weight && <><input type="number" min="1" max="100" value={it.w || 10} aria-label="الفرصة" onChange={(e) => set(i, { w: +e.target.value })} /><small>فرصة</small></>}
            <button type="button" className="pill-btn" onClick={() => onChange(items.filter((_, j) => j !== i))}>شيل</button>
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
    </>
  )
}

// خطوات (يوم ٣ / ٧ / ١٤ أو مستوى ٥ / ١٠ / ٢٠) وكل خطوة ليها قطعها
function StepsEditor({ cat, steps, unit, lo, hi, onChange, showToast }) {
  const set = (i, p) => onChange(steps.map((x, j) => (j === i ? { ...x, ...p } : x)))
  const last = steps.length ? steps[steps.length - 1].at : 0
  return (
    <div className="wa-steps">
      {steps.map((st, i) => (
        <div key={i} className="wa-step">
          <div className="wa-row">
            <b>{unit}</b>
            <input type="number" min={lo} max={hi} value={st.at} aria-label={unit} onChange={(e) => set(i, { at: +e.target.value })} />
            <button type="button" className="pill-btn" onClick={() => onChange(steps.filter((_, j) => j !== i))}>شيل الخطوة</button>
          </div>
          <ItemsEditor cat={cat} items={st.items} onChange={(items) => set(i, { items })} showToast={showToast} empty="مفيش قطع — الخطوة دي مش هتدي حاجة." />
        </div>
      ))}
      {steps.length < 6 && <button type="button" className="pill-btn" onClick={() => onChange([...steps, { at: Math.min(hi, Math.max(lo, last + 1)), items: [] }])}>+ خطوة جديدة</button>}
    </div>
  )
}
