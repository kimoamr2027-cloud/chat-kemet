// 💎 لاكي جيمز من لوحة الإدارة: الحدود + الاحتمالات + المضاعفات + الإحصائيات + سجل التعديلات والاسترجاع
// كل الحسبة والتحقق على السيرفر (gemslib.js). هنا عرض وتعديل بس
// الأدوار: مشاهدة (view) / مدير (admin: الحدود) / مدير عام (owner: الاحتمالات والمضاعفات والاسترجاع)
import { useEffect, useState } from 'react'
import { pb } from '../pb/client.js'
import './game-economy-admin.css'
import { fmtC, cv, inC } from '../cu.js'

const API = '/api/kemet/gems/admin'
const num = (v) => Number(v || 0).toLocaleString('ar-EG', { maximumFractionDigits: 2 })
const pct = (v) => num(v) + '٪'
const COINK = ['minBet', 'maxBet', 'chips', 'dayWin', 'freeBet', 'daily', 'taskReward']
const showV = (k, v) => (!COINK.includes(k) || v == null ? v : Array.isArray(v) ? v.map(cv) : cv(v))
const err = (e) => e?.response?.message || 'حصل خطأ، جرّب تاني'
const ROLE = { owner: 'مدير عام', admin: 'مدير', view: 'مشاهدة بس' }
const PERIOD = [['day', 'النهارده'], ['week', 'أسبوع'], ['month', 'شهر'], ['quarter', '٣ شهور']]
const FIELDS = { minBet: 'أقل رهان', maxBet: 'أكبر رهان', chips: 'فئات الرهان', dayPlays: 'لفات اليوم', dayWin: 'حد المكسب اليومي', showOdds: 'عرض الاحتمالات', weights: 'الاحتمالات', pay3: 'مضاعف ٣', pay4: 'مضاعف ٤', pay5: 'مضاعف ٥', maxX: 'أقصى مضاعف', freeOn: 'تشغيل المكافآت', freeSpins: 'لفات مجانية', freeBet: 'رهان اللفة المجانية', daily: 'هدية الدخول', taskPlays: 'لفات المهمة', taskReward: 'جايزة المهمة' }
const when = (s) => s ? new Date(String(s).replace(' ', 'T')).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', dateStyle: 'short', timeStyle: 'short' }) : ''
// أرقام الكوينز (الرهان، الفيش، الحدود، المكافآت) بتظهر للأدمن بوحدة العرض وبترجع داخلي في body (cu.js)
const pick = (c) => ({ minBet: cv(c.minBet), maxBet: cv(c.maxBet), chips: c.chips.map(cv).join(', '), dayPlays: c.dayPlays, dayWin: cv(c.dayWin), showOdds: c.showOdds, weights: c.weights.slice(), pay3: c.pay3.slice(), pay4: c.pay4.slice(), pay5: c.pay5.slice(), maxX: c.maxX, freeOn: !!c.freeOn, freeSpins: c.freeSpins, freeBet: cv(c.freeBet), daily: cv(c.daily), taskPlays: c.taskPlays, taskReward: cv(c.taskReward) })
const body = (f, rev) => ({ rev, minBet: inC(f.minBet), maxBet: inC(f.maxBet), chips: String(f.chips).split(/[,\s،]+/).filter(Boolean).map(inC), dayPlays: +f.dayPlays, dayWin: inC(f.dayWin), showOdds: !!f.showOdds, weights: f.weights.map(Number), pay3: f.pay3.map(Number), pay4: f.pay4.map(Number), pay5: f.pay5.map(Number), maxX: +f.maxX, freeOn: !!f.freeOn, freeSpins: +f.freeSpins, freeBet: inC(f.freeBet), daily: inC(f.daily), taskPlays: +f.taskPlays, taskReward: inC(f.taskReward) })

async function download(path, name) {
  const r = await fetch(pb.baseURL.replace(/\/$/, '') + path, { headers: { Authorization: pb.authStore.token } })
  if (!r.ok) throw new Error('تعذّر التصدير')
  const url = URL.createObjectURL(await r.blob())
  const a = document.createElement('a'); a.href = url; a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export default function GemsAdmin({ showToast }) {
  const [d, setD] = useState(null)
  const [f, setF] = useState(null)
  const [period, setPeriod] = useState('day')
  const [prev, setPrev] = useState(null)
  const [busy, setBusy] = useState(false)
  const [q, setQ] = useState('')
  const [ulog, setUlog] = useState(null)
  const [error, setError] = useState('')
  const load = (p = period) => pb.send(API + '?period=' + p, { requestKey: null }).then((r) => { setD(r); setF(pick(r.cfg)); setPrev(null); setError('') }).catch((e) => setError(err(e)))
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // معاينة الحسبة من السيرفر كل ما الاحتمالات أو المضاعفات تتغير
  const oddsKey = f ? JSON.stringify([f.weights, f.pay3, f.pay4, f.pay5, f.maxX]) : ''
  useEffect(() => {
    if (!f || !d) return
    let live = true
    setPrev(null)
    const t = setTimeout(() => {
      pb.send(API + '/preview', { method: 'POST', body: body(f, d.cfg.rev), requestKey: null }).then((r) => { if (live) setPrev(r) }).catch(() => {})
    }, 400)
    return () => { live = false; clearTimeout(t) }
  }, [oddsKey]) // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <p role="alert">{error} <button type="button" className="pill-btn" onClick={() => load()}>جرّب تاني</button></p>
  if (!d || !f) return <p role="status">بيحمّل…</p>
  const owner = d.role === 'owner', canEdit = owner || d.role === 'admin'
  const s = d.stats
  const sum = f.weights.reduce((a, b) => a + Number(b || 0), 0)
  const changed = JSON.stringify(body(f, 0)) !== JSON.stringify(body(pick(d.cfg), 0))
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const setArr = (k, i, v) => setF((x) => { const a = x[k].slice(); a[i] = v; return { ...x, [k]: a } })

  async function save() {
    if (!window.confirm('حفظ الإعدادات الجديدة؟ هتتطبق على اللفات الجديدة بس')) return
    setBusy(true)
    try { await pb.send(API, { method: 'POST', body: body(f, d.cfg.rev) }); showToast?.('اتحفظ ✓'); await load() } catch (e) { showToast?.(err(e)) } finally { setBusy(false) }
  }
  async function restore(to) {
    if (!window.confirm(`ترجع لإعدادات النسخة ${to}؟`)) return
    setBusy(true)
    try { await pb.send(API + '/restore', { method: 'POST', body: { rev: d.cfg.rev, to } }); showToast?.('اترجعت ✓'); await load() } catch (e) { showToast?.(err(e)) } finally { setBusy(false) }
  }
  async function findUser() {
    try { setUlog(await pb.send(API + '/user?q=' + encodeURIComponent(q.trim()), { requestKey: null })) } catch (e) { showToast?.(err(e)) }
  }

  return (
    <section className="card game-economy-form gems-admin" aria-label="لاكي جيمز">
      <h2>💎 لاكي جيمز</h2>
      <p className="muted">
        صلاحيتك: <b>{ROLE[d.role]}</b> · النسخة الحالية: <b>{num(d.cfg.rev)}</b> ·
        اللعبة {d.enabled ? 'شغالة' : 'متوقفة'} (التشغيل والصيانة من «مركز الألعاب»، ونسبة المكسب {pct(d.pay)} من «مكسب وخسارة الألعاب»)
      </p>
      <p className="muted">الكوينز ترفيهية: المكسب بينزل «كوينز حظ» للألعاب والهدايا بس، ومابيتسحبش ولا يتحوّل. الاحتمالات واحدة لكل اللاعبين، والنتيجة من السيرفر.</p>

      <fieldset>
        <legend>📊 الإحصائيات</legend>
        <div className="seg" role="group">
          {PERIOD.map(([k, t]) => <button key={k} type="button" className={'pill-btn' + (period === k ? ' on' : '')} onClick={() => { setPeriod(k); load(k) }}>{t}</button>)}
        </div>
        <dl className="gems-kpi">
          <div><dt>اللاعبين</dt><dd>{num(s.players)}</dd></div>
          <div><dt>اللفات</dt><dd>{num(s.rounds)}</dd></div>
          <div><dt>الكوينز المستخدمة</dt><dd>{fmtC(s.bet)}</dd></div>
          <div><dt>الكوينز الموزعة</dt><dd>{fmtC(s.won)}</dd></div>
          <div><dt>لفات كسبانة</dt><dd>{num(s.wins)}</dd></div>
          <div><dt>لفات خسرانة</dt><dd>{num(s.losses)}</dd></div>
          <div><dt>الرجوع الفعلي</dt><dd>{pct(s.rtpActual)}</dd></div>
          <div><dt>الرجوع المتوقع</dt><dd>{pct(s.rtpExpected)}</dd></div>
          <div><dt>مكتملة</dt><dd>{num(s.completed)}</dd></div>
          <div><dt>معلّقة</dt><dd>{num(s.pending)}</dd></div>
          <div><dt>مرفوضة</dt><dd>{num(s.failed)}</dd></div>
        </dl>
        <small className="muted">اللفة بتتم كلها مرة واحدة (خصم + نتيجة + تسجيل)، فمفيش لفات معلّقة. «مرفوضة» = طلبات اترفضت (رصيد مش كفاية أو حد يومي) من آخر تشغيل للسيرفر. الرجوع الفعلي بيقرب من المتوقع كل ما اللفات تزيد.</small>
        <table className="game-economy-table">
          <thead><tr><th>الجوهرة</th><th>ظهرت</th><th>المفروض</th><th>خطوط كسبانة</th></tr></thead>
          <tbody>{s.gems.map((g) => <tr key={g.name}><th>{g.name}</th><td>{pct(g.seenPct)}</td><td>{pct(g.expectedPct)}</td><td>{num(g.lineWins)}</td></tr>)}</tbody>
        </table>
        {s.days.length > 1 && (
          <table className="game-economy-table">
            <thead><tr><th>اليوم</th><th>لفات</th><th>لاعبين</th><th>مستخدم</th><th>موزّع</th></tr></thead>
            <tbody>{s.days.slice().reverse().map((x) => <tr key={x.d}><th>{x.d}</th><td>{num(x.rounds)}</td><td>{num(x.players)}</td><td>{fmtC(x.bet)}</td><td>{fmtC(x.won)}</td></tr>)}</tbody>
          </table>
        )}
        <button type="button" className="pill-btn" onClick={() => download(API + '/csv?period=' + period, `lucky-gems-${period}.csv`).catch((e) => showToast?.(e.message))}>⬇️ تصدير CSV</button>
      </fieldset>

      <fieldset>
        <legend>👤 سجل عضو</legend>
        <label>ID العضو <input className="input" dir="ltr" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <button type="button" className="pill-btn" disabled={!q.trim()} onClick={findUser}>اعرض</button>
        {ulog && (
          <>
            <p>{ulog.name}: راهن {fmtC(ulog.sum.bet)} · كسب {fmtC(ulog.sum.win)} · آخر {num(ulog.rows.length)} لفة</p>
            <table className="game-economy-table">
              <thead><tr><th>الوقت</th><th>رهان</th><th>مكسب</th><th>نسخة</th></tr></thead>
              <tbody>{ulog.rows.slice(0, 30).map((r) => <tr key={r.id}><th>{when(r.at)}</th><td>{fmtC(r.bet)}</td><td>{fmtC(r.win)}</td><td>{r.cfg == null ? 'قديمة' : num(r.cfg)}</td></tr>)}</tbody>
            </table>
            <button type="button" className="pill-btn" onClick={() => download(API + '/csv?uid=' + ulog.uid, 'lucky-gems-user.csv').catch((e) => showToast?.(e.message))}>⬇️ تصدير لفات العضو CSV</button>
          </>
        )}
      </fieldset>

      <fieldset disabled={!canEdit || busy}>
        <legend>🎚 الحدود</legend>
        <label>أقل رهان <input className="input" type="number" value={f.minBet} min={cv(d.hard.minBet)} max={cv(d.hard.maxBet)} onChange={(e) => set('minBet', e.target.value)} /></label>
        <label>أكبر رهان <input className="input" type="number" value={f.maxBet} min={cv(d.hard.minBet)} max={cv(d.hard.maxBet)} onChange={(e) => set('maxBet', e.target.value)} /></label>
        <label>فئات الرهان <input className="input" dir="ltr" value={f.chips} onChange={(e) => set('chips', e.target.value)} style={{ width: '11rem' }} /></label>
        <label>لفات اليوم لكل عضو <input className="input" type="number" value={f.dayPlays} min={1} max={d.hard.dayPlays} onChange={(e) => set('dayPlays', e.target.value)} /></label>
        <label>حد المكسب اليومي (٠ = من غير حد) <input className="input" type="number" value={f.dayWin} min={0} onChange={(e) => set('dayWin', e.target.value)} /></label>
        <label>عرض الاحتمالات للاعبين <input type="checkbox" checked={!!f.showOdds} onChange={(e) => set('showOdds', e.target.checked)} /></label>
        <small className="muted">حدود ثابتة في السيرفر: الرهان من {fmtC(d.hard.minBet)} لـ {fmtC(d.hard.maxBet)}، ولحد {num(d.hard.dayPlays)} لفة في اليوم.</small>
      </fieldset>

      <fieldset disabled={!owner || busy}>
        <legend>🎲 الاحتمالات والمضاعفات {owner ? '' : '(للمدير العام بس)'}</legend>
        <table className="game-economy-table">
          <thead><tr><th>الجوهرة</th><th>الاحتمال ٪</th><th>×٣</th><th>×٤</th><th>×٥</th></tr></thead>
          <tbody>{d.names.map((n, i) => (
            <tr key={n}>
              <th>{n}</th>
              <td><input className="input" type="number" step="0.1" value={f.weights[i]} onChange={(e) => setArr('weights', i, e.target.value)} /></td>
              <td><input className="input" type="number" value={f.pay3[i]} onChange={(e) => setArr('pay3', i, e.target.value)} /></td>
              <td><input className="input" type="number" value={f.pay4[i]} onChange={(e) => setArr('pay4', i, e.target.value)} /></td>
              <td><input className="input" type="number" value={f.pay5[i]} onChange={(e) => setArr('pay5', i, e.target.value)} /></td>
            </tr>
          ))}</tbody>
        </table>
        <small className="muted">المضاعف لكل خط من الـ ٥ خطوط (الرهان بيتقسم عليهم). مثال: ×٣ = ٢٠ يعني ٣ زي بعض على خط = ٢٠ ÷ ٥ = ٤ أضعاف الرهان.</small>
        <label>أقصى مضاعف في اللفة <input className="input" type="number" value={f.maxX} min={10} max={d.hard.maxX} onChange={(e) => set('maxX', e.target.value)} /></label>
        <p role="status" className={Math.abs(sum - 100) > 0.001 ? 'gems-bad' : ''}>مجموع الاحتمالات: <b>{pct(Math.round(sum * 100) / 100)}</b> {Math.abs(sum - 100) > 0.001 ? '— لازم يبقى ١٠٠٪' : '✓'}</p>
        {prev && (prev.ok
          ? <p role="status">بيرجع للاعب على المدى الطويل: <b>{pct(prev.rtpEff)}</b> · فرصة إن اللفة تكسب حاجة: <b>حوالي {pct(prev.hit)}</b></p>
          : <p role="alert" className="gems-bad">{prev.error}</p>)}
      </fieldset>

      <fieldset disabled={!owner || busy}>
        <legend>🎁 المكافآت المجانية (كوينز حظ) {owner ? '' : '(للمدير العام بس)'}</legend>
        <label>تشغيل المكافآت <input type="checkbox" checked={!!f.freeOn} onChange={(e) => set('freeOn', e.target.checked)} /></label>
        <label>لفات مجانية في اليوم (٠ = مفيش) <input className="input" type="number" value={f.freeSpins} min={0} max={d.hard.freeSpins} onChange={(e) => set('freeSpins', e.target.value)} /></label>
        <label>قيمة رهان اللفة المجانية <input className="input" type="number" value={f.freeBet} min={cv(d.hard.minBet)} max={cv(d.hard.maxBet)} onChange={(e) => set('freeBet', e.target.value)} /></label>
        <label>هدية الدخول اليومية (٠ = مفيش) <input className="input" type="number" value={f.daily} min={0} max={cv(d.hard.daily)} onChange={(e) => set('daily', e.target.value)} /></label>
        <label>مهمة: العب كام لفة <input className="input" type="number" value={f.taskPlays} min={1} max={d.hard.taskPlays} onChange={(e) => set('taskPlays', e.target.value)} /></label>
        <label>جايزة المهمة (٠ = مفيش) <input className="input" type="number" value={f.taskReward} min={0} max={cv(d.hard.taskReward)} onChange={(e) => set('taskReward', e.target.value)} /></label>
        <small className="muted">المكافآت بتنزل «كوينز حظ» (للألعاب والهدايا بس، مابتعملش أرباح ولا تتسحب). مرة واحدة في اليوم لكل عضو، والمكسب من اللفة المجانية برضه كوينز حظ.</small>
        {s.free && <p>في الفترة دي: لفات مجانية {num(s.free.spin.n)} (كسبت {fmtC(s.free.spin.won)}) · هدية الدخول {num(s.free.daily.n)} ({fmtC(s.free.daily.won)}) · المهمة {num(s.free.task.n)} ({fmtC(s.free.task.won)})</p>}
      </fieldset>

      {canEdit && (
        <div className="row">
          <button type="button" className="pill-btn gold" disabled={!changed || busy || (prev && !prev.ok)} onClick={save}>حفظ</button>
          <button type="button" className="pill-btn" disabled={!changed || busy} onClick={() => setF(pick(d.cfg))}>تراجع</button>
          {owner && <button type="button" className="pill-btn" disabled={busy} onClick={() => setF(pick(d.def))}>الإعدادات الأصلية</button>}
        </div>
      )}

      <fieldset>
        <legend>🕘 النسخ القديمة</legend>
        {!d.history.length && <p className="muted">لسه مفيش تعديلات</p>}
        {d.history.map((h) => (
          <div key={h.rev} className="row" style={{ justifyContent: 'space-between' }}>
            <span>نسخة {num(h.rev)} · بيرجع {pct(h.rtp)} · اتغيرت {when(h.at)} بواسطة {h.by}</span>
            {owner && <button type="button" className="pill-btn" disabled={busy} onClick={() => restore(h.rev)}>استرجاع</button>}
          </div>
        ))}
      </fieldset>

      <fieldset>
        <legend>📝 سجل التعديلات</legend>
        {!d.changes.length && <p className="muted">مفيش</p>}
        {d.changes.map((c) => (
          <details key={c.id}>
            <summary>{when(c.at)} · {c.by} · {c.action} → نسخة {num(c.rev)}</summary>
            <ul>{c.changed.map((k) => <li key={k}>{FIELDS[k] || k}: <span dir="ltr">{JSON.stringify(showV(k, c.previous?.[k]))} → {JSON.stringify(showV(k, c.current?.[k]))}</span></li>)}</ul>
          </details>
        ))}
      </fieldset>
    </section>
  )
}
