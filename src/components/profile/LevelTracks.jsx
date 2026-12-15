import { useEffect, useState } from 'react'
import { pb } from '../../pb/client.js'
import { Avatar, Sheet } from '../ui.jsx'
import { xpFor } from '../../levels.jsx'
import './level-tracks.css'

const TRACKS = {
  charm: { name: 'سحر', max: 150, icon: '🪷', rule: 'كل كوين من قيمة هدية تستلمها من عضو تاني يضيف نقطة سحر.' },
  wealth: { name: 'ثروة', max: 150, icon: '🪲', rule: 'كل كوين عادي بتصرفه من محفظتك يضيف نقطة خبرة.' },
}
const number = new Intl.NumberFormat('ar-EG')

export function useLevelTracks(enabled) {
  const [points, setPoints] = useState(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!enabled) return
    let active = true
    pb.send('/api/kemet/my-level-tracks', { method: 'GET', requestKey: null })
      .then((result) => { if (active) setPoints(result) })
      .catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [enabled])
  return { points, failed }
}

export const trackLevel = (xp, max = 150) => Math.min(max, Math.floor(Math.sqrt(Math.max(0, xp) / 100)) + 1)

export default function LevelTracks({ person, points, failed, onClose }) {
  const [track, setTrack] = useState('charm')
  const { name, max, icon, rule } = TRACKS[track]
  const xp = Math.max(0, points?.[track] ?? 0)
  const level = trackLevel(xp, max)
  const start = xpFor(level)
  const next = xpFor(level + 1)
  const tiers = [1, ...Array.from({ length: max / 10 }, (_, i) => (i + 1) * 10)]
  return (
    <Sheet onClose={onClose}>
      <div className={`level-tracks level-tracks-${track}`} dir="rtl">
        <h2 className="sheet-title">المستوى</h2>
        <div className="level-tracks-tabs" role="group" aria-label="مسارات المستوى">
          {Object.entries(TRACKS).map(([key, item]) =>
            <button key={key} type="button" aria-pressed={track === key} onClick={() => setTrack(key)}>{item.name}</button>
          )}
        </div>
        <div className="level-tracks-summary">
          <Avatar uid={person?.id || person?.uid} src={person?.avatar} text={person?.name?.charAt(0)} size={76} round />
          {failed ? <p role="status">تعذّر تحميل نقاط المستوى.</p> : points ? <>
            <strong dir="ltr">Lv{level}</strong>
            <progress aria-label={`تقدّم ${name}`} max={next - start} value={level === max ? next - start : xp - start} />
            <p>{level === max ? 'وصلت لأعلى مستوى' : `باقي ${number.format(next - xp)} نقطة للمستوى ${number.format(level + 1)}`}</p>
          </> : <p role="status">جاري تحميل نقاط المستوى…</p>}
        </div>
        <p className="level-tracks-rule">{rule}</p>
        <div className="level-tracks-grid" aria-label={`شارات ${name}`}>
          {tiers.map((tier, i) => {
            const end = tiers[i + 1] ? tiers[i + 1] - 1 : max
            return (
              <div key={tier} className="level-tracks-tier" data-current={!!points && level >= tier && level <= end}
                style={{ '--badge-hue': `${i * 27}deg` }}>
                <b dir="ltr"><span aria-hidden="true">{icon}</span> {tier}</b>
                <small dir="ltr">Lv{tier}{tier < end ? `–${end}` : ''}</small>
              </div>
            )
          })}
        </div>
        {track === 'wealth' && <section className="level-tracks-effects">
          <h3>معاينة تأثير المستوى</h3>
          <div><span dir="ltr">Lv1–9</span><small>بدون تأثير</small></div>
          <div><span dir="ltr">Lv10–19</span><i aria-label="لمعة نحاسية" /></div>
        </section>}
      </div>
    </Sheet>
  )
}
