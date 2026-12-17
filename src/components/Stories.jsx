// 📸 الحالات: شريط الدواير فوق «حالاتي» + عرض الحالة على الشاشة كلها + تنزيل حالة جديدة
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Sheet } from './ui.jsx'
import { Face } from './PostCard.jsx'
import { useAuth, isGuest } from '../auth.jsx'
import { isAdminUid } from '../roles.js'
import { ago } from '../notifs.js'
import { ar } from '../utils.js'
import { sendDM } from '../dm.js'
import { STORY_BGS, storyImg, useStories, createStory, viewStory, storyViewers, deleteStory, reportStory } from '../stories.js'
import './stories.css'

const SHOW_MS = 5500

export default function StoriesBar({ showToast }) {
  const { user, profile } = useAuth()
  const { groups, reload, markSeen } = useStories()
  const [open, setOpen] = useState(null) // رقم المجموعة اللي مفتوحة
  const [compose, setCompose] = useState(false)
  const guest = isGuest(user, profile)
  const mine = groups?.find((g) => g.uid === user.uid)
  const others = (groups || []).filter((g) => g.uid !== user.uid)
  const list = mine ? [mine, ...others] : others
  const add = () => (guest ? showToast('سجّل حسابك الأول علشان تنزّل حالة 📸') : setCompose(true))
  return (
    <>
      <div className="st-bar" role="list" aria-label="الحالات">
        <div className="st-item" role="listitem">
          <button type="button" className={`st-ring ${mine ? (mine.unseen ? 'on' : 'seen') : 'none'}`} aria-label={mine ? 'حالتك' : 'نزّل حالة'}
            onClick={() => (mine ? setOpen(0) : add())}>
            <Face uid={user.uid} name={profile?.name} size={56} />
          </button>
          <button type="button" className="st-plus" aria-label="حالة جديدة" onClick={add}>＋</button>
          <span className="st-name">حالتك</span>
        </div>
        {others.map((g) => (
          <div className="st-item" role="listitem" key={g.uid}>
            <button type="button" className={`st-ring ${g.unseen ? 'on' : 'seen'}`} aria-label={`حالة ${g.name}`} onClick={() => setOpen(list.indexOf(g))}>
              <Face uid={g.uid} name={g.name} size={56} />
            </button>
            <span className="st-name">{g.name}</span>
          </div>
        ))}
        {groups && others.length === 0 && <p className="st-empty">لسه مفيش حالات… نزّل أول حالة 📸</p>}
      </div>
      {open !== null && list[open] && (
        <Viewer groups={list} start={open} onClose={() => { setOpen(null); reload() }} onSeen={markSeen} showToast={showToast} />
      )}
      {compose && <Composer onClose={() => setCompose(false)} showToast={showToast} onDone={() => { setCompose(false); showToast('📸 الحالة نزلت، هتفضل 24 ساعة'); reload() }} />}
    </>
  )
}

function Viewer({ groups, start, onClose, onSeen, showToast }) {
  const { user, profile, roles } = useAuth()
  const [gi, setGi] = useState(start)
  const g = groups[gi]
  const firstUnseen = (grp) => Math.max(0, grp.items.findIndex((x) => !x.seen))
  const [ii, setIi] = useState(() => firstUnseen(groups[start]))
  const [paused, setPaused] = useState(false)
  const [ready, setReady] = useState(false)
  const [liked, setLiked] = useState({})
  const [reply, setReply] = useState('')
  const [menu, setMenu] = useState(false)
  const [viewers, setViewers] = useState(null)
  const [gone, setGone] = useState({})
  const items = g ? g.items.filter((x) => !gone[x.id]) : []
  const s = items[ii]
  const mine = g?.uid === user.uid
  const admin = isAdminUid(roles, user.uid)
  const guest = isGuest(user, profile)
  const prog = useRef(null)
  const startAt = useRef(0)
  const spent = useRef(0)

  const next = () => {
    if (ii + 1 < items.length) setIi(ii + 1)
    else if (gi + 1 < groups.length) { setGi(gi + 1); setIi(firstUnseen(groups[gi + 1])) }
    else onClose()
  }
  const prev = () => {
    if (ii > 0) setIi(ii - 1)
    else if (gi > 0) { setGi(gi - 1); setIi(0) }
  }

  // علّم إني شفتها
  useEffect(() => {
    if (!s) return
    setReady(!s.image)
    spent.current = 0
    if (!mine && !s.seen) { onSeen(s.id); viewStory(s.id).catch(() => {}) }
  }, [s?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // العدّاد: بيقف لو ضاغط أو فيه شيت مفتوحة أو الصورة لسه بتحمّل
  const hold = paused || menu || !!viewers || !ready || reply.length > 0
  useEffect(() => {
    if (!s || hold) return
    startAt.current = Date.now()
    let raf
    const tick = () => {
      const p = Math.min(1, (spent.current + Date.now() - startAt.current) / SHOW_MS)
      if (prog.current) prog.current.style.transform = `scaleX(${p})`
      if (p >= 1) { spent.current = 0; next(); return }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); spent.current += Date.now() - startAt.current }
  }, [s?.id, hold]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])

  if (!g || !s) return null
  const isLiked = liked[s.id] ?? s.liked
  const like = () => {
    if (guest) return showToast('سجّل حسابك الأول علشان تعمل لايك ❤️')
    const on = !isLiked
    setLiked((l) => ({ ...l, [s.id]: on }))
    viewStory(s.id, on).catch((e) => { setLiked((l) => ({ ...l, [s.id]: !on })); showToast(e?.response?.message || 'حصلت مشكلة') })
  }
  const send = async (e) => {
    e.preventDefault()
    const t = reply.trim()
    if (!t) return
    if (guest) return showToast('سجّل حسابك الأول علشان ترد ✉️')
    try {
      await sendDM({ me: user.uid, other: g.uid, kind: 'text', text: t, replyTo: { who: 'حالة ' + g.name, text: s.text || '📷 صورة' } })
      setReply(''); showToast('✉️ ردك وصل في الرسايل')
    } catch (err) { showToast(err?.code === 'permission-denied' ? 'مش بيستقبل رسايل منك' : (err?.response?.message || 'حصلت مشكلة')) }
  }
  const remove = () => {
    setMenu(false)
    deleteStory(s.id).then(() => {
      showToast('اتمسحت الحالة')
      setGone((x) => ({ ...x, [s.id]: true }))
      if (items.length <= 1) onClose(); else if (ii >= items.length - 1) setIi(ii - 1)
    }).catch((e) => showToast(e?.response?.message || 'حصلت مشكلة'))
  }
  const report = () => { setMenu(false); reportStory(s.id).then(() => showToast('🛡 البلاغ وصل للإدارة، شكراً')).catch(() => showToast('حصلت مشكلة')) }
  const openViewers = () => { setViewers([]); storyViewers(s.id).then((r) => setViewers(r.viewers || [])).catch(() => setViewers([])) }
  const img = storyImg(s)

  return (
    <div className="st-view" role="dialog" aria-modal="true" aria-label={`حالة ${g.name}`}>
      <div className="st-stage" style={img ? undefined : { background: STORY_BGS[s.bg] || STORY_BGS.gold }}>
        {img && <img key={s.id} className="st-img" src={img} alt="" onLoad={() => setReady(true)} onError={() => setReady(true)} />}
        {img && s.text && <p className="st-cap" dir="auto">{s.text}</p>}
        {!img && <p className="st-text" dir="auto">{s.text}</p>}
        {!ready && <i className="st-spin" aria-hidden="true" />}
      </div>
      {/* الدوس: الشمال = اللي بعده، اليمين = اللي قبله (عربي)، والضغط المستمر بيوقف */}
      <div className="st-taps" onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} onPointerLeave={() => setPaused(false)}>
        <button type="button" aria-label="الحالة اللي قبلها" onClick={prev} />
        <button type="button" aria-label="الحالة اللي بعدها" onClick={next} />
      </div>
      <div className="st-top">
        <div className="st-bars">
          {items.map((x, i) => (
            <span key={x.id}><i ref={i === ii ? prog : null} style={{ transform: `scaleX(${i < ii ? 1 : 0})` }} /></span>
          ))}
        </div>
        <div className="st-head">
          <Link to={`/u/${g.uid}`} className="st-who" onClick={onClose}>
            <Face uid={g.uid} name={g.name} size={36} />
            <span><b>{mine ? 'حالتك' : g.name}</b><small>{ago(new Date(s.created.replace(' ', 'T')))}</small></span>
          </Link>
          <button type="button" className="st-ic" aria-label="اختيارات" onClick={() => setMenu(true)}>⋮</button>
          <button type="button" className="st-ic" aria-label="إغلاق" onClick={onClose}>✕</button>
        </div>
      </div>
      <div className="st-foot">
        {mine ? (
          <button type="button" className="st-views" onClick={openViewers}>👁 {ar(s.views || 0)} شافوها · ❤️ {ar(s.likes || 0)}</button>
        ) : (
          <form className="st-reply" onSubmit={send}>
            <input value={reply} onChange={(e) => setReply(e.target.value.slice(0, 500))} placeholder={`رد على ${g.name}…`} aria-label="رد على الحالة" />
            {reply.trim() ? <button type="submit" className="st-send" aria-label="ابعت">➤</button>
              : <button type="button" className={`st-like ${isLiked ? 'on' : ''}`} aria-label="لايك" aria-pressed={!!isLiked} onClick={like}>{isLiked ? '❤️' : '🤍'}</button>}
          </form>
        )}
      </div>
      {menu && (
        <Sheet onClose={() => setMenu(false)}>
          <span className="grabber" aria-hidden="true" />
          <div className="post-menu">
            {(mine || admin) && <button type="button" className="pill-btn" onClick={remove}>🗑 امسح الحالة</button>}
            {!mine && <button type="button" className="pill-btn" onClick={report}>🛡 بلّغ عن الحالة</button>}
            <button type="button" className="pill-btn" onClick={() => setMenu(false)}>إلغاء</button>
          </div>
        </Sheet>
      )}
      {viewers && (
        <Sheet onClose={() => setViewers(null)} className="st-viewers">
          <span className="grabber" aria-hidden="true" />
          <h2 className="sheet-title">👁 مين شاف حالتك</h2>
          {viewers.length === 0 && <p className="empty">لسه محدش شافها</p>}
          {viewers.map((v) => (
            <Link key={v.uid} to={`/u/${v.uid}`} className="st-vrow" onClick={onClose}>
              <Face uid={v.uid} name={v.name} size={38} /><b>{v.name}</b>{v.liked && <i>❤️</i>}<small>{ago(new Date(v.created.replace(' ', 'T')))}</small>
            </Link>
          ))}
        </Sheet>
      )}
    </div>
  )
}

function Composer({ onClose, onDone, showToast }) {
  const [mode, setMode] = useState('text')
  const [text, setText] = useState('')
  const [bg, setBg] = useState('gold')
  const [file, setFile] = useState(null)
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const inp = useRef(null)
  useEffect(() => () => url && URL.revokeObjectURL(url), [url])
  const pick = (f) => { if (!f) return; setFile(f); setUrl(URL.createObjectURL(f)); setMode('image') }
  const ok = mode === 'image' ? !!file : !!text.trim()
  const post = async () => {
    if (!ok || busy) return
    setBusy(true)
    try { await createStory({ text, bg, file: mode === 'image' ? file : null }); onDone() } catch (e) { showToast(e?.response?.message || 'حصلت مشكلة، جرّب تاني'); setBusy(false) }
  }
  return (
    <div className="st-view st-compose" role="dialog" aria-modal="true" aria-label="حالة جديدة">
      <div className="st-stage" style={mode === 'text' ? { background: STORY_BGS[bg] } : undefined}>
        {mode === 'image' && url && <img className="st-img" src={url} alt="" />}
        {mode === 'text'
          ? <textarea className="st-text st-input" dir="auto" autoFocus value={text} maxLength={250} placeholder="اكتب حالتك…" onChange={(e) => setText(e.target.value)} />
          : <input className="st-cap st-input" dir="auto" value={text} maxLength={250} placeholder="اكتب كلام على الصورة (اختياري)" onChange={(e) => setText(e.target.value)} />}
      </div>
      <div className="st-top">
        <div className="st-head">
          <button type="button" className="st-ic" aria-label="إغلاق" onClick={onClose}>✕</button>
          <b className="st-title">حالة جديدة · 24 ساعة</b>
        </div>
      </div>
      <div className="st-foot st-tools">
        {mode === 'text' && (
          <div className="st-bgs" role="radiogroup" aria-label="لون الخلفية">
            {Object.entries(STORY_BGS).map(([k, v]) => (
              <button key={k} type="button" role="radio" aria-checked={bg === k} aria-label={k} className={bg === k ? 'on' : ''} style={{ background: v }} onClick={() => setBg(k)} />
            ))}
          </div>
        )}
        <div className="st-actions">
          <button type="button" className={`st-mode ${mode === 'text' ? 'on' : ''}`} onClick={() => setMode('text')}>Aa كلام</button>
          <button type="button" className={`st-mode ${mode === 'image' ? 'on' : ''}`} onClick={() => inp.current?.click()}>📷 صورة</button>
          <button type="button" className="st-post" disabled={!ok || busy} onClick={post}>{busy ? 'بينزل…' : 'نزّل ➤'}</button>
        </div>
        <input ref={inp} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
      </div>
    </div>
  )
}
