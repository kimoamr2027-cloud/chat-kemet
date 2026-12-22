import { useEffect, useState } from 'react'
import { pb } from '../pb/client.js'

const endpoint = '/api/kemet/admin/game-economy'
const label = { wheel: 'عجلة الحظ', mora: 'حجر ورقة مقص' }
const number = (value) => Number(value).toLocaleString('ar-EG', { maximumFractionDigits: 2 })

export default function GameEconomyAdmin({ showToast }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [game, setGame] = useState('wheel')
  async function load() {
    try { setData(await pb.send(endpoint)); setError('') }
    catch (e) { setError(e?.response?.message || 'تعذّر تحميل الإعدادات') }
  }
  useEffect(() => { load() }, [])
  if (error) return <p role="alert">{error} <button type="button" className="pill-btn" onClick={load}>جرّب تاني</button></p>
  if (!data) return <p role="status">بيحمّل…</p>
  const { settings, slots, report } = data
  const wheel = settings.wheel
  const mora = settings.mora
  const stats = report.find((row) => row.game === game)
  const total = wheel.weights.reduce((sum, value) => sum + value, 0)
  const valid = total === 100 && wheel.cost >= 10 && mora.maxBet >= 10
  const expected = wheel.weights.reduce((sum, value, index) => sum + Math.round(wheel.cost * slots[index].x) * value / 100, 0)
  const change = (patch) => setData((current) => ({
    ...current, settings: { ...current.settings, [game]: { ...current.settings[game], ...patch } },
  }))
  async function save(event) {
    event.preventDefault()
    if (busy || !valid) return
    setBusy(true)
    try {
      const result = await pb.send(endpoint, { method: 'POST', body: settings })
      setData((current) => ({ ...current, settings: result }))
      showToast('إعدادات الألعاب اتحفظت للجولات الجديدة')
    } catch (e) { showToast(e?.response?.message || 'تعذّر حفظ الإعدادات') }
    finally { setBusy(false) }
  }
  return <section className="card admin-card">
    <h2>المكسب والخسارة</h2>
    <div className="vgs-row" role="group" aria-label="اللعبة">
      {Object.entries(label).map(([key, name]) => <button key={key} type="button" className="pill-btn" aria-pressed={game === key} onClick={() => setGame(key)}>{name}</button>)}
    </div>
    <form className="vgs-fields" onSubmit={save}>
      <fieldset disabled={busy}>
        <legend>{label[game]}</legend>
        <label><input type="checkbox" checked={settings[game].enabled} onChange={(event) => change({ enabled: event.target.checked })} /> السماح بجولات جديدة</label>
        {game === 'wheel' ? <>
          <label>دخول الجولة بالكوينز<input required className="input" type="number" min={10} max={500} value={wheel.cost} onChange={(event) => change({ cost: Number(event.target.value) })} /></label>
          {slots.map((slot, index) => <label key={slot.label}>{slot.label} · {number(Math.round(wheel.cost * slot.x))} كوين
            <input required className="input" type="number" min={0} max={100} value={wheel.weights[index]} aria-label={'نسبة ' + slot.label} onChange={(event) => change({ weights: wheel.weights.map((value, i) => i === index ? Number(event.target.value) : value) })} />
          </label>)}
          <p>مجموع الفرص {number(total)}٪ · العائد المتوقع {number(wheel.cost ? expected / wheel.cost * 100 : 0)}٪</p>
        </> : <>
          <label>أقصى دخول لكل لاعب<input required className="input" type="number" min={10} max={500} value={mora.maxBet} onChange={(event) => change({ maxBet: Number(event.target.value) })} /></label>
          <label>نسبة استرداد الخاسر من دخوله<input required className="input" type="number" min={0} max={100} value={mora.refundPercent} onChange={(event) => change({ refundPercent: Number(event.target.value) })} /></label>
          <p>لو كل لاعب دخل بـ{number(mora.maxBet)}، الخاسر يسترد {number(Math.floor(mora.maxBet * mora.refundPercent / 100))} والفائز ياخد باقي المبلغ.</p>
        </>}
      </fieldset>
      <button className="btn-primary" type="submit" disabled={busy || !valid}>حفظ للجولات الجديدة</button>
    </form>
    <h3>آخر ٧ أيام</h3>
    {stats ? <ul><li>الجولات {number(stats.rounds)}</li><li>كوينز الدخول {number(stats.entries)}</li><li>المدفوع للاعبين {number(stats.paid)}</li><li>العائد الفعلي {number(stats.entries ? stats.paid / stats.entries * 100 : 0)}٪</li></ul> : <p>لسه مفيش جولات مسجّلة في الفترة دي.</p>}
  </section>
}
