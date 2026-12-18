import { useEffect, useState } from 'react'
import { pb } from '../pb/client.js'
import { Sheet } from '../components/ui.jsx'
import { LiveSummary } from './LiveSupport.jsx'

export default function LiveHistory({ onClose }) {
  const [rows, setRows] = useState(null)
  const [selected, setSelected] = useState(null)
  const [failed, setFailed] = useState(false)
  const english = (document.documentElement.lang || navigator.language || '').startsWith('en')
  const label = (ar, en) => english ? en : ar
  useEffect(() => {
    let active = true
    pb.send('/api/kemet/live/history', { requestKey: null })
      .then(({ history }) => { if (active) setRows(history) })
      .catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [])
  return <Sheet onClose={onClose}>
    <h2 className="sheet-title">{label('سجل بثّي', 'My live history')}</h2>
    {failed && <p role="alert">{label('تعذّر فتح سجل البث', 'Could not load live history')}</p>}
    {!failed && !rows && <p role="status">{label('بيحمّل…', 'Loading…')}</p>}
    {rows?.length === 0 && <p>{label('لسه مفيش بثوث منتهية', 'No finished streams yet')}</p>}
    {rows?.map((row) => <article className="card admin-card" key={row.id}>
      <button type="button" className="pill-btn" aria-expanded={selected === row.id} onClick={() => setSelected(selected === row.id ? null : row.id)}>
        <bdi>{row.title}</bdi> · {new Date(row.endAt).toLocaleDateString(english ? 'en' : 'ar-EG')}
      </button>
      {selected === row.id && <LiveSummary key={row.id} id={row.id} label={label} />}
    </article>)}
  </Sheet>
}
