import { useEffect, useState } from 'react'
import { Sheet } from '../components/ui.jsx'
import { pb } from '../pb/client.js'

function Progress({ title, values, unit, label }) {
  const previous = values.next === null ? null : values.next / (values.level + 1) * values.level
  return <section>
    <h3>{title} · {values.level}</h3>
    <p>{values.units.toLocaleString()} {unit}</p>
    {values.next === null ? <p>{label('أقصى مستوى', 'Maximum level')}</p>
      : <><progress aria-label={title} value={values.units - previous} max={values.next - previous} />
        <p>{label('المستوى التالي عند', 'Next level at')} {values.next.toLocaleString()} {unit}</p></>}
  </section>
}
export default function LiveLevels({ host, label, onClose }) {
  const [levels, setLevels] = useState(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    pb.send('/api/kemet/live/levels', { query: { host }, requestKey: null })
      .then((data) => { if (active) setLevels(data) }).catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [host])
  return <Sheet onClose={onClose}>
    <h2 className="sheet-title">{label('مستويات اللايف', 'Live levels')}</h2>
    {failed && <p role="alert">{label('تعذّر تحميل المستويات', 'Could not load levels')}</p>}
    {!levels && !failed && <p role="status">{label('بيحمّل…', 'Loading…')}</p>}
    {levels && <>
      <Progress title={label('مستوى المضيف', 'Host level')} values={levels.host} unit={label('رصد بث نشط', 'active stream samples')} label={label} />
      <Progress title={label('مستوى دعمك', 'Your supporter level')} values={levels.supporter} unit={label('لايف دعمته', 'streams supported')} label={label} />
    </>}
  </Sheet>
}
