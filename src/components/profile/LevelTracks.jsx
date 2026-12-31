import { useEffect, useState } from 'react'
import { live, pb, q, useMem } from '../../pb/client.js'
import { Avatar, Sheet } from '../ui.jsx'
import { xpFor } from '../../levels.jsx'
import './level-tracks.css'
import { cv } from '../../cu.js'

const TRACKS = {
  wealth: { name: 'ثروة', max: 150, rule: 'كل كوين عادي بتصرفه من محفظتك يضيف نقطة خبرة.' },
  charm: { name: 'سحر', max: 150, rule: 'كل كوين من قيمة هدية تستلمها من عضو تاني يضيف نقطة سحر.' },
}
// Each row is measured on the approved artwork. Crop the emblem only;
// the range and current-tier highlight are rendered by the app.
const badgeArtwork = {
  charm: { width: 941, height: 1672, x: [77, 281, 485, 689], y: [905, 1090, 1274, 1443], cropWidth: 176, cropHeight: 96 },
  wealth: { width: 1448, height: 1086, x: [70, 417, 765, 1109], y: [38, 300, 544, 792], cropWidth: 270, cropHeight: 207 },
}

const badgeTiers = [1, ...Array.from({ length: 15 }, (_, index) => (index + 1) * 10)]

export function BadgeArtwork({ track, index, level }) {
  const compact = level !== undefined
  if (compact) index = Math.min(badgeTiers.length - 1, Math.max(0, Math.floor(level / 10)))
  const frame = badgeArtwork[track]
  const wealth = track === 'wealth'
  const left = frame.x[3 - index % 4] + (compact && wealth ? 52 : 0)
  const top = frame.y[Math.floor(index / 4)] + (compact && !wealth ? 6 : 0)
  const width = compact ? (wealth ? 166 : 78) : frame.cropWidth
  const height = compact ? (wealth ? 155 : 78) : frame.cropHeight
  return <span className={`level-artwork${compact ? ' level-artwork-compact' : ''}`} aria-hidden="true" style={{ aspectRatio: width / height }}>
    <img alt="" src={`${import.meta.env.BASE_URL}level-art/${track}.webp${wealth ? '?v=2' : ''}`} style={{
      width: `${100 * frame.width / width}%`,
      left: `${-100 * left / width}%`,
      top: `${-100 * top / height}%`,
    }} />
  </span>
}

// 🏅 الشارة جنب الاسم: نفس شكل شارة الشريحة في صفحة المستوى بالظبط (١–٩، ١٠–١٩ ...)
// السحر: الشارة بالرقم زي ما هي. الثروة: الشعار + رقم الشريحة (زي الصورة)
// لون شريط الثروة لكل شريحة (نفس لون الشعار بتاعها)
const WEALTH_PILL = ['#2f8f55', '#9a5a32', '#1f9a5c', '#2f6fd6', '#5d4ee0', '#d39a1c', '#d8436f', '#8148e0', '#d4471f', '#a24fd6', '#c8281f', '#3f9a2a', '#2aa8d8', '#7a4fe6', '#e06aa6', '#e0a018']
export const tierOf = (level) => Math.min(badgeTiers.length - 1, Math.max(0, Math.floor((level || 1) / 10)))
export function TierBadge({ track, level, title }) {
  const i = tierOf(level)
  const src = `${import.meta.env.BASE_URL}level-art/badges/${track}-${i}.webp`
  return <span className={`tier-badge tier-${track}${i === badgeTiers.length - 1 ? ' tier-top' : ''}`} title={title} aria-label={title}>
    {track === 'wealth' && <i className="tier-pill" style={{ '--tp': WEALTH_PILL[i] }}><b dir="ltr">{badgeTiers[i]}</b></i>}
    <img alt="" src={src} loading="lazy" decoding="async" />
  </span>
}

const number = new Intl.NumberFormat('ar-EG-u-nu-latn')

export function useLevelTracks(enabled, memberUid) {
  const [result, setResult] = useMem(`ltracks:${memberUid || 'me'}`, null)
  useEffect(() => {
    if (!enabled) return
    const viewerUid = pb.authStore.record?.id
    if (!viewerUid) return
    const targetUid = memberUid || viewerUid
    const query = memberUid ? `?uid=${encodeURIComponent(memberUid)}` : ''
    let active = true
    let request = 0
    let timer
    const load = () => {
      const current = ++request
      pb.send(`/api/kemet/my-level-tracks${query}`, { method: 'GET', requestKey: null })
        .then((points) => {
          if (active && current === request) setResult({ memberUid, points, failed: false })
        })
        .catch(() => {
          if (active && current === request) {
            setResult((previous) => previous?.memberUid === memberUid && previous?.points
              ? previous : { memberUid, points: null, failed: true })
          }
        })
    }
    const refresh = () => {
      clearTimeout(timer)
      timer = setTimeout(load, 180)
    }
    const offGift = live('gifts', '*', refresh, { filter: `to=${q(targetUid)}` })
    const offSpend = targetUid === viewerUid
      ? live('coinlog', '*', refresh, { filter: `owner=${q(viewerUid)}` })
      : null
    window.addEventListener('focus', refresh)
    load()
    return () => {
      active = false
      clearTimeout(timer)
      offGift()
      offSpend?.()
      window.removeEventListener('focus', refresh)
    }
  }, [enabled, memberUid])
  return enabled && result?.memberUid === memberUid && result ? result : { points: null, failed: false }
}

// أرقام المستويات من لوحة الإدارة (لو الإدارة ماغيّرتهاش: الحسبة القديمة)
let curve = null
if (import.meta.env.VITE_BACKEND === 'pb') setTimeout(() => {
  if (pb.authStore.isValid) pb.send('/api/kemet/level-tracks/curve', { requestKey: null }).then((c) => { curve = c }).catch(() => {})
}, 1500)
export function trackLevel(xp, max = 150, track = 'wealth') {
  xp = Math.max(0, xp || 0)
  const bands = curve?.custom && curve[track]
  if (!bands) return Math.min(max, Math.floor(Math.sqrt(xp / 100)) + 1)
  let lv = 1, need = 0
  while (lv < max) { need += bands[Math.min(bands.length - 1, Math.floor(lv / 10))]; if (xp < need) break; lv++ }
  return lv
}

export default function LevelTracks({ person, points, failed, onClose }) {
  const [track, setTrack] = useState('wealth')
  const { name, max, rule } = TRACKS[track]
  const xp = Math.max(0, points?.[track] ?? 0)
  // السيرفر بيبعت المستوى وحدوده حسب أرقام اللوحة
  const pr = points?.[track + 'P']
  const level = pr?.level ?? trackLevel(xp, max, track)
  const start = pr?.from ?? xpFor(level)
  const next = pr?.next ?? xpFor(level + 1)
  const ruleText = track === 'wealth' && points?.wealthFrom === 'gifts' ? 'كل كوين من قيمة هدية بتبعتها لعضو تاني يضيف نقطة ثروة.' : rule
  return (
    <Sheet onClose={onClose} className="level-tracks-sheet">
      <div className={`level-tracks level-tracks-${track}`} dir="rtl">
        <header className="level-tracks-header">
          <button type="button" onClick={onClose} aria-label="رجوع للبروفايل">‹</button>
          <h2>المستوى</h2>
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
            <p>{level === max ? 'وصلت لأعلى مستوى' : `باقي ${number.format(cv(next - xp))} نقطة للمستوى ${number.format(level + 1)}`}</p>
            <div className="level-tracks-progress" dir="ltr">
              <small>Lv{Math.min(max, level + 1)}</small>
              <progress dir="rtl" aria-label={`تقدّم ${name}`} max={next - start} value={level === max ? next - start : xp - start} />
              <small>Lv{level}</small>
            </div>
          </> : <p role="status">جاري تحميل نقاط المستوى…</p>}
        </div>
        <p className="level-tracks-rule">{ruleText}</p>
        <div className="level-tracks-grid" aria-label={`شارات ${name}`}>
          {badgeTiers.map((tier, i) => {
            const end = badgeTiers[i + 1] ? badgeTiers[i + 1] - 1 : max
            return (
              <div key={tier} className="level-tracks-tier" data-current={!!points && level >= tier && level <= end}
                data-tier={tier}>
                <BadgeArtwork track={track} index={i} />
                <small dir="ltr">Lv{tier}{tier < end ? `–${end}` : ''}</small>
              </div>
            )
          })}
        </div>
      </div>
    </Sheet>
  )
}
