// 👤 راس البروفايل بشكل «أنا»: صورة كبيرة بالإطار، الاسم دهب، الـID، والأرقام جوه نفس الكارت
// + كارت الكابل والداعمين — نفس الشكل في «أنا» وبروفايل أي عضو وكارت العضو في الغرفة
import { useNavigate } from 'react-router-dom'
import { Avatar, IdChip } from './ui.jsx'
import { SupPodium } from './Supporters.jsx'
import { useUser } from '../dm.js'
import { useCouple, ringInfo, frameOf, usePerks } from '../perks.js'
import { frameInfo } from './Frames.jsx'
import { colorIndex } from '../rooms.js'
import { ar } from '../utils.js'
import { useEffect, useState } from 'react'
import { pb } from '../pb/client.js'
import { useWeekTop, WeekChip } from '../weektop.jsx'
import { SongButton } from './ProfileSong.jsx'
import { LvChip } from '../levels.jsx'
import { useStars } from '../stars.js'

export function ProfileHero({ uid, person, top, chips, extra, badge, stats, mine, onFace, online, showToast, size = 112, className = '' }) {
  const name = person?.name || '...'
  const frame = frameInfo(frameOf(usePerks(), uid))
  const wtop = useWeekTop()
  const { isStar } = useStars()
  return (
    <section className={`me-head ${className}`}>
      {top && <div className="me-top-btns">{top}</div>}
      <div className="me-id">
        <b className="me-name">{badge}{name}</b>
        <IdChip num={person?.num} vip={person?.numVip} onCopied={() => showToast?.('📋 اتنسخ الرقم')} />
        <div className="me-chips">
          {person?.gender && <span className="me-chip">{person.gender === 'female' ? '♀ أنثى' : '♂ ذكر'}</span>}
          {!mine && <LvChip uid={uid} always />}
          {wtop?.uid === uid && <WeekChip />}
          {isStar(uid) && <span className="me-chip star-chip">⭐ مشهور</span>}
          {chips}
        </div>
        {extra}
        <SongButton uid={uid} mine={mine} />
      </div>
      <button type="button" className="me-face" onClick={onFace} aria-label="الصورة">
        <Avatar text={name.charAt(0)} c={colorIndex(uid)} size={size} round src={person?.avatar} uid={uid} />
        {online && <span className="me-online" aria-label="متصل" />}
        {frame && <small className="me-frame-name">🖼 {frame.name}</small>}
      </button>
      {stats && (
        <div className="me-stats me-stats-in" style={{ gridTemplateColumns: `repeat(${stats.length}, 1fr)` }}>
          {stats.map(([n, label, go, dot]) => (
            <button key={label} type="button" onClick={go} disabled={!go}><b>{n}{dot && <i className="me-dot" />}</b><small>{label}</small></button>
          ))}
        </div>
      )}
    </section>
  )
}

// 💍 خاتم الكابل 3D: بيلف حوالين نفسه، بفص بيلمع، وقلوب طالعة — لونه حسب نوع الخاتم (فضة/دهب/ألماظ)
const RING_TONES = { 1: ['#FFFFFF', '#C9D2DE', '#6E7A8A'], 2: ['#FFF1B0', '#E9B23A', '#7A4E0A'], 3: ['#FFFFFF', '#9FE6FF', '#2C6FA8'] }
export function CoupleRing({ ring = 1 }) {
  const [a, b, c] = RING_TONES[ring] || RING_TONES[1]
  const id = `cr${ring}`
  return (
    <span className={`cring cring-${ring}`} aria-hidden="true">
      <span className="cring-glow" />
      <span className="cring-spin">
        <svg viewBox="0 0 100 100" className="cring-svg">
          <defs>
            <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={a} /><stop offset=".45" stopColor={b} /><stop offset="1" stopColor={c} /></linearGradient>
            <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset=".5" stopColor={ring === 3 ? '#7FE3FF' : ring === 2 ? '#FF5C8A' : '#E8EEF7'} /><stop offset="1" stopColor={ring === 3 ? '#1D6FB0' : ring === 2 ? '#A3123E' : '#8A96A8'} /></linearGradient>
          </defs>
          {/* الحلقة: ضهرها أغمق وقدامها أفتح علشان تبان مجسمة */}
          <ellipse cx="50" cy="64" rx="30" ry="30" fill="none" stroke={c} strokeWidth="9" />
          <ellipse cx="50" cy="64" rx="30" ry="30" fill="none" stroke={`url(#${id}b)`} strokeWidth="7" />
          <path d="M23 56 A30 30 0 0 1 77 56" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="1.6" strokeLinecap="round" />
          {/* الفص */}
          <path d="M40 34 L50 22 L60 34 L50 40 Z" fill={`url(#${id}b)`} />
          <path d="M37 22 L44 12 L56 12 L63 22 L50 36 Z" fill={`url(#${id}g)`} stroke="#fff" strokeOpacity=".7" strokeWidth=".8" />
          <path d="M37 22 H63 M44 12 L50 22 L56 12" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth=".7" />
        </svg>
      </span>
      <span className="cring-shine" />
      <b className="cring-h cring-h1">❤</b><b className="cring-h cring-h2">❤</b><b className="cring-h cring-h3">❤</b>
    </span>
  )
}

export function CoupleDuo({ uid, person, mine, children, compact }) {
  const navigate = useNavigate()
  const couple = useCouple(uid)
  const ring = couple && ringInfo(couple.ring)
  const partner = useUser(couple?.partner || null)
  const self = useUser(person?.name ? null : uid)
  const name = person?.name || self?.name || ''
  const pName = partner?.name || couple?.partnerName || ''
  // 💞 عدّاد الكابل
  const [meter, setMeter] = useState(null)
  useEffect(() => {
    if (!couple?.partner) { setMeter(null); return }
    pb.send(`/api/kemet/couple/meter?uid=${encodeURIComponent(uid)}`, { method: 'GET', requestKey: null }).then((r) => setMeter(r?.level ? r : null)).catch(() => {})
  }, [uid, couple?.partner])
  return (
    <section className="me-duo">
      {couple ? (
        <button type="button" className="me-cp me-cp2" onClick={() => navigate(`/u/${couple.partner}`)}>
          <span className="me-cp-p"><Avatar text={(name || '؟').charAt(0)} c={colorIndex(uid)} size={88} round src={person?.avatar || self?.avatar} /><b>{name}</b></span>
          <span className={`me-cp-mid me-ring-${couple.ring || 1}`}><small>💍 الكابل</small><CoupleRing ring={couple.ring || 1} /><em>{ring?.name || 'خاتم'}{couple.since ? ' · ' + (Math.floor((Date.now() - couple.since) / 86400000) >= 1 ? `${ar(Math.floor((Date.now() - couple.since) / 86400000))} يوم` : 'من النهارده') : ''}</em></span>
          <span className="me-cp-p"><Avatar text={(pName || '؟').charAt(0)} c={colorIndex(couple.partner)} size={88} round src={partner?.avatar} /><b>{pName}</b></span>
        </button>
      ) : null}
      {couple && meter && (
        <div className="me-meter">
          <span className="me-meter-h"><b>💞 {meter.name}</b><small>مستوى {ar(meter.level)}</small></span>
          <span className="me-meter-bar"><i style={{ width: `${meter.pct}%` }} /></span>
          <small className="me-meter-sub">{meter.next ? `${ar(meter.pct)}% — فاضل ${ar(meter.next - meter.n)} 🪙 هدايا بينكم لـ«${meter.nextName}»` : 'وصلتوا لأعلى مستوى 👑'}</small>
        </div>
      )}
      {couple ? null : (
        <span className="me-cp me-cp-off">
          <span className="me-cp-p"><Avatar text={(name || '؟').charAt(0)} c={colorIndex(uid)} size={58} round src={person?.avatar} /></span>
          <span className="me-cp-mid"><small>💍 الكابل</small><em>{mine ? 'ادخل بروفايل حد ودوس «اطلب الارتباط»' : 'لسه مش مرتبط'}</em></span>
          <span className="me-cp-p"><i className="me-love-q">?</i></span>
        </span>
      )}
      {children}
      <SupPodium uid={uid} mine={mine} small compact={compact} />
    </section>
  )
}
