// 👤 راس البروفايل بشكل «أنا»: صورة كبيرة بالإطار، الاسم دهب، الـID، والأرقام جوه نفس الكارت
// + كارت الكابل والداعمين — نفس الشكل في «أنا» وبروفايل أي عضو وكارت العضو في الغرفة
import { useNavigate } from 'react-router-dom'
import { Avatar, IdChip, Sheet } from './ui.jsx'
import { SupPodium } from './Supporters.jsx'
import { useUser } from '../dm.js'
import { useCouple, ringInfo, relInfo, frameOf, usePerks, breakUp } from '../perks.js'
import { frameInfo } from './Frames.jsx'
import CoupleFrame from './CoupleFrame.jsx'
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

// ❤️ قلب الكابل 3D: بينبض ويلف شوية، بلمعة وقلوب طالعة — لونه حسب نوع الخاتم (فضة/دهب/ألماظ)
// الصورة: public/couple/heart.webp (قلب ياقوت بإطار دهب متحرك، tools/couple/make.py) — والرسمة بالكود احتياطي لو الصورة ماحمّلتش
const HEART_TONES = { 1: ['#FFD6E4', '#FF6FA3', '#9C1C4E'], 2: ['#FFB3C8', '#F0245E', '#7A0A2C'], 3: ['#FFE0F0', '#FF3D8B', '#6A0F5C'] }
const HEART_D = 'M50 88 C20 66 6 50 6 32 C6 18 17 8 30 8 C39 8 46 13 50 20 C54 13 61 8 70 8 C83 8 94 18 94 32 C94 50 80 66 50 88 Z'
export function CoupleRing({ ring = 1 }) {
  const [a, b, c] = HEART_TONES[ring] || HEART_TONES[1]
  const id = `ch${ring}`
  const [img, setImg] = useState(true)
  return (
    <span className={`cring cring-${ring}`} aria-hidden="true">
      <span className="cring-glow" />
      <span className="cring-spin">
        {img ? <img className="cring-img" src={`${import.meta.env.BASE_URL}couple/heart.webp`} alt="" onError={() => setImg(false)} /> : (
        <svg viewBox="0 0 100 100" className="cring-svg">
          <defs>
            <radialGradient id={`${id}f`} cx=".38" cy=".3" r=".8"><stop offset="0" stopColor={a} /><stop offset=".45" stopColor={b} /><stop offset="1" stopColor={c} /></radialGradient>
            <linearGradient id={`${id}r`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFF1B0" /><stop offset=".5" stopColor="#E9B23A" /><stop offset="1" stopColor="#7A4E0A" /></linearGradient>
          </defs>
          {/* سُمك القلب (ضهره) علشان يبان مجسم */}
          <path d={HEART_D} fill={c} transform="translate(2.5 3.5)" />
          <path d={HEART_D} fill={`url(#${id}f)`} stroke={`url(#${id}r)`} strokeWidth={ring === 1 ? 1.5 : 3} />
          {/* لمعة */}
          <path d="M22 22 C28 15 38 16 41 23 C34 21 27 24 23 31 Z" fill="#fff" fillOpacity=".75" />
          <ellipse cx="70" cy="26" rx="6" ry="3.5" fill="#fff" fillOpacity=".35" transform="rotate(25 70 26)" />
          {ring === 3 && <path d="M50 40 L56 48 L50 60 L44 48 Z" fill="#BFF3FF" stroke="#fff" strokeWidth=".8" />}
        </svg>)}
      </span>
      <span className="cring-shine" />
      <b className="cring-h cring-h1">❤</b><b className="cring-h cring-h2">❤</b><b className="cring-h cring-h3">❤</b>
    </span>
  )
}

// 💔 فك الارتباط من بروفايلك: بتأكيد، والسيرفر هو اللي بيفك الطرفين
function BreakUp({ partnerName, showToast }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const go = async () => {
    setBusy(true)
    try { await breakUp(); showToast?.('💔 الارتباط اتفك'); setOpen(false) } catch (e) { showToast?.(e?.response?.message || e?.message || 'حصلت مشكلة، جرّب تاني') }
    setBusy(false)
  }
  return (
    <>
      <button type="button" className="me-cp-break" onClick={() => setOpen(true)}>💔 فك الارتباط</button>
      {open && (
        <Sheet onClose={() => !busy && setOpen(false)}>
          <div className="cp-break">
            <b className="cp-break-ic">💔</b>
            <h3>متأكد إنك عايز تفك الارتباط مع {partnerName || 'شريكك'}؟</h3>
            <p>الخاتم هيتشال من عندكم انتو الاتنين، وهيوصله إشعار. الكوينز اللي اتدفعت في الخاتم مش بترجع.</p>
            <div className="cp-break-btns">
              <button type="button" className="btn-outline" disabled={busy} onClick={() => setOpen(false)}>لا، خلّيني</button>
              <button type="button" className="btn cp-break-go" disabled={busy} onClick={go}>{busy ? '...' : 'أيوه، فك الارتباط'}</button>
            </div>
          </div>
        </Sheet>
      )}
    </>
  )
}

export function CoupleDuo({ uid, person, mine, children, compact, showToast, noSup }) {
  const navigate = useNavigate()
  const couple = useCouple(uid)
  const ring = couple && ringInfo(couple.ring)
  const rel = relInfo(couple?.rel)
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
          <span className="me-cp-p"><CoupleFrame ring={couple.ring || 1}><Avatar text={(name || '؟').charAt(0)} c={colorIndex(uid)} size={96} round src={person?.avatar || self?.avatar} /></CoupleFrame><b>{name || '...'}</b></span>
          <span className={`me-cp-mid me-ring-${couple.ring || 1}`}><small>{rel.icon} {rel.name}</small><CoupleRing ring={couple.ring || 1} /><em>{ring?.name || 'خاتم'}{couple.since ? ' · ' + (Math.floor((Date.now() - couple.since) / 86400000) >= 1 ? `${ar(Math.floor((Date.now() - couple.since) / 86400000))} يوم` : 'من النهارده') : ''}</em></span>
          <span className="me-cp-p"><CoupleFrame ring={couple.ring || 1}><Avatar text={(pName || '؟').charAt(0)} c={colorIndex(couple.partner)} size={96} round src={partner?.avatar} /></CoupleFrame><b>{pName || '...'}</b></span>
        </button>
      ) : null}
      {couple && <span className={`cp-rel cp-rel-${rel.id}`}>{rel.icon} {rel.name}</span>}
      {couple && mine && <BreakUp partnerName={pName} showToast={showToast} />}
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
          <span className="me-cp-mid me-ring-1 me-cp-wait"><small>💞 الكابل</small><CoupleRing ring={1} /><em>{mine ? 'ادخل بروفايل حد ودوس «اطلب الارتباط»' : 'لسه مش مرتبط'}</em></span>
          <span className="me-cp-p"><i className="me-love-q">?</i></span>
        </span>
      )}
      {children}
      {!noSup && <SupPodium uid={uid} mine={mine} small compact={compact} />}
    </section>
  )
}
