import { Fragment as ReactFragment, useEffect, useState } from 'react'
import { pb } from '../pb/client.js'
import './game-economy-admin.css'

const endpoint = '/api/kemet/admin/game-economy'
const label = { wheel: 'عجلة الحظ', mora: 'حجر ورقة مقص' }
const number = (value) => Number(value).toLocaleString('ar-EG', { maximumFractionDigits: 2 })

export default function GameEconomyAdmin({ showToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(false)
  const [busy, setBusy] = useState(false)
  const [game, setGame] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  async function load() {
    try { const result = await pb.send(endpoint); setData({ ...result, saved: result.settings }); setError('') }
    catch (e) { setError(e?.response?.message || 'تعذّر تحميل الإعدادات') }
  }
  useEffect(() => { load() }, [])
  if (error) return <p role="alert">{error} <button type="button" className="pill-btn" onClick={load}>جرّب تاني</button></p>
  if (!data) return <p role="status">بيحمّل…</p>
  const { settings, saved, slots, report } = data
  const wheel = settings.wheel
  const mora = settings.mora
  const stats = report.find((row) => row.game === game)
  const total = wheel.weights.reduce((sum, value) => sum + value, 0)
  const valid = total === 100 && wheel.cost >= 10 && mora.maxBet >= 10
  const estimatedReturn = (terms) => terms.cost ? terms.weights.reduce((sum, value, index) => sum + Math.round(terms.cost * slots[index].x) * value, 0) / terms.cost : 0
  const dirty = JSON.stringify(settings) !== JSON.stringify(saved)
  const change = (patch) => setData((current) => ({
    ...current, settings: { ...current.settings, [game]: { ...current.settings[game], ...patch } },
  }))
  async function save(event) {
    event.preventDefault()
    if (busy || !valid || !dirty) return
    if (!preview) { setPreview(true); return }
    setBusy(true)
    try {
      const result = await pb.send(endpoint, { method: 'POST', body: settings })
      setData((current) => ({ ...current, settings: result, saved: result }))
      setPreview(false)
      pb.send(endpoint).then((current) => setData((previous) => ({ ...previous, history: current.history, report: current.report }))).catch(() => {})
      showToast('إعدادات الألعاب اتحفظت للجولات الجديدة')
    } catch (e) { showToast(e?.response?.message || 'تعذّر حفظ الإعدادات') }
    finally { setBusy(false) }
  }
  const findStats = (key) => report.find((row) => row.game === key)
  const actual = (row) => row?.entries ? number(row.paid / row.entries * 100) + '٪' : '—'
  const visible = Object.entries(label).filter(([key, name]) =>
    name.includes(search.trim()) && (status === 'all' || saved[key].enabled === (status === 'enabled')))
  const history = (data.history || []).filter((row) => !game || !row.previous || JSON.stringify(row.previous[game]) !== JSON.stringify(row.current?.[game]))
  if (!game) return <section className="card admin-card game-economy-admin">
    <h2>كل الألعاب</h2>
    <p>مكسب وخسارة الألعاب المرتبطة باللوحة</p>
    <div className="game-economy-filters">
      <input type="search" className="input" aria-label="ابحث عن لعبة" placeholder="ابحث عن لعبة" value={search} onChange={(event) => setSearch(event.target.value)} />
      <select className="input" aria-label="حالة اللعبة" value={status} onChange={(event) => setStatus(event.target.value)}>
        <option value="all">كل الحالات</option><option value="enabled">مفعّلة</option><option value="disabled">متوقفة</option>
      </select>
    </div>
    <p>الإحصائيات الفعلية لآخر ٧ أيام</p>
    {visible.length === 0 && <p>مفيش ألعاب مطابقة للبحث.</p>}
    <div className="game-economy-list">{visible.map(([key, name]) => {
      const activity = findStats(key)
      return <article className="game-economy-game" key={key}>
        <div><h3>{name}</h3><small>{saved[key].enabled ? 'مفعّلة' : 'متوقفة'}</small></div>
        <dl><div><dt>الجولات</dt><dd>{number(activity?.rounds || 0)}</dd></div><div><dt>كوينز الدخول</dt><dd>{number(activity?.entries || 0)}</dd></div><div><dt>المكافآت</dt><dd>{number(activity?.paid || 0)}</dd></div><div><dt>العائد الفعلي</dt><dd>{actual(activity)}</dd></div></dl>
        <button type="button" className="pill-btn" onClick={() => setGame(key)}>الإعدادات والسجل</button>
      </article>
    })}</div>
  </section>
  return <section className="card admin-card game-economy-admin">
    <button type="button" className="pill-btn" disabled={busy} onClick={() => { setPreview(false); setGame('') }}>‹ كل الألعاب</button>
    <h2>{label[game]}</h2>
    <form className="game-economy-form" onSubmit={save}>
      <fieldset disabled={busy || preview}>
        <legend>{label[game]}</legend>
        <label><input type="checkbox" checked={settings[game].enabled} onChange={(event) => change({ enabled: event.target.checked })} /> السماح بجولات جديدة</label>
        {game === 'wheel' ? <>
          <label>دخول الجولة بالكوينز<input required className="input" type="number" min={10} max={500} value={wheel.cost} onChange={(event) => change({ cost: Number(event.target.value) })} /></label>
          <table className="game-economy-table">
            <thead><tr><th scope="col">النتيجة</th><th scope="col">الجايزة</th><th scope="col">الفرصة ٪</th></tr></thead>
            <tbody>{slots.map((slot, index) => <tr key={slot.label}>
              <th scope="row">{slot.label}</th>
              <td>{number(Math.round(wheel.cost * slot.x))} كوين</td>
              <td><input required className="input" type="number" min={0} max={100} value={wheel.weights[index]} aria-label={'نسبة ' + slot.label} onChange={(event) => change({ weights: wheel.weights.map((value, i) => i === index ? Number(event.target.value) : value) })} /></td>
            </tr>)}</tbody>
          </table>
          <p>مجموع الفرص {number(total)}٪ · العائد المتوقع {number(estimatedReturn(wheel))}٪</p>
        </> : <>
          <label>أقصى دخول لكل لاعب<input required className="input" type="number" min={10} max={500} value={mora.maxBet} onChange={(event) => change({ maxBet: Number(event.target.value) })} /></label>
          <label>نسبة استرداد الخاسر من دخوله<input required className="input" type="number" min={0} max={100} value={mora.refundPercent} onChange={(event) => change({ refundPercent: Number(event.target.value) })} /></label>
          <p>لو كل لاعب دخل بـ{number(mora.maxBet)}، الخاسر يسترد {number(Math.floor(mora.maxBet * mora.refundPercent / 100))} والفائز ياخد باقي المبلغ.</p>
        </>}
      </fieldset>
      {preview && <section className="game-economy-review" aria-label="معاينة الإعدادات">
        <h3>معاينة قبل الحفظ</h3>
        <table className="game-economy-table"><thead><tr><th scope="col">الإعداد</th><th scope="col">الحالي</th><th scope="col">الجديد</th></tr></thead>
          <tbody>
            {Object.keys(label).filter((key) => JSON.stringify(settings[key]) !== JSON.stringify(saved[key])).map((key) => {
              const rows = key === 'wheel'
                ? [['دخول الجولة', saved.wheel.cost, wheel.cost], ['العائد المتوقع ٪', estimatedReturn(saved.wheel), estimatedReturn(wheel)], ...slots.flatMap((slot, index) => saved.wheel.weights[index] !== wheel.weights[index] ? [[slot.label + ' ٪', saved.wheel.weights[index], wheel.weights[index]]] : [])]
                : [['أقصى دخول', saved.mora.maxBet, mora.maxBet], ['استرداد الخاسر ٪', saved.mora.refundPercent, mora.refundPercent]]
              return <ReactFragment key={key}>
                <tr><th colSpan={3} scope="rowgroup">{label[key]}</th></tr>
                <tr><th scope="row">الجولات الجديدة</th><td>{saved[key].enabled ? 'مفعّلة' : 'متوقفة'}</td><td>{settings[key].enabled ? 'مفعّلة' : 'متوقفة'}</td></tr>
                {rows.map(([name, before, after]) => <tr key={name}><th scope="row">{name}</th><td>{number(before)}</td><td>{number(after)}</td></tr>)}
              </ReactFragment>
            })}
          </tbody>
        </table>
        <button type="button" className="pill-btn" disabled={busy} onClick={() => setPreview(false)}>رجوع للتعديل</button>
      </section>}
      <button className="btn-primary" type="submit" disabled={busy || !valid || !dirty}>{preview ? 'اعتمد للجولات الجديدة' : 'عاين التغييرات'}</button>
    </form>
    <h3>آخر ٧ أيام</h3>
    {stats ? <ul><li>الجولات {number(stats.rounds)}</li><li>كوينز الدخول {number(stats.entries)}</li><li>المدفوع للاعبين {number(stats.paid)}</li><li>العائد الفعلي {actual(stats)}</li></ul> : <p>لسه مفيش جولات مسجّلة في الفترة دي.</p>}
    <section className="game-economy-history">
      <h3>سجل التعديلات</h3>
      {!history.length && <p>لسه مفيش تعديلات مسجّلة.</p>}
      {history.map((row) => <article key={row.id} className="game-economy-game">
        <div><b>{row.actor || 'الإدارة'}</b><small>الإصدار {row.revision}</small></div>
        <time dateTime={row.at.replace(' ', 'T')}>{new Date(row.at.replace(' ', 'T')).toLocaleString('ar-EG')}</time>
        {row.previous?.[game] && <button className="pill-btn" type="button" disabled={busy} onClick={() => {
          setData((current) => ({ ...current, settings: { ...current.settings, [game]: row.previous[game] } }))
          setPreview(JSON.stringify(row.previous[game]) !== JSON.stringify(saved[game]))
        }}>عاين استرجاع الإعداد السابق</button>}
      </article>)}
    </section>
  </section>
}
