import { useEffect, useMemo, useRef, useState } from 'react'
import { EmoMuteBtn } from '../emojis.jsx'
import { HOST_ID, HOST_QUICK } from '../bots.js'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { Back, Dots, Lock, Block, Flag, PhoneCall } from '../components/Icons.jsx'
import { dial } from '../calls.js'
import { Avatar, Radio, Sheet, UserName, useToast } from '../components/ui.jsx'
import { MessageList, Composer } from '../components/Chat.jsx'
import { useAuth, blockUser, unblockUser } from '../auth.jsx'
import { isAdminUid } from '../roles.js'
import {
  chatIdFor, useUser, useChatDoc, useChatMessages, sendDM, markRead, setDMReaction, answerDMRequest,
  reportUser, REPORT_REASONS, sendTyping, editDM, deleteDM,
} from '../dm.js'
import { canEditMsg } from '../rooms.js'
import { playMessage, soundOn } from '../sound.js'
import { useFilter, hasBadWord } from '../filter.js'
import { useUserPresence, useNow } from '../presence.js'
import { fmtTime, fmtDay, colorIndex, preview } from '../rooms.js'
import { ar, REACTIONS } from '../utils.js'
import { notify, markNotifRead, ago } from '../notifs.js'
import { compressImage, uploadMedia, useVoiceRecorder } from '../media.js'

const summary = (m) => preview(m)

export default function DM() {
  const { id: other } = useParams()
  const { user, profile, privacy, roles, myBan } = useAuth()
  const me = user.uid
  const chatId = chatIdFor(me, other)
  const person = useUser(other)
  const [bump, setBump] = useState(0) // أول رسالة: نجيب المحادثة تاني (علشان طلب الرسايل يبان)
  const chat = useChatDoc(chatId, bump)
  const raw = useChatMessages(chatId, !!chat)
  // صوت لما توصلك رسالة وانت فاتح المحادثة
  const lastHeard = useRef(null)
  useEffect(() => {
    if (!raw) return
    const last = raw[raw.length - 1]
    const prev = lastHeard.current
    lastHeard.current = last?.id || ''
    if (prev === null || !last || last.id === prev || last.uid === me || last.pending) return
    if (soundOn('sound')) playMessage()
  }, [raw, me])
  const [draft, setDraftRaw] = useState('')
  const [sel, setSel] = useState(null)
  const [replyTo, setReplyTo] = useState(null)
  const [stickersOpen, setStickersOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const badWords = useFilter()
  const navigate = useNavigate()
  const [sheet, setSheet] = useState(null)
  const [reason, setReason] = useState(null)
  const [toast, showToast] = useToast()
  // صور وفويس
  const [busy, setBusy] = useState('')
  const voice = useVoiceRecorder({
    onError: showToast,
    onDone: async ({ data, mime, dur }) => {
      setBusy('بيترفع الفويس...')
      try {
        const media = await uploadMedia(`chats/${chatId}/media`, me, 'voice', mime, data)
        send({ kind: 'voice', media, dur })
      } catch {
        showToast('الفويس ماتبعتش، جرب تاني')
      }
      setBusy('')
    },
  })

  const blocked = !!privacy.blocked?.[other]
  const seen = useUserPresence(other)
  const isOnline = seen.online
  // جاري الكتابة: التاني كتب في آخر ٦ ثواني
  const now = useNow(1000)
  const otherTypingAt = chat?.typing?.[other]?.toMillis?.() || 0
  const otherTyping = !blocked && now - otherTypingAt < 6000
  const setDraft = (v) => {
    setDraftRaw(v)
    if (chat && v.trim() && !myBan) sendTyping(chatId, me)
  }
  const receipts = privacy.receipts !== false
  const name = person?.name || ''

  // أول ما أفتح المحادثة: أصفّر غير المقروء وأسجّل إني قريت
  const unreadMine = chat?.unread?.[me] || 0
  const lastAt = chat?.last?.at?.toMillis?.() || 0
  const myReadAt = chat?.readAt?.[me]?.toMillis?.() || 0
  const needsRead = chat && chat.last?.uid !== me && (unreadMine > 0 || (receipts && myReadAt < lastAt))
  useEffect(() => {
    if (needsRead) {
      markRead(chatId, me, receipts).catch(() => {})
      markNotifRead(me, `dm_${other}`)
    }
  }, [needsRead, chatId, me, receipts, other])

  const otherReadAt = receipts ? (chat?.readAt?.[other]?.toMillis?.() || 0) : 0

  const msgs = useMemo(() => (raw || []).map((m) => {
    const reactions = m.reactions || {}
    const counts = {}
    for (const e of Object.values(reactions)) counts[e] = (counts[e] || 0) + 1
    const order = REACTIONS.map(([e]) => e)
    const reactLabel = Object.entries(counts)
      .sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]))
      .map(([e, n]) => (n > 1 ? `${e} ${ar(n)}` : e)).join(' ')
    return {
      id: m.id,
      me: m.uid === me,
      dmUid: m.uid === me ? null : m.uid,
      who: m.uid === me ? profile.name : name,
      kind: m.kind,
      text: m.text,
      sticker: m.sticker, table: m.table, thumb: m.thumb,
      w: m.w, h: m.h, dur: m.dur, media: m.media, at: m.at, edited: !!m.edited,
      mediaPath: m.media ? `chats/${chatId}/media/${m.media}` : null,
      replyTo: m.replyTo ? { who: m.replyTo.name, text: m.replyTo.text } : null,
      mine: reactions[me] || null,
      reactLabel,
      time: fmtTime(m.at),
      dayLabel: fmtDay(m.at),
      pending: m.pending,
      status: otherReadAt && m.at.getTime() <= otherReadAt ? 'read' : 'delivered',
    }
  }), [raw, me, profile.name, name, otherReadAt])

  if (other === me) return <Navigate to="/messages" replace />
  if (person === null) {
    return (
      <main className="screen">
        <header className="head head-row">
          <Link to="/messages" aria-label="رجوع" className="icon-btn"><Back /></Link>
          <h1 className="h-small">رسالة خاصة</h1>
        </header>
        <p className="empty">العضو ده مش موجود.</p>
      </main>
    )
  }

  function send(extra) {
    const reply = replyTo
    setDraftRaw(''); setReplyTo(null); setStickersOpen(false); setSel(null)
    sendDM({ me, other, exists: !!chat, ...extra, replyTo: reply }).then((msgId) => {
      // (السيرفر بيعمل المحادثة بعد ما يرد بثانية صغيرة)
      if (!chat) { setTimeout(() => setBump((x) => x + 1), 700); setTimeout(() => setBump((x) => x + 1), 2500) }
      notify(other, me, profile.name, { type: 'dm', msgId, text: preview(extra) }, `dm_${me}`)
    }).catch((e) => {
      if (extra.kind === 'text') setDraftRaw(extra.text)
      const msg = e?.response?.message || ''
      showToast(msg.startsWith('🛡') ? msg
        : e?.code === 'permission-denied'
          ? `${name || "العضو ده"} مش بيستقبل رسايل خاصة منك دلوقتي`
          : 'الرسالة ماتبعتتش، جرب تاني')
    })
  }



  async function sendImage(file) {
    setBusy('بتجهّز الصورة...')
    try {
      const img = await compressImage(file, 1080, 450000)
      const small = await compressImage(file, 320, 28000).catch(() => null)
      setBusy('بتترفع الصورة...')
      const media = await uploadMedia(`chats/${chatId}/media`, me, 'image', 'image/jpeg', img.base64)
      send({ kind: 'image', media, w: img.w, h: img.h, thumb: small?.dataUrl })
    } catch {
      showToast('الصورة ماتبعتتش، جرب تاني')
    }
    setBusy('')
  }
  // هل الرسالة دي هي آخر رسالة في المحادثة وأنا اللي باعتها؟ (علشان نحدّث المعاينة)
  const isLastMine = (mid) => chat?.last?.uid === me && raw?.length && raw[raw.length - 1].id === mid

  const chatApi = {
    msgs, more: raw?.more, loadMore: raw?.loadMore, sel, draft, setDraft, replyTo, stickersOpen, typing: otherTyping, dm: true, ...voice, sendImage,
    pick: (mid) => { setSel((s) => (s === mid ? null : mid)); setStickersOpen(false) },
    clearSel: () => setSel(null),
    react: (mid, e) => {
      setSel(null)
      const m = msgs.find((x) => x.id === mid)
      setDMReaction(chatId, mid, me, m?.mine === e ? null : e).catch(() => showToast('مقدرناش نحفظ التفاعل'))
    },
    reply: (m) => { setSel(null); setReplyTo({ who: m.me ? profile.name : name, text: summary(m) }) },
    cancelReply: () => setReplyTo(null),
    toggleStickers: () => { setStickersOpen((o) => !o); setSel(null) },
    sendText: () => {
      const t = draft.trim()
      if (t && hasBadWord(t, badWords)) { showToast('رسالتك فيها كلمة ممنوعة 🚫 عدّلها وابعت تاني'); return }
      if (editing) {
        const e = editing
        setEditing(null); setDraftRaw('')
        if (t && t !== e.text) {
          editDM(chatId, e.id, t, isLastMine(e.id), chat?.last?.at)
            .catch((err) => showToast(err?.response?.message?.startsWith('🛡') ? err.response.message : 'مقدرناش نعدّل الرسالة (التعديل خلال 15 دقيقة بس)'))
        }
        return
      }
      if (t) send({ kind: 'text', text: t })
    },
    editing,
    canEdit: canEditMsg,
    startEdit: (m) => { setSel(null); setReplyTo(null); setEditing({ id: m.id, text: m.text }); setDraftRaw(m.text) },
    cancelEdit: () => { setEditing(null); setDraftRaw('') },
    canDelete: (m) => m.me && !m.pending,
    remove: (m) => {
      setSel(null)
      deleteDM(chatId, m, isLastMine(m.id), chat?.last?.at)
        .then(() => showToast('الرسالة اتمسحت')).catch(() => showToast('مقدرناش نمسح الرسالة'))
    },
    sendSticker: (i) => send({ kind: 'sticker', sticker: i }),
  }

  // 📞 الاتصال: بس لو الخاص مفتوح بينكم (مش محظور، ومش طلب رسايل لسه مستني، ومش حساب الشات)
  const canCall = !myBan && !blocked && other !== 'kemetbot' && other !== me && !profile?.guest
    && !(chat?.req && chat.req.status !== 'ok') && !!chat
  const details = [person?.city, person?.age ? `${ar(person.age)} سنة` : '', person?.gender === 'female' ? 'أنثى' : person?.gender === 'male' ? 'ذكر' : '']
    .filter(Boolean).join(' · ')

  return (
    <main className="screen chat-screen">
      <header className="head head-row chat-head">
        <Link to="/messages" aria-label="رجوع" className="icon-btn"><Back /></Link>
        <button type="button" className="head-person" aria-label={`بروفايل ${name}`} onClick={() => navigate(`/u/${other}`)}>
          <Avatar text={name.charAt(0) || '؟'} c={colorIndex(other)} size={44} round src={person?.avatar} uid={other} />
        <div className="head-titles">
          <span className="head-name"><UserName name={name || '...'} role={isAdminUid(roles, other) ? 'admin' : null} uid={other} /></span>
          {blocked ? <span className="head-status muted">محظور</span>
            : otherTyping ? <span className="head-status">جاري الكتابة...</span>
            : isOnline ? <span className="head-status">● متصل الآن</span>
            : seen.at ? <span className="head-status muted">آخر ظهور {ago(new Date(seen.at))}</span>
            : <span className="head-status muted">{details}</span>}
        </div>
        </button>
        {canCall && (
          <button type="button" className="icon-btn" aria-label={`اتصال بـ ${name}`}
            onClick={() => dial(other, name).catch((e) => showToast(e?.response?.message || e?.message || 'المكالمة ماوصلتش، جرب تاني'))}><PhoneCall /></button>
        )}
        <EmoMuteBtn className="icon-btn" />
        <button type="button" className="icon-btn" aria-label="خيارات" onClick={() => { setSheet('menu'); setSel(null) }}><Dots /></button>
      </header>

      <div className="private-note"><Lock />محادثة خاصة بينك وبين {name || 'العضو ده'} بس</div>

      {chat === undefined || (chat && raw === null) ? (
        <div className="kemet-bg messages"><p className="chat-empty">بيحمّل...</p></div>
      ) : (
        <MessageList key={other} chat={chatApi} empty={person?.bio ? `«${person.bio}»\nابدأ الكلام مع ${name} 👋` : `ابدأ الكلام مع ${name} 👋`} />
      )}

      {myBan ? (
        <div className="restricted-bar"><b>حسابك اتحظر من الأدمن</b>مش هتقدر تبعت رسايل.</div>
      ) : blocked ? (
        <div className="blocked-bar">
          <span>انت حظرت {name}. مش هيقدر يبعتلك رسائل خاصة.</span>
          <button type="button" className="pill-btn pill-lg" onClick={() => unblockUser(me, other).then(() => showToast('اتلغى الحظر')).catch(() => showToast('حصلت مشكلة، جرب تاني'))}>إلغاء الحظر</button>
        </div>
      ) : chat?.req?.from === me && chat.req.status === 'pending' ? (
        <div className="blocked-bar"><span>⏳ بعتنا طلب الرسايل لـ {name}. أول ما يوافق تقدر تكمّل كلامك</span></div>
      ) : chat?.req?.from === me && chat.req.status === 'no' ? (
        <div className="blocked-bar"><span>❌ {name} رفض طلب الرسايل</span></div>
      ) : other === 'kemetbot' ? (
        <div className="blocked-bar"><span>👑 دي رسايل من شات كيمت، مش بتستقبل ردود</span></div>
      ) : (
        <>
          {chat?.req?.from === other && chat.req.status === 'pending' && (
            <div className="dmreq">
              <span>📩 <b>{name}</b> زائر وعايز يكلمك. توافق؟</span>
              <span className="dmreq-acts">
                <button type="button" className="pill-btn dmreq-ok" onClick={() => answerDMRequest(chatId, true).then(() => showToast('✅ وافقت')).catch(() => showToast('حصلت مشكلة'))}>موافق</button>
                <button type="button" className="pill-btn pill-danger" onClick={() => answerDMRequest(chatId, false).then(() => showToast('رفضت الطلب')).catch(() => showToast('حصلت مشكلة'))}>رفض</button>
              </span>
            </div>
          )}
          {other === HOST_ID && (
            <div className="host-quick">
              {HOST_QUICK.map((q) => <button key={q} type="button" className="pill-btn" onClick={() => send({ kind: 'text', text: q })}>{q}</button>)}
            </div>
          )}
          <Composer chat={chatApi} busy={busy} />
        </>
      )}

      {sheet === 'menu' && (
        <Sheet onClose={() => setSheet(null)}>
          <span className="grabber" aria-hidden="true" />
          {blocked
            ? <button type="button" className="menu-item" onClick={() => { setSheet(null); unblockUser(me, other).then(() => showToast('اتلغى الحظر')) }}><Block />إلغاء حظر {name}</button>
            : <button type="button" className="menu-item danger" onClick={() => setSheet('block')}><Block />حظر {name}</button>}
          <button type="button" className="menu-item danger" onClick={() => { setReason(null); setSheet('report') }}><Flag />إبلاغ عن {name}</button>
        </Sheet>
      )}

      {sheet === 'block' && (
        <Sheet onClose={() => setSheet(null)} className="sheet-center">
          <h2 className="sheet-title">حظر {name}؟</h2>
          <p className="sheet-text">مش هيقدر يبعتلك رسائل خاصة. {name} مش هيعرف إنك حظرته.</p>
          <button type="button" className="btn-danger" onClick={() => {
            setSheet(null)
            blockUser(me, other, name).then(() => showToast(`اتحظر ${name}`)).catch(() => showToast('حصلت مشكلة، جرب تاني'))
          }}>حظر</button>
          <button type="button" className="btn-outline" onClick={() => setSheet(null)}>إلغاء</button>
        </Sheet>
      )}

      {sheet === 'report' && (
        <Sheet onClose={() => setSheet(null)}>
          <h2 className="sheet-title">إبلاغ عن {name}</h2>
          <p className="sheet-sub">إيه المشكلة؟ البلاغ سري ومحدش هيعرف إنك اللي بلّغت.</p>
          <div role="radiogroup" aria-label="سبب البلاغ" className="radio-list">
            {REPORT_REASONS.map((label, i) => (
              <button key={i} type="button" role="radio" aria-checked={reason === i}
                className={`choice choice-start ${reason === i ? 'choice-on' : ''}`} onClick={() => setReason(i)}>
                <Radio on={reason === i} />{label}
              </button>
            ))}
          </div>
          <button type="button" className={`btn-danger ${reason === null ? 'disabled' : ''}`} onClick={() => {
            if (reason === null) return
            setSheet(null)
            reportUser({ me, other, otherName: name, reason: REPORT_REASONS[reason], chatId })
              .then(() => showToast('وصلنا بلاغك، وفريق كيمت هيراجعه'))
              .catch(() => showToast('البلاغ ماتبعتش، جرب تاني'))
          }}>إرسال البلاغ</button>
        </Sheet>
      )}
      {toast}
    </main>
  )
}
