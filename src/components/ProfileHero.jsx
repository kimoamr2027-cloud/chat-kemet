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

export function CoupleDuo({ uid, person, mine, children, compact }) {
  const navigate = useNavigate()
  const couple = useCouple(uid)
  const ring = couple && ringInfo(couple.ring)
  const partner = useUser(couple?.partner || null)
  const name = person?.name || ''
  // 💞 عدّاد الكابل
  const [meter, setMeter] = useState(null)
  useEffect(() => {
    if (!couple?.partner) { setMeter(null); return }
    pb.send(`/api/kemet/couple/meter?uid=${encodeURIComponent(uid)}`, { method: 'GET', requestKey: null }).then((r) => setMeter(r?.level ? r : null)).catch(() => {})
  }, [uid, couple?.partner])
  return (
    <section className="me-duo">
      {couple ? (
        <button type="button" className="me-cp" onClick={() => navigate(`/u/${couple.partner}`)}>
          <span className="me-cp-p"><Avatar text={(name || '؟').charAt(0)} c={colorIndex(uid)} size={58} round src={person?.avatar} /><b>{name}</b></span>
          <span className={`me-cp-mid me-ring-${couple.ring || 1}`}><small>💍 الكابل</small><i>{ring?.icon || '💍'}</i><em>{ring?.name || 'خاتم'}{couple.since ? ' · ' + (Math.floor((Date.now() - couple.since) / 86400000) >= 1 ? `${ar(Math.floor((Date.now() - couple.since) / 86400000))} يوم` : 'من النهارده') : ''}</em></span>
          <span className="me-cp-p"><Avatar text={(couple.partnerName || '؟').charAt(0)} c={colorIndex(couple.partner)} size={58} round src={partner?.avatar} /><b>{couple.partnerName}</b></span>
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
