import './chat-message-area.css'
import { Fragment, memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { GoldIcon } from './SkinArt.jsx'
import { Shield, Play, Wave, Smile, Image, Send, Mic, Trash, Close } from './Icons.jsx'
import { useMediaData } from '../media.js'
import { UserName, Avatar } from './ui.jsx'
import { useAvatar } from '../dm.js'
import { Link } from 'react-router-dom'
import { STICKERS, REACTIONS, dur } from '../utils.js'
import { useEmojis, usePacks, CATEGORIES, KINDS, matches, byOrder, favs, toggleFav, recents, pushRecent, useSoundMuted, setSoundMuted, preloadEmoSounds } from '../emojis.jsx'
import EmoSticker from './EmoSticker.jsx'
import { AnimSticker } from '../stickerAnim.jsx'
import { LudoInvite } from './LudoBits.jsx'
import { usePerks, bubbleOf, myUid } from '../perks.js'
import { MemberBubble } from './MemberArt.jsx'
import { isMemberArt } from '../vipArt.js'
import { SignupButtons } from './Signup.jsx'
import { WelcomeButtons } from './AppNote.jsx'
import { isBot } from '../bots.js'
import { playSafe } from '../playSafe.js'

// صورة صاحب الرسالة الصغيرة جنب اسمه (تدوس عليها تفتح بروفايله)
function WhoFace({ uid, name, c }) {
  const src = useAvatar(uid)
  return (
    <Link to={`/u/${uid}`} className="who-face" aria-label={`بروفايل ${name}`}>
      <Avatar text={(name || '؟').charAt(0)} c={c || 0} size={36} round src={src || undefined} uid={uid} />
    </Link>
  )
}

const KNOWN = ['text', 'sticker', 'image', 'voice', 'ludo', 'snakes', 'domino', 'carrom', 'cards', 'pool', 'signup']
const COLORS = ['#7A4E14', '#1F5A75', '#6A3A7E', '#2F6B3A', '#8A3B1E']

// صورة في المحادثة (بتتحمّل لما تظهر)
// الصورة بتظهر صغيرة في المحادثة، ولما تدوس عليها تتفتح كبيرة
const THUMB = 160
function ChatImage({ m, onOpen, wasLongPress }) {
  const ref = useRef(null)
  // الصورة الكبيرة بتتحمّل بس لما تظهر على الشاشة (أو لما تدوس عليها لو ليها صورة صغيرة)
  const [want, setWant] = useState(false)
  const [openWhenReady, setOpenWhenReady] = useState(false)
  useEffect(() => {
    if (m.thumb || want || !ref.current) return
    if (!('IntersectionObserver' in window)) { setWant(true); return }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setWant(true); io.disconnect() } }, { rootMargin: '300px' })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [m.thumb, want])
  const media = useMediaData(m.mediaPath, want)
  useEffect(() => {
    if (openWhenReady && media?.src) { setOpenWhenReady(false); onOpen({ src: media.src, m }) }
  }, [openWhenReady, media]) // eslint-disable-line react-hooks/exhaustive-deps
  const w0 = m.w || 4, h0 = m.h || 3
  const k = THUMB / Math.max(w0, h0)
  const width = Math.max(90, Math.round(w0 * k))
  const height = Math.max(70, Math.round(h0 * k))
  const src = media?.src || m.thumb
  return (
    <span ref={ref} className="chat-img" style={{ width, height }}
      onClick={(e) => {
        e.stopPropagation()
        if (wasLongPress()) return
        if (media?.src) onOpen({ src: media.src, m })
        else { setWant(true); setOpenWhenReady(true) }
      }}>
      {src ? <img src={src} alt="صورة" decoding="async" /> : <span className="img-wait">{media?.error ? 'الصورة مش متاحة' : 'بتحمّل...'}</span>}
      {openWhenReady && !media?.src && <span className="img-loading"><span className="spin" /></span>}
    </span>
  )
}

// تشغيل الفويس
function VoicePlayer({ m }) {
  const [want, setWant] = useState(false)
  const media = useMediaData(m.mediaPath, want)
  const audio = useRef(null)
  const [playing, setPlaying] = useState(false)
  const [left, setLeft] = useState(m.dur || 0)
  const [progress, setProgress] = useState(0)

  useEffect(() => () => audio.current?.pause(), [])
  useEffect(() => {
    if (!want || !media?.src || audio.current) return
    const a = new Audio(media.src)
    audio.current = a
    a.ontimeupdate = () => {
      const d = a.duration && isFinite(a.duration) ? a.duration : m.dur
      setProgress(Math.min(1, a.currentTime / d))
      setLeft(Math.max(0, Math.ceil(d - a.currentTime)))
    }
    a.onended = () => { setPlaying(false); setProgress(0); setLeft(m.dur) }
    a.play().then(() => setPlaying(true)).catch(() => setPlaying(false))
  }, [want, media, m.dur])

  function toggle(e) {
    e.stopPropagation()
    if (!audio.current) { setWant(true); return }
    if (playing) { audio.current.pause(); setPlaying(false) }
    else audio.current.play().then(() => setPlaying(true)).catch(() => {})
  }

  const loading = want && !media
  return (
    <span className="voice">
      <span className="play" role="button" aria-label={playing ? 'إيقاف' : 'تشغيل'} onClick={toggle}>
        {loading ? <span className="spin" /> : playing ? <span className="pause-ic" /> : <Play />}
      </span>
      <span className="wave-wrap">
        <Wave />
        <span className="wave-fill" style={{ width: `${progress * 100}%` }}><Wave /></span>
      </span>
      <span className="voice-dur">{media?.error ? 'مش متاح' : dur(left)}</span>
    </span>
  )
}

export function Sticker({ i, size, still, auto, mute }) {
  const cat = useEmojis()
  const e = cat.get(i)
  // لسه الكتالوج بيتحمّل: مكان فاضي بنفس المقاس (مش الستيكرات القديمة اللي فيها الرسمة الفرعونية)
  if (!e) return <span className="stk-wait" style={{ display: 'block', width: size, height: size }} />
  if (e.kind && e.kind !== 'static') return <EmoSticker e={e} size={size} still={still} auto={auto} mute={mute} />
  if (still) return <img className="stk-img" src={e.src} alt="" width={size} height={size} loading="lazy" draggable="false" />
  return <AnimSticker sid={i} src={e.src} size={size} anim={e.anim} replaced={e.replaced} />
}

// 🗿 لوحة الستيكرات: 🔎 بحث + ⭐ المفضلة + 🕘 الأخيرة + تابات الباقات + «تصنيفات» — بتعرض المنشور بس، وبتفتكر آخر تاب
// ضغطة طويلة (أو كليك يمين) على أي إيموشن = إضافة/شيل من المفضلة
const PACK_KEY = 'kemet-stk-tab'
export function StickerPanel({ onSend }) {
  const cat = useEmojis()
  const packs = usePacks()
  const [q, setQ] = useState('')
  const [tk, setTk] = useState(() => { try { return localStorage.getItem(PACK_KEY) || 'p100' } catch { return 'p100' } })
  const [cf, setCf] = useState('love')
  const muted = useSoundMuted()
  const hold = useRef(0)
  const pick = (k) => { setTk(k); setQ(''); try { localStorage.setItem(PACK_KEY, k) } catch { /* مش مهم */ } }
  const pub = [...cat.values()].filter((e) => e.status === 'published')
  const fav = favs().map((s) => cat.get(s)).filter((e) => e && e.status === 'published')
  const rec = recents().map((s) => cat.get(s)).filter((e) => e && e.status === 'published')
  const tabs = [
    ...(rec.length ? [{ k: 'recent', name: 'الأخيرة', emo: '🕘' }] : []),
    ...(fav.length ? [{ k: 'fav', name: 'المفضلة', emo: '⭐' }] : []),
    ...packs.filter((p) => !p.off && pub.some((e) => e.pk === p.k)),
    { k: 'cat', name: 'تصنيفات', emo: '🏷' },
  ]
  const t = tabs.find((x) => x.k === tk) || tabs.find((x) => x.k.startsWith('p')) || tabs[0]
  const items = q.trim() ? pub.filter((e) => matches(e, q)).sort(byOrder).slice(0, 120)
    : t.k === 'recent' ? rec : t.k === 'fav' ? fav : t.k === 'cat' ? pub.filter((e) => e.cats.includes(cf)) : pub.filter((e) => e.pk === t.k).sort(byOrder)
  // أصوات الإيموشنات اللي قدامك بتتحمّل من دلوقتي، فلما تبعت الصوت يشتغل على طول
  useEffect(() => { preloadEmoSounds([...rec, ...items]) }, [t.k, q, cat]) // eslint-disable-line react-hooks/exhaustive-deps
  const send = (sid) => { pushRecent(sid); onSend(sid) }
  const favOn = (sid) => { toggleFav(sid); navigator.vibrate?.(15) }
  return (
    <div className="sticker-panel">
      <div className="stk-search">
        <input className="input" placeholder="🔎 دوّر: بحبك، love، ba7ebak، #105" value={q} onChange={(e) => setQ(e.target.value)} enterKeyHint="search" />
        <button type="button" className="stk-mute" aria-pressed={muted} aria-label={muted ? 'شغّل صوت الإيموشنات' : 'اكتم صوت الإيموشنات'} title={muted ? 'صوت الإيموشنات مكتوم' : 'صوت الإيموشنات شغّال'} onClick={() => setSoundMuted(!muted)}>{muted ? '🔇' : '🔊'}</button>
      </div>
      {!q.trim() && (
        <div className="stk-tabs" role="tablist">
          {tabs.map((x) => (
            <button key={x.k} type="button" role="tab" aria-selected={t.k === x.k} className={t.k === x.k ? 'on' : ''} onClick={() => pick(x.k)}>
              {x.icon && cat.get(x.icon) ? <img src={cat.get(x.icon).src} alt="" /> : <span>{x.emo || '📦'}</span>}<span>{x.name}</span>
            </button>
          ))}
        </div>
      )}
      {!q.trim() && t.k === 'cat' && (
        <div className="stk-tabs stk-cats">
          {CATEGORIES.map(([k, n, ic]) => <button key={k} type="button" className={cf === k ? 'on' : ''} onClick={() => setCf(k)}><span>{ic}</span><span>{n}</span></button>)}
        </div>
      )}
      <div className="stk-grid">
        {items.map((e) => (
          <button key={e.sid} type="button" onClick={() => { if (hold.current === -1) { hold.current = 0; return } send(e.sid) }} aria-label={e.name ? `ابعت ${e.name}` : 'ابعت الستيكر'} title={e.name || undefined}
            onContextMenu={(ev) => { ev.preventDefault(); favOn(e.sid) }}
            onPointerDown={() => { clearTimeout(hold.current); hold.current = setTimeout(() => { favOn(e.sid); hold.current = -1 }, 550) }}
            onPointerUp={() => { if (hold.current !== -1) clearTimeout(hold.current) }} onPointerLeave={() => { if (hold.current !== -1) clearTimeout(hold.current) }}>
            <img className="stk-img" src={e.src} alt="" width={68} height={68} loading="lazy" draggable="false" />
            {e.kind && e.kind !== 'static' && <i className="stk-kind">{KINDS[e.kind]?.[1]}</i>}
            {favs().includes(e.sid) && t.k !== 'fav' && <i className="stk-fav">⭐</i>}
          </button>
        ))}
        {!items.length && <p className="stk-empty">{q.trim() ? 'مفيش إيموشن بالاسم ده' : t.k === 'fav' ? 'دوس ضغطة طويلة على أي إيموشن يتضاف هنا' : 'مفيش حاجة هنا'}</p>}
      </div>
    </div>
  )
}

// قايمة الرسايل بتترسم من جديد بس لما الرسايل نفسها تتغيّر (مش مع كل حرف بتكتبه)
export const MessageList = memo(MessageListInner, (a, b) => a.chat.msgs === b.chat.msgs && a.chat.sel === b.chat.sel
  && a.chat.typing === b.chat.typing && a.chat.more === b.chat.more && a.typingLabel === b.typingLabel
  && a.empty === b.empty && a.people === b.people)
function MessageListInner({ chat, people = [], typingLabel, empty }) {
  const messageList = useRef(null)
  const following = useRef(true)
  const previousLast = useRef(null)
  const [hasNewMessages, setHasNewMessages] = useState(false)
  const lastId = chat.msgs[chat.msgs.length - 1]?.id ?? null

  function goToLatest() {
    const list = messageList.current
    following.current = true
    chat.setReadingHistory?.(false)
    setHasNewMessages(false)
    if (list) list.scrollTop = list.scrollHeight
  }

  function trackScroll(event) {
    const { scrollHeight, scrollTop, clientHeight } = event.currentTarget
    const atBottom = scrollHeight - scrollTop - clientHeight <= 3
    if (following.current !== atBottom) {
      following.current = atBottom
      chat.setReadingHistory?.(!atBottom)
    }
    if (atBottom && hasNewMessages) setHasNewMessages(false)
  }

  useLayoutEffect(() => {
    const prior = previousLast.current
    previousLast.current = lastId
    if (following.current) {
      const list = messageList.current
      if (list) list.scrollTop = list.scrollHeight
    } else if (prior !== null && lastId !== null && prior !== lastId && chat.msgs.some((m) => m.id === prior)) {
      setHasNewMessages(true)
    }
  }, [lastId, chat.typing, chat.msgs])
  const person = (n) => people.find((p) => p.name === n) || { c: 0 }
  const hasDays = chat.msgs.some((m) => m.dayLabel)
  const [viewer, setViewer] = useState(null)
  const [viewerDel, setViewerDel] = useState(false)
  // ضغطة طويلة على أي رسالة = تظهر الاختيارات (تفاعل، رد، تعديل، مسح...)
  const press = useRef({ t: null, long: false })
  const startPress = (id) => {
    press.current.long = false
    clearTimeout(press.current.t)
    press.current.t = setTimeout(() => { press.current.long = true; chat.pick(id); navigator.vibrate?.(15) }, 450)
  }
  const endPress = () => clearTimeout(press.current.t)
  const wasLongPress = () => { const l = press.current.long; press.current.long = false; return l }
  const [confirmDel, setConfirmDel] = useState(null)
  const perks = usePerks()
  const meId = myUid()
  // الاسم بيتكتب في آخر الكلام اللي بتكتبه (من غير @)
  const mentionName = (name) => {
    if (!chat.setDraft) return
    const d = chat.draft || ''
    const next = (d && !/\s$/.test(d) ? d + ' ' : d) + name + ' '
    chat.setDraft(next)
    requestAnimationFrame(() => { const el = document.getElementById('msg'); if (el) { el.focus(); el.setSelectionRange(next.length, next.length) } })
  }

  return (
    <div className="chat-message-area">
      <div className="kemet-bg messages" ref={messageList} onScroll={trackScroll}>
        {chat.more && <button type="button" className="older-btn" onClick={chat.loadMore}>⬆ رسايل أقدم</button>}
        {!hasDays && <div className="day-chip">النهارده</div>}
        {chat.msgs.length === 0 && empty && <p className="chat-empty">{empty}</p>}
        {chat.msgs.map((m, i) => {
          const selected = chat.sel === m.id
          let reactLabel = m.reactLabel
          if (reactLabel === undefined) {
            const reacts = [m.other, m.mine].filter(Boolean)
            reactLabel = reacts.length === 2 && reacts[0] === reacts[1] ? reacts[0] + ' 2' : reacts.join(' ')
          }
          const p = person(m.who)
          const color = COLORS[m.c ?? p.c]
          const isMod = m.mod ?? p.mod
          const showDay = m.dayLabel && m.dayLabel !== chat.msgs[i - 1]?.dayLabel
          // فقاعة مميزة (اشتراها صاحب الرسالة): للكلام والفويس بس
          const sty = (m.kind === 'text' || m.kind === 'voice') ? bubbleOf(perks, m.me ? meId : (m.dmUid || p.dm)) : null
          const custom = isMemberArt(sty)
          const bubbleCls = sty && custom ? `bubble bubble-member ${m.me ? 'bubble-me' : 'bubble-other'}` : sty ? `bubble bub bub-${sty} ${m.me ? 'bubble-me' : 'bubble-other'}` : m.kind === 'ludo' || m.kind === 'snakes' || m.kind === 'domino' || m.kind === 'carrom' || m.kind === 'cards' || m.kind === 'pool' ? 'bubble bubble-ludo' : m.kind === 'sticker' ? 'bubble bubble-sticker' : m.kind === 'image' ? `bubble bubble-image ${m.me ? 'bubble-me' : 'bubble-other'}` : m.me ? 'bubble bubble-me' : 'bubble bubble-other'
          return (
            <Fragment key={m.id}>
              {showDay && <div className="day-chip">{m.dayLabel}</div>}
              {m.kind === 'join' ? <div className="join-chip"><span aria-hidden="true">👋</span> <Link to={`/u/${m.uid}`}>{m.text}</Link></div> : (
              <div className={`msg-row ${m.me ? 'row-me' : 'row-other'}`}>
                {!m.me && !chat.dm && (
                  <span className="msg-who">
                    {(m.dmUid || p.dm) && <WhoFace uid={m.dmUid || p.dm} name={m.who} c={m.c ?? p.c} />}
                    {m.king && <span className="king-crown" title="ملك الغرفة الساعة دي">👑</span>}
                    {/* تدوس على الاسم: بيتكتب في خانة الكتابة */}
                    <button type="button" className="who-mention" title={`اكتب ${m.who}`} onClick={() => mentionName(m.who)}>
                      <UserName name={m.who} role={m.role || (isMod ? 'mod' : null)} color={color} uid={m.dmUid || p.dm} />
                    </button>
                  </span>
                )}
                {selected && (
                  <div className="react-bar">
                    {REACTIONS.map(([e, label]) => (
                      <button key={e} type="button" aria-label={label} className={m.mine === e ? 'on' : ''} onClick={() => chat.react(m.id, e)}>{e}</button>
                    ))}
                    <button type="button" className="react-reply" onClick={() => chat.reply(m)}>رد</button>
                    {chat.canEdit?.(m) && <button type="button" className="react-reply" onClick={() => chat.startEdit(m)}>تعديل</button>}
                    {chat.canPin?.(m) && <button type="button" className="react-reply" onClick={() => chat.pin(m)}>📌 تثبيت</button>}
                    {chat.canBoost?.(m) && <button type="button" className="react-reply" onClick={() => chat.boost(m)}>📣 ارفعها (100)</button>}
                    {chat.openGift && !m.me && (m.dmUid || p.dm) && !isBot(m.dmUid || p.dm) && <button type="button" className="react-reply" onClick={() => chat.openGift(m.dmUid || p.dm)}>🎁 هدية</button>}
                    {chat.canDelete?.(m) && (
                      <button type="button" className="react-delete" onClick={() => {
                        if (confirmDel !== m.id) { setConfirmDel(m.id); return }
                        setConfirmDel(null); chat.remove(m)
                      }}>{confirmDel === m.id ? 'متأكد؟' : 'مسح'}</button>
                    )}
                  </div>
                )}
                <button type="button" aria-label="اختيارات الرسالة" className={`${bubbleCls} ${selected ? 'bubble-sel' : ''}`}
                  onPointerDown={() => startPress(m.id)} onPointerUp={endPress} onPointerLeave={endPress} onPointerCancel={endPress}
                  onContextMenu={(e) => e.preventDefault()}
                  onClick={() => { if (wasLongPress()) return; chat.pick(m.id) }}>
                  {m.replyTo && (
                    <span className="quote"><b>{m.replyTo.who}</b>{m.replyTo.text}</span>
                  )}
                  {(m.kind === 'text' || m.kind === 'signup') && (custom && m.kind === 'text' ? <MemberBubble id={sty}><span className="msg-text">{playSafe(m.text)}</span></MemberBubble> : <span className="msg-text">{playSafe(m.text)}</span>)}
                  {m.kind === 'signup' && <><SignupButtons /><WelcomeButtons /></>}
                  {(m.kind === 'ludo' || m.kind === 'snakes' || m.kind === 'domino' || m.kind === 'carrom' || m.kind === 'cards' || m.kind === 'pool') && <LudoInvite table={m.table} kind={m.kind} />}
                  {m.kind === 'voice' && <VoicePlayer m={m} />}
                  {m.kind === 'image' && <ChatImage m={m} onOpen={(v) => { setViewerDel(false); setViewer(v) }} wasLongPress={wasLongPress} />}
                  {!KNOWN.includes(m.kind) && <span className="msg-unknown">حدّث التطبيق علشان تشوف الرسالة دي</span>}
                  {m.kind === 'sticker' && (
                    <span className="sticker-msg">
                      <Sticker i={m.sticker} size={130} />
                      {m.sticker < 6 && <span className="sticker-cap">{STICKERS[m.sticker]}</span>}
                    </span>
                  )}
                </button>
                {reactLabel && <span className="react-chip">{reactLabel}</span>}
                <span className="msg-meta">
                  <span>{m.pending ? 'بيتبعت...' : m.time}</span>
                  {m.edited && <span className="edited">· اتعدّلت</span>}
                  {chat.dm && m.me && (
                    <svg role="img" aria-label={m.status === 'read' ? 'اتقرت' : 'وصلت'} width="18" height="14" viewBox="0 0 22 16" fill="none"
                      stroke={m.status === 'read' ? '#B07A1A' : '#8A8178'} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M1.5 8.5l4 4 8-9" /><path d="M9.5 12.5l8-9" />
                    </svg>
                  )}
                </span>
              </div>
              )}
            </Fragment>
          )
        })}
        {chat.typing && (
          <div className="msg-row row-other">
            {typingLabel && <span className="msg-meta">{typingLabel}</span>}
            <div className="typing" aria-label="بيكتب"><span /><span /><span /></div>
          </div>
        )}
        {viewer && (
          <div className="viewer" role="dialog" aria-label="الصورة" onClick={() => setViewer(null)}>
            <img src={viewer.src} alt="صورة" />
            <button type="button" className="viewer-close" aria-label="إغلاق"><Close size={22} /></button>
            {chat.canDelete?.(viewer.m) && (
              <button type="button" className="viewer-delete" onClick={(e) => {
                e.stopPropagation()
                if (!viewerDel) { setViewerDel(true); return }
                setViewer(null); chat.remove(viewer.m)
              }}>{viewerDel ? 'متأكد؟ دوس تاني للمسح' : '🗑 مسح الصورة'}</button>
            )}
          </div>
        )}
      </div>
      {hasNewMessages && (
        <button type="button" className="older-btn new-messages-btn" onClick={goToLatest}>↓ رسائل جديدة</button>
      )}
    </div>
  )
}

export function Composer({ chat, onImage, onMic, mentionables = [], busy = '' }) {
  const fileRef = useRef(null)
  const hasDraft = chat.draft.trim().length > 0
  // لما تكتب @ تظهر قايمة بالأعضاء علشان تذكر حد
  const at = /(^|\s)@([^\s@]*)$/.exec(chat.draft)
  const suggestions = at ? mentionables.filter((m) => m.name.startsWith(at[2])).slice(0, 6) : []
  const pickMention = (name) => {
    const next = chat.draft.slice(0, chat.draft.length - at[2].length) + name + ' '
    chat.setDraft(next)
    requestAnimationFrame(() => {
      const el = document.getElementById('msg')
      if (el) { el.focus(); el.setSelectionRange(next.length, next.length) }
    })
  }
  return (
    <div className="composer">
      {chat.replyTo && (
        <div className="reply-bar">
          <div className="reply-box">
            <b>رد على {chat.replyTo.who}</b>
            <span>{chat.replyTo.text}</span>
          </div>
          <button type="button" className="icon-btn" aria-label="إلغاء الرد" onClick={chat.cancelReply}><Close /></button>
        </div>
      )}

      {busy && <div className="busy-bar"><span className="spin dark" />{busy}</div>}

      {chat.editing && (
        <div className="reply-bar">
          <div className="reply-box">
            <b>بتعدّل رسالتك</b>
            <span>{chat.editing.text}</span>
          </div>
          <button type="button" className="icon-btn" aria-label="إلغاء التعديل" onClick={chat.cancelEdit}><Close /></button>
        </div>
      )}

      {suggestions.length > 0 && (
        <div className="mention-bar">
          {suggestions.map((m) => (
            <button key={m.uid} type="button" className="mention-chip"
              onPointerDown={(e) => e.preventDefault()} onClick={() => pickMention(m.name)}>@{m.name}</button>
          ))}
        </div>
      )}

      {chat.stickersOpen && <StickerPanel onSend={chat.sendSticker} />}

      {chat.recording ? (
        <div className="composer-row rec-row">
          <button type="button" className="icon-btn danger" aria-label="إلغاء التسجيل" onClick={chat.cancelRec}><Trash /></button>
          <div className="rec-pill"><span className="rec-dot" />جاري التسجيل <span className="rec-time">{dur(chat.recSec)}</span></div>
          <button type="button" className="round-btn" aria-label="إرسال الرسالة الصوتية" onClick={chat.sendRec}><Send /></button>
        </div>
      ) : (
        <form className="composer-row" onSubmit={(e) => { e.preventDefault(); chat.sendText() }}>
          <button type="button" className={`icon-btn ${chat.stickersOpen ? 'accent' : ''}`} aria-label="ستيكرات"
            aria-pressed={chat.stickersOpen} onClick={chat.toggleStickers}><Smile /></button>
          <button type="button" className="icon-btn narrow" aria-label="إرسال صورة" disabled={!!busy}
            onClick={() => (chat.sendImage ? fileRef.current?.click() : onImage?.())}><Image /></button>
          {chat.openGift && <button type="button" className="icon-btn narrow comp-gift" aria-label="ابعت هدية" onClick={() => chat.openGift()}><GoldIcon name="gift" size={26} /></button>}
          <input ref={fileRef} type="file" accept="image/*" className="file-hidden" aria-hidden="true" tabIndex={-1}
            onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) chat.sendImage(f) }} />
          <label className="sr-only" htmlFor="msg">رسالة</label>
          <input id="msg" className="msg-input" type="text" placeholder="اكتب رسالة..." autoComplete="off"
            value={chat.draft} onChange={(e) => chat.setDraft(e.target.value)} />
          {hasDraft || chat.editing
            ? <button type="submit" className="round-btn" aria-label={chat.editing ? 'حفظ التعديل' : 'إرسال'}><Send /></button>
            : <button type="button" className="round-btn" aria-label="تسجيل رسالة صوتية" onClick={onMic || chat.startRec}><Mic /></button>}
        </form>
      )}
    </div>
  )
}
