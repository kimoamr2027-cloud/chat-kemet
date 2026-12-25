// 🎬 الدخلات: المتجر، والحقيبة، والفيديو اللي بيشتغل لما العضو يدخل (واسمه على اللوحة في الآخر)
import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth.jsx'
import { ENTRIES, entryInfo } from '../entries.js'
import { usePerks, useMyPerks, myEntries, entryOf, buyEntry, wearEntry } from '../perks.js'
import { fmtCoins } from './Coins.jsx'
import { ar, tint } from '../utils.js'
import { useUser } from '../dm.js'
import { colorIndex } from '../rooms.js'
import { GiftBox } from './Shop2.jsx'
import { ChromaScene } from './ChromaVideo.jsx'
import { isCustomEntry, isPublicEntry, loadEntrySections, loadPublicEntries, useCustomEntry } from '../customEntries.js'
import { showSec } from '../chroma.js'

const daysLeft = (t) => Math.max(1, Math.ceil((t - Date.now()) / 86400000))

// الفيديو نفسه (ملء الشاشة): صورة العضو في الدايرة واسمه على اللوحة، كل واحد في وقته
// 🎯 «path»: مكان الحاجة (x, y, عرض — نسبة من الفيديو) في كذا لحظة، وبين اللحظات بنحسبها —
// ماشية على وقت الفيديو نفسه، فلو الكاميرا قرّبت أو بعدت الصورة والاسم بيمشوا معاها بالظبط
export function track(el, path, ms, fs) {
  if (!el || !path) return
  const n = path.length - 1
  if (ms < path[0][0] || ms > path[n][0]) { el.style.opacity = '0'; return }
  let i = 0
  while (i < n - 1 && ms > path[i + 1][0]) i++
  const a = path[i], b = path[Math.min(i + 1, n)]
  const k = b[0] > a[0] ? Math.min(1, Math.max(0, (ms - a[0]) / (b[0] - a[0]))) : 0
  const v = (j) => a[j] + (b[j] - a[j]) * k
  el.style.left = `${v(1)}%`; el.style.top = `${v(2)}%`; el.style.width = `${v(3)}%`
  if (fs) el.style.fontSize = `${v(3) * fs}cqw`
  el.style.opacity = '1'
}

// 🎬 الدخلة الخاصة (من لوحة الأدمن): الفيديو بخلفية خضرا بتتشال، واسم العضو تحت
function CustomEntryVideo({ id, name, onDone }) {
  const [c, done] = useCustomEntry(id)
  const [on, setOn] = useState(false)
  const fin = useRef(false)
  const end = () => { if (!fin.current) { fin.current = true; onDone?.() } }
  useEffect(() => { if (done && !c) end() }, [done, c]) // eslint-disable-line react-hooks/exhaustive-deps
  // لو الفيديو علّق مانفضلش مستنيين
  useEffect(() => {
    if (!c) return undefined
    const t = setTimeout(end, Math.min(30000, showSec({ dur: 10, ...c.cfg }) * 1000 + 4000))
    return () => clearTimeout(t)
  }, [c]) // eslint-disable-line react-hooks/exhaustive-deps
  // 🎵 الأغنية بتبدأ مع الفيديو وبتقف لما الدخلة تخلص (ولو المتصفح منع الصوت بتتسكت)
  const song = useRef(null)
  useEffect(() => {
    const a = song.current
    if (!on || !a) return undefined
    const k = c?.cfg || {}
    const s0 = k.s0 || 0, s1 = k.s1 > s0 ? k.s1 : 0, vol = (k.svol ?? 90) / 100
    a.volume = vol
    try { a.currentTime = s0 } catch { /* */ }
    a.play().catch(() => {})
    // ✂️ لو فيه نهاية: الصوت بيهدى في آخر نص ثانية ويقف
    const tick = () => { if (s1 && a.currentTime >= s1 - 0.5) { a.volume = Math.max(0, vol * (s1 - a.currentTime) / 0.5); if (a.currentTime >= s1) a.pause() } }
    a.addEventListener('timeupdate', tick)
    return () => { a.removeEventListener('timeupdate', tick); try { a.pause() } catch { /* */ } }
  }, [on]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!c) return null
  return (
    <div className="ent-fx ce-fx" aria-hidden="true">
      <div className="gc ce-gc">
        <ChromaScene src={c.video} cfg={c.cfg} sound={c.cfg?.sound !== false} onStart={() => setOn(true)} onEnd={end} onFail={end} />
      </div>
      {c.song && <audio ref={song} src={c.song} preload="auto" />}
      {name && <b className={`ce-name ${on ? 'on' : ''}`}>{String(name).slice(0, 18)}</b>}
    </div>
  )
}

export function EntryVideo(p) {
  return isCustomEntry(p.id) ? <CustomEntryVideo {...p} /> : <StockEntryVideo {...p} />
}

function StockEntryVideo({ id, uid, name, avatar, onDone }) {
  const e = entryInfo(id)
  const u = useUser(avatar ? null : uid || null)
  const src = avatar || u?.avatar
  const [bg, fg] = tint(colorIndex(uid || ''))
  const [face, setFace] = useState(false)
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
    const win = (w, set) => { if (!w?.at) return; ts.push(setTimeout(() => set(true), w.at[0]), setTimeout(() => set(false), w.at[1])) }
    win(e.face, setFace); win(e.plate, setPlate)
    return () => ts.forEach(clearTimeout)
  }, [start]) // eslint-disable-line react-hooks/exhaustive-deps
  // الصورة والاسم اللي ماشيين على «path»
  const faceEl = useRef(null)
  const plateEl = useRef(null)
  useEffect(() => {
    if (!e?.face?.path && !e?.plate?.path) return undefined
    let raf = 0
    const tick = () => {
      const v = vid.current
      if (v && !v.paused) { const ms = v.currentTime * 1000; track(faceEl.current, e.face?.path, ms); track(plateEl.current, e.plate?.path, ms, e.plate?.fs || 0.15) }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!e) return null
  return (
    <div className="ent-fx" aria-hidden="true">
      <div className="ent-box">
        <video ref={vid} src={e.video} playsInline preload="auto" onPlaying={() => setStart((x) => x || Date.now())} onEnded={() => onDone?.()} onError={() => onDone?.()} />
        {e.face && (
          <span ref={faceEl} className={`ent-face ${e.face.path ? 'trk' : face ? 'on' : ''}`} style={{ ...(e.face.path ? {} : { left: `${e.face.x}%`, top: `${e.face.y}%`, width: `${e.face.w}%` }), background: src ? undefined : bg, color: fg }}>
            {src ? <img src={src} alt="" /> : String(name || '؟').charAt(0)}
          </span>
        )}
        {e.plate && <b ref={plateEl} className={`ent-name ${e.plate.box ? 'box' : ''} ${e.plate.ink ? `ink-${e.plate.ink}` : ''} ${e.plate.path ? 'trk' : plate ? 'on' : ''}`} style={e.plate.path ? undefined : { left: `${e.plate.x}%`, top: `${e.plate.y}%`, width: `${e.plate.w}%` }}>{String(name || '').slice(0, 18)}</b>}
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
  const [catalog, setCatalog] = useState([])
  const [sections, setSections] = useState([])
  useEffect(() => {
    let active = true
    loadEntrySections().then((rows) => { if (active) setSections(rows) }).catch(() => {})
    loadPublicEntries().then((rows) => { if (active) setCatalog(rows) }).catch(() => {})
    return () => { active = false }
  }, [])
  // ⭐ خانة دخلات المشاهير (فاضية لحد ما فيديوهاتها توصل)
  const [sec, setSec0] = useState('all')
  const list = [...ENTRIES, ...catalog].filter((item) => sec === 'celeb' ? item.celeb : !item.celeb && (item.category || 'all') === sec)
  const e = list.find((item) => item.id === pick) || list[0]
  const selected = e?.id
  async function buy() {
    if (!admin && (wallet?.coins ?? 0) < e.price) return showToast('رصيدك مش مكفي 🪙')
    if (!window.confirm(`تشتري دخلة «${e.name}» بـ ${fmtCoins(e.price)} كوين لمدة ${ar(e.days)} يوم؟`)) return
    setBusy(true)
    try { await buyEntry(selected); showToast(`🎉 دخلة «${e.name}» بقت بتاعتك — هتشتغل كل ما تدخل غرفة`) } catch (err) { showToast(err?.response?.message || 'حصلت مشكلة، جرب تاني') }
    setBusy(false)
  }
  return (
    <div className="store">
      <div className="ent-secs" style={{ flexWrap: "wrap" }} role="tablist">
        <button type="button" role="tab" aria-selected={sec === 'all'} className={sec === 'all' ? 'on' : ''} onClick={() => setSec0('all')}>🎬 الدخلات العامة</button>
        {sections.map((section) => <button key={section.id} type="button" role="tab" aria-selected={sec === section.id} className={sec === section.id ? 'on' : ''} onClick={() => setSec0(section.id)}>{section.label}</button>)}
        <button type="button" role="tab" aria-selected={sec === 'celeb'} className={sec === 'celeb' ? 'on' : ''} onClick={() => setSec0('celeb')}>⭐ دخلات المشاهير</button>
      </div>
      {!list.length ? <p className="ent-soon">{sec === 'celeb' ? '⭐ دخلات المشاهير جاية قريب' : 'لسه مفيش دخلات في القسم ده'}</p> : <>
      <div className="ent-grid">
        {list.map((x) => (
          <button key={x.id} type="button" className={`ent-item ${selected === x.id ? 'on' : ''}`} onClick={() => setPick(x.id)}>
            {x.poster ? <img src={x.poster} alt="" /> : <span aria-hidden="true">🎬</span>}
            <b>{x.name}</b>
            <span><Coin size="sm" /> {fmtCoins(x.price)}</span>
            {on === x.id && <i className="fr-on">شغّالة</i>}
          </button>
        ))}
      </div>
      <button type="button" className="ent-try" onClick={() => setShow(selected)}>{e.celeb ? '▶️ شوف الدخلة' : '▶️ شوف الدخلة باسمك'}</button>
      <small className="store-note">{own[selected] ? `معاك — فاضل ${ar(daysLeft(own[selected]))} يوم` : `${ar(e.days)} يوم`}</small>
      {e.celeb && !admin ? (
        <p className="ent-celeb-note">⭐ دخلة مخصوصة للمشهور ده (صورته واسمه جواها) — لو عايز دخلة مشاهير باسمك كلّم الإدارة 👑</p>
      ) : <>
        <button type="button" className="btn-primary" disabled={busy} onClick={buy}>{own[selected] ? `جدّدها ${ar(e.days)} يوم` : 'اشتريها'} — <Coin size="sm" /> {admin ? 'ببلاش' : fmtCoins(e.price)}</button>
        {/* ⭐ الأدمن بيدي دخلة المشاهير لصاحبها برقمه */}
        {!isPublicEntry(selected) && <GiftBox kind="entry" item={e} wallet={wallet} admin={admin} showToast={showToast} Coin={Coin} startOpen={!!e.celeb} />}
      </>}
      <small className="store-note">الدخلة بتشتغل قدام كل اللي في الغرفة لما تدخل (الغرف الصوتية والحفلات)، واسمك بيتكتب على اللوحة في آخرها. اللي بتشتريه بيروح الحقيبة 🎒 وتقدر توقفه أو تشغّله.</small>
      </>}
      {show && <EntryVideo id={show} uid={user.uid} name={profile?.name || 'اسمك'} avatar={profile?.avatar} onDone={() => setShow(null)} />}
    </div>
  )
}

// 🎒 دخلاتي (جوه الحقيبة)
export function EntryBag({ showToast }) {
  const { user, profile } = useAuth()
  const all = useMyPerks(user.uid)
  const own = myEntries(all, user.uid)
  const on = entryOf(all, user.uid)
  const ids = Object.keys(own).filter((id) => entryInfo(id) || isCustomEntry(id))
  const [show, setShow] = useState(null)
  const set = (id) => wearEntry(id).then(() => showToast(id ? '🎬 شغّلت الدخلة' : 'وقّفت الدخلة')).catch((e) => showToast(e?.response?.message || 'حصلت مشكلة'))
  return (
    <>
      <p className="store-h">🎬 دخلاتي</p>
      {ids.length === 0 ? <small className="store-note">لسه ماشتريتش دخلات — شوفها في «🎬 دخلات».</small> : (
        <div className="bag-list">
          {ids.map((id) => (
            <div key={id} className={`bag-row ${on === id ? 'on' : ''}`}>
              {isCustomEntry(id) ? <CustomBagFace id={id} onPlay={() => setShow(id)} /> : <>
                <img className="ent-bag-ic" src={entryInfo(id).poster} alt="" />
                <span><b>{entryInfo(id).name}</b><small>فاضل {ar(daysLeft(own[id]))} يوم</small></span>
              </>}
              {isCustomEntry(id) && <small className="ce-bag-left">فاضل {ar(daysLeft(own[id]))} يوم</small>}
              {on === id
                ? <button type="button" className="pill-btn" onClick={() => set('')}>وقّفها</button>
                : <button type="button" className="pill-btn pill-gold" onClick={() => set(id)}>شغّلها</button>}
            </div>
          ))}
        </div>
      )}
      {show && <EntryVideo id={show} uid={user.uid} name={profile?.name} onDone={() => setShow(null)} />}
    </>
  )
}

// ⭐ الدخلة الخاصة في الحقيبة: صورتها واسمها، ودوسة عليها بتشغّلها
function CustomBagFace({ id, onPlay }) {
  const [c] = useCustomEntry(id)
  return (
    <button type="button" className="ce-bag" onClick={onPlay}>
      {c?.poster ? <img className="ent-bag-ic" src={c.poster} alt="" /> : <i className="ent-bag-ic ce-bag-ic">🎬</i>}
      <span><b>⭐ {c?.name || 'دخلتك الخاصة'}</b><small>▶️ دوس تشوفها</small></span>
    </button>
  )
}
