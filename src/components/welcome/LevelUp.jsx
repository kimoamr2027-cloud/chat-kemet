// ⭐ لما العضو يطلع مستوى جديد (النشاط أو الثروة أو السحر): احتفال صغير + مكافآت المستوى على طول
// بنقارن المستوى الحالي بآخر مستوى شفناه على الجهاز ده (أول مرة بنحفظ بس من غير احتفال)
// المكافآت نفسها السيرفر هو اللي بيقرر فيها (rewards/checkin): قطع بس، من غير كوينز
import { useEffect, useRef, useState } from 'react'
import { pb } from '../../pb/client.js'
import { levelOf } from '../../levels.jsx'
import { rewardsCheckin } from '../../welcome.js'
import { BadgeArtwork, trackLevel } from '../profile/LevelTracks.jsx'
import { usePopupSlot } from '../../popupGate.js'
import './level-up.css'

const KEY = 'kemet.lvseen:'
const NAMES = { lv: 'مستوى النشاط', wealth: 'مستوى الثروة', charm: 'مستوى السحر' }

async function current(uid) {
  const [xp, tr] = await Promise.all([
    pb.send('/api/kemet/levels?ids=' + encodeURIComponent(uid), { requestKey: null }).then((r) => r?.[uid] || 0),
    pb.send('/api/kemet/my-level-tracks', { requestKey: null }).catch(() => null),
  ])
  const out = { lv: levelOf(xp) }
  if (tr) { out.wealth = tr.wealthLevel ?? trackLevel(tr.wealth); out.charm = tr.charmLevel ?? trackLevel(tr.charm, 150, 'charm') }
  return out
}

export default function LevelUp({ hold }) {
  const [show, setShow] = useState(null)
  const queue = useRef([])
  const holdRef = useRef(hold)
  holdRef.current = hold
  useEffect(() => {
    const uid = pb.authStore.record?.id
    if (!uid) return
    let on = true
    const check = async () => {
      if (document.visibilityState !== 'visible') return
      let now
      try { now = await current(uid) } catch { return }
      if (!on) return
      let seen = null
      try { seen = JSON.parse(localStorage.getItem(KEY + uid) || 'null') } catch { seen = null }
      const ups = []
      if (seen) for (const k of ['lv', 'wealth', 'charm']) if (now[k] > (seen[k] || 0) && seen[k] != null) ups.push({ k, lv: now[k] })
      localStorage.setItem(KEY + uid, JSON.stringify({ ...seen, ...now }))
      if (ups.length) {
        queue.current.push(...ups)
        setShow((cur) => cur || queue.current.shift() || null)
        rewardsCheckin() // مكافآت المستوى (لو الإدارة محدداها) بتظهر في صندوق الهدايا
      }
    }
    const first = setTimeout(check, 4000)
    const t = setInterval(check, 60000)
    // بعد هدية (أو كذا هدية ورا بعض): نستنى ثانيتين ونشيك مرة واحدة
    let soon
    const later = () => { clearTimeout(soon); soon = setTimeout(check, 2000) }
    const vis = () => { if (document.visibilityState === 'visible') later() }
    document.addEventListener('visibilitychange', vis)
    window.addEventListener('kemet-gift-sent', later)
    return () => { on = false; clearTimeout(first); clearTimeout(soon); clearInterval(t); document.removeEventListener('visibilitychange', vis); window.removeEventListener('kemet-gift-sent', later) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // الاحتفال بيستنى لو فيه جولة الترحيب أو نافذة تانية مفتوحة، والعدّ بيبدأ لما يظهر فعلاً
  const turn = usePopupSlot('levelup', !!show && !hold)
  useEffect(() => {
    if (!show || hold || !turn) return
    const t = setTimeout(() => setShow(queue.current.shift() || null), 3800)
    return () => clearTimeout(t)
  }, [show, hold, turn])
  if (!show || hold || !turn) return null
  return (
    <div className="lvup" role="status" aria-live="polite" onClick={() => setShow(queue.current.shift() || null)}>
      <div className={`lvup-card lvup-${show.k}`}>
        <div className="lvup-rays" aria-hidden="true" />
        <div className="lvup-icon">
          {show.k === 'lv' ? <span className="lvup-lv" dir="ltr">Lv {show.lv}</span> : <BadgeArtwork track={show.k} level={show.lv} />}
        </div>
        <b>مبروك! 🎉</b>
        <span>وصلت {NAMES[show.k]} <bdi dir="ltr">{show.lv}</bdi></span>
      </div>
    </div>
  )
}
