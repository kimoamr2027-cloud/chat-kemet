// 🎲 إعدادات ملك النرد: مدة التوقع، قيم الرهان، رصيد البداية. نقط ترفيهية مجانية بس، ومفيش أي تحكم في النتيجة
import { useEffect, useState } from 'react'
import { pb } from '../pb/client.js'
import './game-economy-admin.css'

const API = '/api/kemet/admin/dice'
const num = (v) => Number(v || 0).toLocaleString('ar-EG')
const err = (e) => e?.response?.message || 'حصل خطأ، جرّب تاني'
const when = (s) => { try { return new Date(String(s).replace(' ', 'T')).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' }) } catch { return '' } }
const NAMES = { on: 'اللعبة شغالة', openSec: 'وقت التوقع', chips: 'قيم الرهان', start: 'رصيد البداية' }

export default function DiceAdmin({ showToast }) {
  const [d, setD] = useState(null)
  const [f, setF] = useState(null)
  const [busy, setBusy] = useState(false)
  const load = () => pb.send(API, { requestKey: null }).then((x) => { setD(x); setF({ ...x.cfg, chipsText: x.cfg.chips.join('، ') }) }).catch((e) => showToast?.(err(e)))
  useEffect(() => { load() }, [])
  if (!d || !f) return <p role="status">بيحمّل…</p>
  const chips = String(f.chipsText).split(/[،,\s]+/).filter(Boolean).map((x) => Number(String(x).replace(/[٠-٩]/g, (c) => '٠١٢٣٤٥٦٧٨٩'.indexOf(c))))
  async function send(body, msg) {
    if (msg && !window.confirm(msg)) return
    setBusy(true)
    try { await pb.send(API, { method: 'POST', body: { rev: d.cfg.rev, ...body } }); showToast?.('اتحفظ ✓'); await load() } catch (e) { showToast?.(err(e)) } finally { setBusy(false) }
  }
  const save = () => send({ on: f.on, openSec: Number(f.openSec), start: Number(f.start), chips })
  const dis = !d.edit || busy
  return (
    <section className="card game-economy-form gems-admin dice-admin" aria-label="ملك النرد">
      <h2>🎲 ملك النرد</h2>
      <p className="muted">النقط هنا ترفيهية ومجانية على جهاز اللاعب، ومالهاش أي علاقة بالكوينز. النرد عشوائي وعادل دايماً، ومفيش أي إعداد بيغيّر النتيجة. والمكاسب (×٢، ×٧٠...) ثابتة.</p>
      {!d.edit && <p className="muted">انت بتشوف بس. التعديل للأدمن أو المالك.</p>}
      <fieldset disabled={dis}>
        <label className="check"><input type="checkbox" checked={!!f.on} onChange={(e) => setF({ ...f, on: e.target.checked })} /> اللعبة شغالة للأعضاء</label>
        <label><span>وقت التوقع في كل جولة (ثانية، من <bdi>{num(d.hard.openSec[0])}</bdi> لـ <bdi>{num(d.hard.openSec[1])}</bdi>)</span>
          <input className="input" type="number" inputMode="numeric" min={d.hard.openSec[0]} max={d.hard.openSec[1]} value={f.openSec} onChange={(e) => setF({ ...f, openSec: e.target.value })} />
        </label>
        <label><span>قيم الرهان (من ٢ لـ ٦ قيم، بينهم فاصلة، كل قيمة من <bdi>{num(d.chip[0])}</bdi> لـ <bdi>{num(d.chip[1])}</bdi>)</span>
          <input className="input" dir="ltr" value={f.chipsText} onChange={(e) => setF({ ...f, chipsText: e.target.value })} />
        </label>
        <label><span>الرصيد اللي اللاعب بيبدأ بيه (من <bdi>{num(d.hard.start[0])}</bdi> لـ <bdi>{num(d.hard.start[1])}</bdi>)</span>
          <input className="input" type="number" inputMode="numeric" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} />
        </label>
        <p className="muted">الرصيد الجديد بيتطبق على اللاعب الجديد، أو لما حد يدوس «إعادة ضبط الرصيد».</p>
        <div className="mod-tools">
          <button type="button" className="pill-btn pill-gold" onClick={save}>💾 احفظ</button>
          <button type="button" className="pill-btn" onClick={() => send({ restore: true }, 'ترجّع الإعدادات الأصلية؟')}>الإعدادات الأصلية</button>
        </div>
      </fieldset>
      <h3>سجل التعديلات</h3>
      {!d.changes.length && <p className="muted">مفيش تعديلات لسه</p>}
      <ul className="gems-log">
        {d.changes.map((c) => <li key={c.id}>{c.action} · {c.by} · {when(c.at)}{c.changed.length ? ` · ${c.changed.map((k) => NAMES[k] || k).join('، ')}` : ''}</li>)}
      </ul>
    </section>
  )
}
