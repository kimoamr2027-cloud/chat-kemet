// 👤 البروفايل الجديد (التصميم «أ» الملكي الغامق): غلاف + صورة في النص + شارات في سطر + أرقام + زراير فوق + تابات
// نفس الشكل في «صفحتي» وبروفايل أي عضو — والوظايف نفسها (متابعة، خاص، صداقة، خاتم، أدمن...) زي ما هي
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Avatar, IdChip, Sheet } from './ui.jsx'
import { colorIndex } from '../rooms.js'
import { ar } from '../utils.js'
import { pb } from '../pb/client.js'
import { giftOf } from '../gifts.js'
import { useVip, VIP_LEVELS } from '../vip.js'
import { useCouple, relInfo } from '../perks.js'
import { LvChip } from '../levels.jsx'
import { useWeekTop, WeekChip } from '../weektop.jsx'
import { useStars } from '../stars.js'
import { SongButton } from './ProfileSong.jsx'
import { compressImage } from '../media.js'

const BASE = import.meta.env.BASE_URL
const IS_PB = import.meta.env.VITE_BACKEND === 'pb'
const DEFAULT_COVER = `${BASE}skins/purple.webp`

// 🖼 الغلاف: ملف على السيرفر (مش جوه بيانات العضو علشان القوايم ماتتقلش)
export function coverUrl(person) {
  if (!IS_PB || !person?.cover || !person?.collectionId) return DEFAULT_COVER
  try { return pb.files.getURL(person, person.cover, { thumb: '720x0' }) } catch { return DEFAULT_COVER }
}
async function uploadCover(uid, file) {
  const { dataUrl } = await compressImage(file, 1080, 900000)
  const blob = await (await fetch(dataUrl)).blob()
  const fd = new FormData()
  fd.append('cover', blob, 'cover.jpg')
  return pb.collection('users').update(uid, fd)
}

export function ProfileV3Head({ uid, person, mine, online, showToast, onBack, onMenu, onFace, badge, chips, extra, stats, guest }) {
  const name = person?.name || '...'
  const vip = useVip(uid)
  const couple = useCouple(uid)
  const wtop = useWeekTop()
  const { isStar } = useStars()
  const [busy, setBusy] = useState(false)
  const [cover, setCover] = useState(null)
  const file = useRef(null)
  const pickCover = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setBusy(true)
    try { const r = await uploadCover(uid, f); setCover(coverUrl(r)); showToast?.('🖼 الغلاف اتغيّر') } catch (er) { showToast?.(er?.response?.message || 'الصورة ماترفعتش، جرّب صورة تانية') }
    setBusy(false)
  }
  const fem = person?.gender === 'female'
  return (
    <section className="pv3-head">
      <div className="pv3-cover" style={{ backgroundImage: `url(${cover || coverUrl(person)})` }} />
      <div className="pv3-bar">
        {onBack ? <button type="button" className="pv3-round" aria-label="رجوع" onClick={onBack}>›</button> : <span />}
        {onMenu}
      </div>
      {mine && IS_PB && !guest && (
        <>
          <button type="button" className="pv3-cover-btn" disabled={busy} onClick={() => file.current?.click()}>{busy ? '⏳ بيترفع...' : '📷 غيّر الغلاف'}</button>
          <input ref={file} type="file" accept="image/*" hidden onChange={pickCover} />
        </>
      )}
      <div className="pv3-hero">
        <button type="button" className="pv3-face" onClick={onFace} aria-label="الصورة">
          <Avatar text={name.charAt(0)} c={colorIndex(uid)} size={116} round src={person?.avatar} uid={uid} />
          {online && <span className="pv3-online" aria-label="متصل" />}
        </button>
        <h1 className="pv3-name">{badge}{name}</h1>
        <div className="pv3-chips">
          {vip > 0 && <span className="pv3-chip pv3-vip"><img src={`${BASE}vip/vip${vip}S.webp`} alt="" />VIP {VIP_LEVELS[vip - 1]?.name || ar(vip)}</span>}
          <LvChip uid={uid} always />
          {couple && <span className="pv3-chip">{relInfo(couple.rel).icon} {relInfo(couple.rel).id === 'couple' ? `${fem ? 'مرتبطة' : 'مرتبط'} بـ` : relInfo(couple.rel).label(fem)} {couple.partnerName}</span>}
          {person?.gender && <span className="pv3-chip">{fem ? '♀' : '♂'}{person?.age > 0 ? ` ${ar(person.age)}` : fem ? ' أنثى' : ' ذكر'}</span>}
          {person?.city && <span className="pv3-chip">📍 {person.city}</span>}
          {wtop?.uid === uid && <WeekChip />}
          {isStar(uid) && <span className="pv3-chip">⭐ مشهور</span>}
          {chips}
        </div>
        <IdChip num={person?.num} vip={person?.numVip} onCopied={() => showToast?.('📋 اتنسخ الرقم')} />
        {person?.bio && <p className="pv3-bio">{person.bio}</p>}
        {extra}
        <SongButton uid={uid} mine={mine} />
      </div>
      {stats && (
        <div className="pv3-stats" style={{ gridTemplateColumns: `repeat(${stats.length}, 1fr)` }}>
          {stats.map(([n, label, go, dot]) => (
            <button key={label} type="button" onClick={go} disabled={!go}><b>{n}{dot && <i className="me-dot" />}</b><small>{label}</small></button>
          ))}
        </div>
      )}
    </section>
  )
}

// التابات: نبذة / الهدايا / الكابل / الداعمين
export function ProfileTabs({ tabs, start }) {
  const [t, setT] = useState(start || tabs[0][0])
  const cur = tabs.find((x) => x[0] === t) || tabs[0]
  return (
    <>
      <div className="pv3-tabs" role="tablist">
        {tabs.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={t === id} className={t === id ? 'on' : ''} onClick={() => setT(id)}>{label}</button>)}
      </div>
      <div className="pv3-tab" role="tabpanel">{cur[2]}</div>
    </>
  )
}

// ⋯ باقي الأكشنز في شيت صغير
export function MoreSheet({ open, onClose, children }) {
  if (!open) return null
  return <Sheet onClose={onClose}><span className="grabber" aria-hidden="true" /><div className="pv3-more">{children}</div></Sheet>
}

// 🎁 حيطة الهدايا: كل الهدايا اللي جاتله وعدد كل نوع، وتدوس على الهدية تعرف مين بعتها
export function GiftWall({ uid, name, mine }) {
  const [list, setList] = useState(null)
  const [pick, setPick] = useState(null)
  const [from, setFrom] = useState(null)
  useEffect(() => { pb.send(`/api/kemet/giftwall?uid=${encodeURIComponent(uid)}`, { method: 'GET', requestKey: null }).then(setList).catch(() => setList([])) }, [uid])
  useEffect(() => {
    if (!pick) return
    setFrom(null)
    pb.send(`/api/kemet/giftwall/from?uid=${encodeURIComponent(uid)}&gift=${encodeURIComponent(pick)}`, { method: 'GET' }).then(setFrom).catch(() => setFrom([]))
  }, [pick, uid])
  const items = (list || []).filter((x) => giftOf(x.gift))
  const count = items.reduce((a, x) => a + x.n, 0)
  const g = pick && giftOf(pick)
  return (
    <div className="pv3-card">
      <h4>🎁 حيطة الهدايا {list !== null && <small>{ar(count)} هدية</small>}</h4>
      {list === null ? <p className="pv3-empty">بيحمّل...</p> : !items.length ? <p className="pv3-empty">{mine ? '🎁 أول هدية تجيلك هتظهر هنا' : `🎁 ابعت لـ ${name} أول هدية وتظهر هنا`}</p> : (
        <div className="pv3-gw">
          {items.map((x) => {
            const gi = giftOf(x.gift)
            return (
              <button key={x.gift} type="button" onClick={() => setPick(x.gift)} aria-label={`${gi.name} ×${x.n}`}>
                <em>×{ar(x.n)}</em>
                <span>{gi.img ? <img src={gi.img} alt="" loading="lazy" /> : gi.e}</span>
                <small>{gi.name}</small>
              </button>
            )
          })}
        </div>
      )}
      {g && (
        <Sheet onClose={() => setPick(null)}>
          <span className="grabber" aria-hidden="true" />
          <div className="gw-pick"><span className="gw-ic gw-ic-big">{g.img ? <img src={g.img} alt="" /> : g.e}</span><h2 className="sheet-title">{g.name}</h2></div>
          <p className="sheet-sub">مين بعت «{g.name}» لـ {name}</p>
          {from === null ? <p className="game-hint">بيحمّل...</p> : from.map((s, i) => (
            <Link key={s.uid} to={`/u/${s.uid}`} className="top-member" onClick={() => setPick(null)}><span className="top-rank">{['🥇', '🥈', '🥉'][i] || ar(i + 1)}</span><span className="top-name">{s.name}</span><span className="hbar-val">×{ar(s.n)}</span></Link>
          ))}
        </Sheet>
      )}
    </div>
  )
}
