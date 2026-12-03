// 🎬 الدخلات: المتجر، والحقيبة، والفيديو اللي بيشتغل لما العضو يدخل (واسمه على اللوحة في الآخر)
import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth.jsx'
import { ENTRIES, entryInfo } from '../entries.js'
import { usePerks, myEntries, entryOf, buyEntry, wearEntry } from '../perks.js'
import { fmtCoins } from './Coins.jsx'
import { ar, tint } from '../utils.js'
import { useUser } from '../dm.js'
import { colorIndex } from '../rooms.js'
import { GiftBox } from './Shop2.jsx'

const daysLeft = (t) => Math.max(1, Math.ceil((t - Date.now()) / 86400000))

// الفيديو نفسه (ملء الشاشة): صورة العضو في الدايرة واسمه على اللوحة، كل واحد في وقته
// مكان الصورة: ثابت، أو بيتحرك من مكانه لـ «to» على طول وقت ظهورها (لو الكاميرا بتقرّب)
function faceAt(f, move) {
  const p = move && f.to ? f.to : f
  const st = { left: `${p.x}%`, top: `${p.y}%`, width: `${p.w}%` }
  if (f.to) { const d = f.at[1] - f.at[0]; st.transition = `opacity .3s, transform .35s cubic-bezier(.2,.8,.3,1.2), left ${d}ms cubic-bezier(.35,0,.75,1), top ${d}ms cubic-bezier(.35,0,.75,1), width ${d}ms cubic-bezier(.35,0,.75,1)` }
  return st
}

export function EntryVideo({ id, uid, name, avatar, onDone }) {
  const e = entryInfo(id)
  const u = useUser(avatar ? null : uid || null)
  const src = avatar || u?.avatar
  const [bg, fg] = tint(colorIndex(uid || ''))
  const [face, setFace] = useState(false)
  const [fmove, setFmove] = useState(false) // الصورة بتتحرك وتكبر مع الكاميرا
  // 🔊 الدخلة بصوتها — ولو المتصفح منع الصوت (مفيش لمسة قبلها) بتشتغل من غير صوت بدل ما تقف
  const vid = useRef(null)
  useEffect(() => {
    const v = vid.current
    if (!v) return
    v.muted = false; v.volume = 0.9
    v.play().catch(() => { v.muted = true; v.play().catch(() => onDone?.()) })
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  const [plate, setPlate] = useState(false)
  const [start, setStart] = useState(0)
  useEffect(() => {
    if (!e) return onDone?.()
    const t = setTimeout(() => onDone?.(), e.ms + 1500) // لو الفيديو علّق مانفضلش مستنيين
    return () => clearTimeout(t)
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  // الوقت بيتحسب من أول ما الفيديو يبدأ فعلًا
  useEffect(() => {
    if (!start || !e) return
    const ts = []
    const win = (w, set) => { if (!w) return; ts.push(setTimeout(() => set(true), w.at[0]), setTimeout(() => set(false), w.at[1])) }
    win(e.face, setFace); win(e.plate, setPlate)
    if (e.face?.to) ts.push(setTimeout(() => setFmove(true), e.face.at[0] + 40))
    return () => ts.forEach(clearTimeout)
  }, [start]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!e) return null
  return (
    <div className="ent-fx" aria-hidden="true">
      <div className="ent-box">
        <video ref={vid} src={e.video} playsInline preload="auto" onPlaying={() => setStart((x) => x || Date.now())} onEnded={() => onDone?.()} onError={() => onDone?.()} />
        {e.face && (
          <span className={`ent-face ${face ? 'on' : ''}`} style={{ ...faceAt(e.face, fmove), background: src ? undefined : bg, color: fg }}>
            {src ? <img src={src} alt="" /> : String(name || '؟').charAt(0)}
          </span>
        )}
        {e.plate && <b className={`ent-name ${e.plate.box ? 'box' : ''} ${plate ? 'on' : ''}`} style={{ left: `${e.plate.x}%`, top: `${e.plate.y}%`, width: `${e.plate.w}%` }}>{String(name || '').slice(0, 18)}</b>}
      </div>
    </div>
  )
}

export function EntryShop({ wallet, admin, showToast, Coin }) {
  const { user, profile } = useAuth()
  const all = usePerks()
  const own = myEntries(all, user.uid)
  const on = entryOf(all, user.uid)
  const [pick, setPick] = useState(ENTRIES[0].id)
  const [busy, setBusy] = useState(false)
  const [show, setShow] = useState(null)
  const e = entryInfo(pick)
  async function buy() {
    if (!admin && (wallet?.coins ?? 0) < e.price) return showToast('رصيدك مش مكفي 🪙')
    if (!window.confirm(`تشتري دخلة «${e.name}» بـ ${fmtCoins(e.price)} كوين لمدة ${ar(e.days)} يوم؟`)) return
    setBusy(true)
    try { await buyEntry(pick); showToast(`🎉 دخلة «${e.name}» بقت بتاعتك — هتشتغل كل ما تدخل غرفة`) } catch (err) { showToast(err?.response?.message || 'حصلت مشكلة، جرب تاني') }
    setBusy(false)
  }
  return (
    <div className="store">
      <div className="ent-grid">
        {ENTRIES.map((x) => (
          <button key={x.id} type="button" className={`ent-item ${pick === x.id ? 'on' : ''}`} onClick={() => setPick(x.id)}>
            <img src={x.poster} alt="" />
            <b>{x.name}</b>
            <span><Coin size="sm" /> {fmtCoins(x.price)}</span>
            {on === x.id && <i className="fr-on">شغّالة</i>}
          </button>
        ))}
      </div>
      <button type="button" className="ent-try" onClick={() => setShow(pick)}>▶️ شوف الدخلة باسمك</button>
      <small className="store-note">{own[pick] ? `معاك — فاضل ${ar(daysLeft(own[pick]))} يوم` : `${ar(e.days)} يوم`}</small>
      <button type="button" className="btn-primary" disabled={busy} onClick={buy}>{own[pick] ? `جدّدها ${ar(e.days)} يوم` : 'اشتريها'} — <Coin size="sm" /> {admin ? 'ببلاش' : fmtCoins(e.price)}</button>
      <GiftBox kind="entry" item={e} wallet={wallet} admin={admin} showToast={showToast} Coin={Coin} />
      <small className="store-note">الدخلة بتشتغل قدام كل اللي في الغرفة لما تدخل (الغرف الصوتية وغرف الدردشة)، واسمك بيتكتب على اللوحة في آخرها. اللي بتشتريه بيروح الحقيبة 🎒 وتقدر توقفه أو تشغّله.</small>
      {show && <EntryVideo id={show} uid={user.uid} name={profile?.name || 'اسمك'} avatar={profile?.avatar} onDone={() => setShow(null)} />}
    </div>
  )
}

// 🎒 دخلاتي (جوه الحقيبة)
export function EntryBag({ showToast }) {
  const { user } = useAuth()
  const all = usePerks()
  const own = myEntries(all, user.uid)
  const on = entryOf(all, user.uid)
  const ids = Object.keys(own).filter((id) => entryInfo(id))
  const set = (id) => wearEntry(id).then(() => showToast(id ? `🎬 شغّلت دخلة «${entryInfo(id).name}»` : 'وقّفت الدخلة')).catch((e) => showToast(e?.response?.message || 'حصلت مشكلة'))
  return (
    <>
      <p className="store-h">🎬 دخلاتي</p>
      {ids.length === 0 ? <small className="store-note">لسه ماشتريتش دخلات — شوفها في «🎬 دخلات».</small> : (
        <div className="bag-list">
          {ids.map((id) => (
            <div key={id} className={`bag-row ${on === id ? 'on' : ''}`}>
              <img className="ent-bag-ic" src={entryInfo(id).poster} alt="" />
              <span><b>{entryInfo(id).name}</b><small>فاضل {ar(daysLeft(own[id]))} يوم</small></span>
              {on === id
                ? <button type="button" className="pill-btn" onClick={() => set('')}>وقّفها</button>
                : <button type="button" className="pill-btn pill-gold" onClick={() => set(id)}>شغّلها</button>}
            </div>
          ))}
        </div>
      )}
    </>
  )
}
