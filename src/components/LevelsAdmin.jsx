// ⭐ إعدادات المستويات: نقط كل نشاط + الحد اليومي + الإحصائيات + سجل التعديلات والاسترجاع
// منحنى المستويات ثابت (علشان مستوى أي عضو مايتغيرش فجأة). كل التحقق على السيرفر (levellib.js)
import { useEffect, useState } from 'react'
import { pb } from '../pb/client.js'
import './game-economy-admin.css'
import { cv, inC } from '../cu.js'

const API = '/api/kemet/admin/levels'
const num = (v) => Number(v || 0).toLocaleString('ar-EG')
const err = (e) => e?.response?.message || 'حصل خطأ، جرّب تاني'
const when = (s) => s ? new Date(String(s).replace(' ', 'T')).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', dateStyle: 'short', timeStyle: 'short' }) : ''
const KEYS = ['on', 'voice', 'chat', 'dayCap', 'giftSent', 'giftGot']
const NAMES = { on: 'تشغيل النقط', voice: 'نقط دقيقة الصوت', chat: 'نقط رسالة الدردشة', dayCap: 'الحد اليومي', giftSent: 'كل كام كوين مبعوتة = نقطة', giftGot: 'كل كام كوين مستلمة = نقطة' }
// giftSent/giftGot = كام كوين لكل نقطة → بوحدة العرض (cu.js)
const COINK = ['giftSent', 'giftGot']
const pick = (c) => Object.fromEntries(KEYS.map((k) => [k, COINK.includes(k) ? cv(c[k]) : c[k]]))
const body = (f) => Object.fromEntries(KEYS.map((k) => [k, k === 'on' ? !!f[k] : COINK.includes(k) ? Math.max(1, inC(f[k])) : +f[k]]))

export default function LevelsAdmin({ showToast }) {
  const [d, setD] = useState(null)
  const [f, setF] = useState(null)
  const [busy, setBusy] = useState(false)
  const [q, setQ] = useState('')
  const [who, setWho] = useState(null)
  const [error, setError] = useState('')
  const load = () => pb.send(API, { requestKey: null }).then((r) => { setD(r); setF(pick(r.cfg)); setError('') }).catch((e) => setError(err(e)))
  useEffect(() => { load() }, [])
  if (error) return <p role="alert">{error} <button type="button" className="pill-btn" onClick={load}>جرّب تاني</button></p>
  if (!d || !f) return <p role="status">بيحمّل…</p>
  const changed = JSON.stringify(body(f)) !== JSON.stringify(body(pick(d.cfg)))
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))
  async function send(extra, msg) {
    if (!window.confirm(msg)) return
    setBusy(true)
    try { await pb.send(API, { method: 'POST', body: { rev: d.cfg.rev, ...extra } }); showToast?.('اتحفظ ✓'); await load() } catch (e) { showToast?.(err(e)) } finally { setBusy(false) }
  }
  async function find() {
    try { setWho(await pb.send(API + '/user?q=' + encodeURIComponent(q.trim()), { requestKey: null })) } catch (e) { showToast?.(err(e)) }
  }
  const field = (k, min, max) => (
    <label key={k}>{NAMES[k]} <input className="input" type="number" value={f[k]} min={min} max={max} onChange={(e) => set(k, e.target.value)} /></label>
  )
  const s = d.stats
  return (
    <section className="card game-economy-form gems-admin" aria-label="المستويات">
      <h2>⭐ المستويات</h2>
      <p className="muted">النسخة الحالية: <b>{num(d.cfg.rev)}</b>{d.edit ? '' : ' · مشاهدة بس'}. التعديل بيتطبق على النقط الجديدة بس، ومستوى أي عضو حالي مابيتغيرش. المستويات مالهاش أي علاقة بالكوينز.</p>

      <fieldset>
        <legend>📊 الإحصائيات</legend>
        <dl className="gems-kpi">
          <div><dt>نشطين النهارده</dt><dd>{num(s.today.active)}</dd></div>
          <div><dt>وصلوا للحد النهارده</dt><dd>{num(s.today.capped)}</dd></div>
          <div><dt>نقط النهارده (صوت ودردشة)</dt><dd>{num(s.today.xp)}</dd></div>
        </dl>
        <table className="game-economy-table">
          <thead><tr><th>المستوى</th><th>عدد الأعضاء</th></tr></thead>
          <tbody>{s.dist.map((x) => <tr key={x.label}><th dir="ltr">{x.label}</th><td>{num(x.n)}</td></tr>)}</tbody>
        </table>
        <details>
          <summary>أعلى ٢٠ عضو</summary>
          <table className="game-economy-table">
            <tbody>{s.top.map((x, i) => <tr key={x.id}><th>{num(i + 1)}. {x.name || x.id}</th><td dir="ltr">Lv {x.lv}</td><td>{num(x.xp)}</td></tr>)}</tbody>
          </table>
        </details>
      </fieldset>

      <fieldset>
        <legend>👤 مستوى عضو</legend>
        <label>ID العضو <input className="input" dir="ltr" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <button type="button" className="pill-btn" disabled={!q.trim()} onClick={find}>اعرض</button>
        {who && <p>{who.name}: <b dir="ltr">Lv {who.lv}</b> · {num(who.xp)} نقطة (المستوى الجاي عند {num(who.next)}) · النهارده {num(who.today)} من {num(who.cap)}</p>}
      </fieldset>

      <fieldset disabled={!d.edit || busy}>
        <legend>🎚 النقط</legend>
        <label>{NAMES.on} <input type="checkbox" checked={!!f.on} onChange={(e) => set('on', e.target.checked)} /></label>
        {field('voice', d.hard.voice[0], d.hard.voice[1])}
        {field('chat', d.hard.chat[0], d.hard.chat[1])}
        {field('dayCap', d.hard.dayCap[0], d.hard.dayCap[1])}
        {field('giftSent', cv(d.hard.giftSent[0]), cv(d.hard.giftSent[1]))}
        {field('giftGot', cv(d.hard.giftGot[0]), cv(d.hard.giftGot[1]))}
        <small className="muted">الحد اليومي على نقط الصوت والدردشة بس. نقط الهدايا من غير حد. الأدمن مابياخدش نقط على الهدايا اللي بيبعتها.</small>
      </fieldset>

      {d.edit && (
        <div className="row">
          <button type="button" className="pill-btn gold" disabled={!changed || busy} onClick={() => send(body(f), 'حفظ إعدادات المستويات؟')}>حفظ</button>
          <button type="button" className="pill-btn" disabled={!changed || busy} onClick={() => setF(pick(d.cfg))}>تراجع</button>
          <button type="button" className="pill-btn" disabled={busy} onClick={() => setF(pick(d.def))}>الإعدادات الأصلية</button>
        </div>
      )}

      <fieldset>
        <legend>🕘 النسخ القديمة</legend>
        {!d.history.length && <p className="muted">لسه مفيش تعديلات</p>}
        {d.history.map((h) => (
          <div key={h.rev} className="row" style={{ justifyContent: 'space-between' }}>
            <span>نسخة {num(h.rev)} · {when(h.at)} · {h.by}</span>
            {d.edit && <button type="button" className="pill-btn" disabled={busy} onClick={() => send({ restore: h.rev }, `ترجع لإعدادات النسخة ${h.rev}؟`)}>استرجاع</button>}
          </div>
        ))}
      </fieldset>

      <fieldset>
        <legend>📝 سجل التعديلات</legend>
        {!d.changes.length && <p className="muted">مفيش</p>}
        {d.changes.map((c) => (
          <details key={c.id}>
            <summary>{when(c.at)} · {c.by} · {c.action} → نسخة {num(c.rev)}</summary>
            <ul>{c.changed.map((k) => <li key={k}>{NAMES[k] || k}: <span dir="ltr">{JSON.stringify(c.previous?.[k])} → {JSON.stringify(c.current?.[k])}</span></li>)}</ul>
          </details>
        ))}
      </fieldset>
    </section>
  )
}
