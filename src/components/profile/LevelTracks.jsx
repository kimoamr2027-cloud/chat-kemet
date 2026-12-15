import { useEffect, useState } from 'react'
import { pb } from '../../pb/client.js'
import { Avatar, Sheet } from '../ui.jsx'
import { xpFor } from '../../levels.jsx'
import './level-tracks.css'

const TRACKS = {
  charm: { name: 'سحر', max: 150, rule: 'كل كوين من قيمة هدية تستلمها من عضو تاني يضيف نقطة سحر.' },
  wealth: { name: 'ثروة', max: 150, rule: 'كل كوين عادي بتصرفه من محفظتك يضيف نقطة خبرة.' },
}
const BADGE_HUES = {
  charm: [150, 184, 213, 252, 275, 290, 325, 260, 334, 304, 350, 155, 208, 272, 310, 330],
  wealth: [211, 142, 190, 160, 251, 157, 350, 283, 260, 164, 354, 152, 213, 172, 43, 148],
}
const number = new Intl.NumberFormat('ar-EG')

export function useLevelTracks(enabled, memberUid) {
  const [result, setResult] = useState(null)
  useEffect(() => {
    if (!enabled) return
    let active = true
    const query = memberUid ? `?uid=${encodeURIComponent(memberUid)}` : ''
    pb.send(`/api/kemet/my-level-tracks${query}`, { method: 'GET', requestKey: null })
      .then((points) => { if (active) setResult({ memberUid, points, failed: false }) })
      .catch(() => { if (active) setResult({ memberUid, points: null, failed: true }) })
    return () => { active = false }
  }, [enabled, memberUid])
  return enabled && result?.memberUid === memberUid && result ? result : { points: null, failed: false }
}

export const trackLevel = (xp, max = 150) => Math.min(max, Math.floor(Math.sqrt(Math.max(0, xp) / 100)) + 1)

export default function LevelTracks({ person, points, failed, onClose }) {
  const [track, setTrack] = useState('charm')
  const { name, max, rule } = TRACKS[track]
  const xp = Math.max(0, points?.[track] ?? 0)
  const level = trackLevel(xp, max)
  const start = xpFor(level)
  const next = xpFor(level + 1)
  const tiers = [1, ...Array.from({ length: max / 10 }, (_, i) => (i + 1) * 10)]
  return (
    <Sheet onClose={onClose} className="level-tracks-sheet">
      <div className={`level-tracks level-tracks-${track}`} dir="rtl">
        <header className="level-tracks-header">
          <button type="button" onClick={onClose} aria-label="رجوع للبروفايل">‹</button>
          <h2>CHATKEMET</h2>
        </header>
        <div className="level-tracks-tabs" role="group" aria-label="مسارات المستوى">
          {Object.entries(TRACKS).map(([key, item]) =>
            <button key={key} type="button" aria-pressed={track === key} onClick={() => setTrack(key)}>{item.name}</button>
          )}
        </div>
        <div className="level-tracks-summary">
          <div className="level-tracks-avatar"><Avatar uid={person?.id || person?.uid} src={person?.avatar} text={person?.name?.charAt(0)} size={100} round /></div>
          {failed ? <p role="status">تعذّر تحميل نقاط المستوى.</p> : points ? <>
            <strong dir="ltr">Lv{level}</strong>
            <p>{level === max ? 'وصلت لأعلى مستوى' : `باقي ${number.format(next - xp)} نقطة للمستوى ${number.format(level + 1)}`}</p>
            <div className="level-tracks-progress" dir="ltr">
              <small>Lv{Math.min(max, level + 1)}</small>
              <progress dir="rtl" aria-label={`تقدّم ${name}`} max={next - start} value={level === max ? next - start : xp - start} />
              <small>Lv{level}</small>
            </div>
          </> : <p role="status">جاري تحميل نقاط المستوى…</p>}
        </div>
        <p className="level-tracks-rule">{rule}</p>
        <div className="level-tracks-grid" aria-label={`شارات ${name}`}>
          {tiers.map((tier, i) => {
            const end = tiers[i + 1] ? tiers[i + 1] - 1 : max
            return (
              <div key={tier} className="level-tracks-tier" data-current={!!points && level >= tier && level <= end}
                data-royal={tier >= 70} style={{ '--badge-hue': BADGE_HUES[track][i] }}>
                <b dir="ltr"><span aria-hidden="true"></span> {tier}</b>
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
