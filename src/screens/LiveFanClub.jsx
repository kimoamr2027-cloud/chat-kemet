import { useEffect, useState } from 'react'
import { Sheet } from '../components/ui.jsx'
import { pb } from '../pb/client.js'

const readClub = (host) => pb.send('/api/kemet/live/fans', { query: { host }, requestKey: null })
export default function LiveFanClub({ host, own, label, onClose }) {
  const [club, setClub] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    let mounted = true
    readClub(host).then((value) => { if (mounted) setClub(value) })
      .catch(() => { if (mounted) setError(label('تعذّر فتح النادي', 'Could not open the fan club')) })
    return () => { mounted = false }
  }, [host])
  async function toggle() {
    setBusy(true)
    setError('')
    try {
      await pb.send('/api/kemet/live/fans', { method: 'POST', body: { host, join: !club.joined } })
      setClub(await readClub(host))
    } catch (e) {
      setError(e?.response?.message || label('تعذّر تحديث العضوية', 'Could not update membership'))
    } finally { setBusy(false) }
  }
  return <Sheet onClose={onClose}>
    <h2 className="sheet-title">{label('نادي المعجبين', 'Fan club')}</h2>
    {error && <p role="alert">{error}</p>}
    {!club && !error && <p role="status">{label('بيحمّل…', 'Loading…')}</p>}
    {club && <>
      <p>{label('الأعضاء', 'Members')} · {club.count.toLocaleString()}</p>
      {!own && <button type="button" className="btn-primary" disabled={busy} onClick={toggle}>{club.joined ? label('غادر النادي', 'Leave club') : label('انضم مجانًا', 'Join for free')}</button>}
      {club.leaders.length > 0 && <>
        <h3>{label('ترتيب الدعم العلني من وقت الانضمام', 'Public support since joining')}</h3>
        <ol>{club.leaders.map((row, index) => <li key={index}><bdi>{row.name}</bdi> · {row.points.toLocaleString()}</li>)}</ol>
      </>}
    </>}
  </Sheet>
}
