import './voice-couple.css'
import './voice-room-depth.css'
import './voice-audio.css'
import { supportsRoomAudioShare } from '../voiceRoomAudio.js'
import { useIsGuest, GuestWall } from '../components/Signup.jsx'
import { GoldIcon } from '../components/SkinArt.jsx'
import { MiniGamesSheet, useRoomWins } from '../components/MiniGames.jsx'
import { usePk, pkAct, pkRose, pkSideOf } from '../pk.js'
import { PkBar, PkResult, pkMark, SupportBoard } from '../components/Pk.jsx'
import BottomNav from '../components/BottomNav.jsx'
// الغرفة الصوتية "الملوك القدماء" — شكل الدايرة:
// النص (مجلس العرش) للأدمن والمشرفين، والدايرة اللي برّه للأعضاء، واللي تحت بيسمعوا
// الصوت مباشر عن طريق LiveKit (على سيرفرنا)، والكلام والتفاعلات بتتبعت جوه الغرفة ومش بتتحفظ
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Avatar, Sheet, UserName, useToast } from '../components/ui.jsx'
import { isAdminUid } from '../roles.js'
import { pb } from '../pb/client.js'
import { Sticker, StickerPanel } from '../components/Chat.jsx'
import { usePerks, coupleOf, itemOn } from '../perks.js'
import { EnvelopeLayer, EnvIcon } from '../components/Envelope.jsx'
import { RoomCoupleGifts } from '../components/CoupleGifts.jsx'
import GiftPanel from '../components/GiftPanel.jsx'
import { useWeekTop } from '../weektop.jsx'
import { useAuth } from '../auth.jsx'
import RoomDMNotice from '../components/RoomDMNotice.jsx'
import { useUser } from '../dm.js'
import { colorIndex } from '../rooms.js'
import { hasBadWord, useFilter } from '../filter.js'
import { logDiag } from '../diag.js'
import { ar } from '../utils.js'
import { useFollowStats, followParty } from '../follow.js'
import UnifiedProfile from '../components/profile/UnifiedProfile.jsx'
import { useVoiceRoom, voiceAct, setVoiceBg, setVoiceCover, lockVoice, useSongs, uploadSong, deleteSong, musicAct, SONG_MAX_MB, seatOf, REACTS, THROWS_DAY } from '../voice.js'
import { useVoiceSession } from '../voiceSession.jsx'
import { GIFTS_ON, sendGift, useGiftFeed, useGiftQueue, useCurse, CURSE, CURSE_GIFTS } from '../gifts.js'
import GiftFX from '../components/GiftFX.jsx'
import MicFix, { micErrKind, micPerm, IOS_OTHER, safariHref } from '../components/MicFix.jsx'
import { VipEntry } from '../components/Vip.jsx'
import { useWish, useWishDone, SeatGot } from '../components/Wish.jsx'
import { closeParty, renameParty } from '../party.js'

import { useMyCoins, fmtCoins, Coin } from '../components/Coins.jsx'
import { isPlay } from '../browser.js'

function Face({ uid, name, size }) {
  const u = useUser(uid)
  return <Avatar text={(name || '؟').charAt(0)} c={colorIndex(uid)} size={size} round src={u?.avatar} uid={uid} />
}


// مكان كراسي الدايرة في «الملوك القدماء» (٨ كراسي حوالين العرش، أولهم فوق)
const RING_POS = Array.from({ length: 8 }, (_, k) => {
  const a = (-90 + k * 45) * (Math.PI / 180)
  return { left: `${50 + 43 * Math.cos(a)}%`, top: `${50 + 43 * Math.sin(a)}%` }
})

// 🎤 أيقونة المايك: مفتوح، أو مقفول (ميوت) بخط عليه
function MicIcon({ off }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="3" width="6" height="11" rx="3" fill={off ? 'none' : 'currentColor'} />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0" />
      <path d="M12 17.5V21M8.5 21h7" />
      {off && <path d="M4 4l16 16" stroke="#FF5A4E" strokeWidth="2.6" />}
    </svg>
  )
}

// 🧟 لعنات الكراسي: المؤثر بيطير من نص الشاشة لكل كرسي مشغول (بنقيس أماكن الكراسي ساعتها، من غير عدد ثابت)
// mummy: لفايف كتان بتلف على الكرسي · army: طاقة بنفسجي/دهبي من جيش أنوبيس
// صورة واحدة لكل نوع، فالمتصفح بيفكها مرة واحدة مهما كان عدد الكراسي
const G = `${import.meta.env.BASE_URL}gifts/`
const CURSE_FACE = { mummy: `${G}mummy-face.webp`, army: `${G}army-face.webp` }
const CURSE_FLY = {
  mummy: [['mum-rib', `${G}mummy-ribbon.webp`], ['mum-wrap', `${G}mummy-wrap.webp`]],
  army: [['army-bolt', `${G}army-energy.webp`], ['army-burst', '']],
}
function CurseFly({ gift }) {
  const [spots, setSpots] = useState([])
  useEffect(() => {
    const W = window.innerWidth; const H = window.innerHeight
    setSpots([...document.querySelectorAll('.vs[data-occ] .vs-av')].map((el) => {
      const r = el.getBoundingClientRect()
      const x = r.left + r.width / 2; const y = r.top + r.height / 2
      return { x, y, s: Math.max(56, r.width * 1.7), dx: W / 2 - x, dy: H * 0.42 - y, a: Math.atan2(y - H * 0.42, x - W / 2) * 180 / Math.PI + 90 }
    }).filter((p) => p.y > 0 && p.y < H))
  }, [])
  const parts = CURSE_FLY[gift] || CURSE_FLY.mummy
  return (
    <div className={`mum-fx curse-${gift}`} aria-hidden="true" style={{ '--mum-ms': `${CURSE.fly}ms` }}>
      {spots.map((p, i) => (
        <span key={i} className="mum-spot" style={{ left: p.x, top: p.y, width: p.s, height: p.s, '--dx': `${p.dx}px`, '--dy': `${p.dy}px`, '--a': `${p.a}deg`, '--d': `${i * 60}ms` }}>
          {parts.map(([c, src]) => (src ? <img key={c} className={c} src={src} alt="" /> : <i key={c} className={c} />))}
        </span>
      ))}
    </div>
  )
}

function Seat({ s, side, locked, speaking, muted, hand, big, onTap, hits, mark, team, got, mod, dense, love, emo, wave, curse, coupleMark, seatNumber, host }) {
  const talking = s && speaking && !muted
  const wtop = useWeekTop()
  return (
    <button type="button" data-occ={s ? '1' : undefined} data-uid={s?.uid || undefined} className={`vs ${host ? 'vs-host' : ''} ${s && curse ? `vs-mum vs-curse-${curse}` : ''} ${big ? 'vs-big' : ''} ${side === 'center' ? 'vs-royal' : ''} ${talking ? 'vs-talk' : ''} ${team ? `vs-team-${team}` : ''} ${s && wave ? `vs-w vs-w-${wave}` : ''}`} onClick={onTap}>
      <span className="vs-av">
        {talking && <><i className="vs-wave" /><i className="vs-wave vs-wave2" /></>}
        {s ? <Face uid={s.uid} name={s.name} size={big ? 84 : side === 'center' ? 58 : dense === undefined ? 54 : dense ? 42 : 48} />
          : <span className="vs-empty">{locked ? '🔒' : side === 'center' ? '👑' : '+'}</span>}
        {/* 🧟 لعنة المومياء: الصورة بتتغطّى بالمومياء المتحركة وبترجع لوحدها (الكرسي الفاضي والمايك مالهمش دعوة) */}
        {s && curse && <img className="vs-mummy" src={CURSE_FACE[curse]} alt="" aria-hidden="true" />}
        {s && curse === 'army' && <i className="vs-army-halo" aria-hidden="true" />}
        {s && muted && <i className="vs-mic vs-off">🔇</i>}
        {s && !muted && speaking && <i className="vs-mic vs-on">🔊</i>}
        {hand && <i className="vs-hand">✋</i>}
        {s && <SeatGot n={got} />}
        {mark === 'win' && <i className="vs-pkwin" aria-label="بطل التحدي">⚔️👑</i>}
        {mark === 'lose' && <i className="vs-pklose" aria-hidden="true">🍅</i>}
        {love && <i key={love} className="vs-love" aria-hidden="true">💞</i>}
        {/* 😀 الإيموشن اللي صاحب الكرسي داسه: بيظهر على كرسيه هو بس */}
        {s && emo && <i key={emo.id} className={`vs-emo ${emo.s ? 'stk' : ''}`} aria-hidden="true">{emo.s ? <Sticker i={emo.s} size={big ? 92 : 66} /> : emo.emoji}</i>}
        {(hits || []).map((h) => <i key={h.id} className={`vs-hit ${h.e === '🍅' ? 'vs-splat' : 'vs-rose'}`} aria-hidden="true">{h.e}</i>)}
      </span>
      {coupleMark && <span className={`vs-couple-mark vs-couple-${coupleMark}`} role="img" aria-label="الكابل على المايك" />}
      <span className="vs-nm">{s && wtop?.uid === s.uid ? '👑 ' : ''}{s && mod ? '🛡 ' : ''}{s ? s.name : locked ? 'مقفول' : side === 'center' ? 'للمشرفين' : 'فاضي'}</span>
      {host && <small className="vs-host-label">صاحب الروم</small>}
      {!s && seatNumber && <small className="vs-seat-id" aria-label={`كرسي ${ar(seatNumber)}`}>{ar(seatNumber)}</small>}
    </button>
  )
}

// 📣📌 خانة نص بسيطة للترحيب والتثبيت
function RoomText({ label, hint, value, onSave }) {
  const [t, setT] = useState(value)
  return (
    <div className="v-rtext">
      <p className="rename-lbl">{label} <small>({hint})</small></p>
      <div className="v-rtext-row">
        <input value={t} maxLength={200} onChange={(e) => setT(e.target.value)} placeholder="اكتب هنا..." />
        <button type="button" className="pill-btn pill-gold" disabled={t.trim() === value} onClick={() => onSave(t.trim())}>حفظ</button>
        {value && <button type="button" className="pill-btn" onClick={() => { setT(''); onSave('') }}>شيل</button>}
      </div>
    </div>
  )
}

// ✏️ صاحب الحفلة يغيّر اسمها
// القعدات اللي المايك اتفتح فيها لوحده خلاص
const AUTO_MIC_DONE = new Set()

const mmss = (s) => { s = Math.max(0, Math.round(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }

// 🎵 أغاني الغرفة (في إعدادات الغرفة): حمّل، شغّل، امسح
function SongsBox({ room, v, showToast }) {
  const list = useSongs(room)
  const ref = useRef(null)
  const [busy, setBusy] = useState('')
  const cur = v?.music
  const run = (p, ok) => p.then(() => ok && showToast(ok)).catch((e) => showToast(e?.response?.message || 'حصلت مشكلة'))
  async function up(file) {
    if (!/^audio\//.test(file.type) && !/\.(mp3|m4a|aac|ogg|wav|opus)$/i.test(file.name)) return showToast('اختار ملف أغنية (mp3 أو m4a)')
    setBusy(file.name)
    try { await uploadSong(room, file); showToast('🎵 الأغنية اتحمّلت') } catch (e) { showToast(e?.message === 'song too big' ? `الأغنية كبيرة — أقصى حاجة ${SONG_MAX_MB} ميجا` : e?.response?.message || 'الأغنية ماتحمّلتش، جرب تاني') }
    setBusy('')
  }
  return (
    <div className="v-songs">
      <button type="button" className="pill-btn pill-gold v-songup" disabled={!!busy} onClick={() => ref.current?.click()}>{busy ? `⏳ بيتحمّل: ${busy.slice(0, 24)}...` : '⬆️ حمّل أغنية من موبايلك'}</button>
      <input ref={ref} type="file" accept="audio/*,.mp3,.m4a,.aac,.ogg,.wav" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) up(f) }} />
      {list === null ? <small className="v-bgby">بيحمّل...</small> : list.length === 0 ? <small className="v-bgby">لسه مفيش أغاني — حمّل أول واحدة</small> : (
        <ul className="v-songlist">
          {list.map((s) => {
            const on = cur?.song === s.id
            return (
              <li key={s.id} className={on ? 'on' : ''}>
                <span className="v-songt"><b>{on ? (cur.playing ? '🔊 ' : '⏸ ') : '🎵 '}{s.title}</b><small>{s.dur ? mmss(s.dur) : ''}{s.byName ? ` · ${s.byName}` : ''}</small></span>
                {on && cur.playing ? <button type="button" className="v-sbtn" aria-label="وقّف مؤقتًا" onClick={() => run(musicAct(room, 'pause'))}>⏸</button>
                  : on ? <button type="button" className="v-sbtn" aria-label="كمّل" onClick={() => run(musicAct(room, 'resume'))}>▶️</button>
                    : <button type="button" className="v-sbtn" aria-label="شغّل" onClick={() => run(musicAct(room, 'play', { song: s.id }), `🎵 شغّالة: ${s.title}`)}>▶️</button>}
                <button type="button" className="v-sbtn v-sdel" aria-label="امسح" onClick={() => { if (window.confirm(`تمسح «${s.title}»؟`)) run(deleteSong(s.id), 'الأغنية اتمسحت') }}>🗑</button>
              </li>
            )
          })}
        </ul>
      )}
      {cur && <button type="button" className="pill-btn" onClick={() => run(musicAct(room, 'stop'), 'الأغاني وقفت')}>⏹ وقّف الأغاني</button>}
      <small className="v-bgby">الأغنية بتشتغل عند كل اللي في الغرفة في نفس اللحظة، ولما تخلص بتشتغل اللي بعدها.</small>
    </div>
  )
}

function PartyRename({ v, showToast }) {
  const [name, setName] = useState(v.name)
  const [busy, setBusy] = useState(false)
  return (
    <>
    <p className="rename-lbl">✏️ اسم الغرفة</p>
    <form className="rename-row" onSubmit={(e) => {
      e.preventDefault()
      setBusy(true)
      renameParty(v.id, name).then(() => showToast('✅ اتغيّر اسم الغرفة')).catch((err) => showToast(err?.response?.message || 'حصلت مشكلة')).finally(() => setBusy(false))
    }}>
      <input className="input" maxLength={30} value={name} onChange={(e) => setName(e.target.value)} aria-label="اسم الغرفة" />
      <button type="submit" className="pill-btn pill-gold" disabled={busy || name.trim() === v.name}>غيّر الاسم</button>
    </form>
    </>
  )
}

export default function VoiceRoom() {
  const { id = 'kings' } = useParams()
  const guest = useIsGuest()
  if (guest) return <main className="screen"><GuestWall icon="🎙🔒" title="الغرفة الصوتية للأعضاء المسجّلين" why="سجّل حسابك ببلاش في ثانية، وتقدر تتكلم وتسمع وتبعت هدايا" /><BottomNav /></main>
  return <VoiceRoomInner key={id} id={id} />
}

function VoiceRoomInner({ id }) {
  const { user, profile, myBan, roles } = useAuth()
  const me = user.uid
  const navigate = useNavigate()
  const v = useVoiceRoom(id)
  const [toast, showToast] = useToast()
  // الصوت شغال من مكان عام (voiceSession) علشان يفضل شغال لو رحت أي شاشة تانية
  const { roomId, lk, sys, enter, exit, music } = useVoiceSession()
  // 🎮 اللي بيكسب في ألعاب الغرفة بيظهر للكل
  useRoomWins(id, (t) => showToast(t))
  useEffect(() => { enter(id) }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  // الحفلة اتقفلت وانت جوه: نخرج من الصوت
  useEffect(() => { if (v === null && roomId === id) exit() }, [v, roomId, id]) // eslint-disable-line react-hooks/exhaustive-deps
  const { st } = lk
  const badWords = useFilter()
  const [draft, setDraft] = useState('')
  const [sheet, setSheet] = useState(null) // { kind: 'seat'|'person'|'topic'|'react', ... }
  // الهدايا: أي هدية بتتبعت في الغرفة بتظهر للكل
  const gq = useGiftQueue()
  useEffect(() => gq.clear, [id]) // الغرفة اتغيرت/اتقفلت: الهدايا القديمة تتشال
  const wish = useWish(id)
  useWishDone(wish.w, showToast)
  const curse = useCurse(id)
  const curseOn = curse.phase === 'face' ? curse.gift : ''
  useGiftFeed(id, (r) => {
    if (CURSE_GIFTS.includes(r.gift)) curse.trigger(r.gift)
    gq.push(r); wish.tick(); setTimeout(loadTop, 800)
    const c = r.from && coupleOf(perksAll, r.from)
    if (c && c.partner === r.to) { const at = Date.now(); setLove({ a: r.from, b: r.to, at }); setTimeout(() => setLove((x) => (x?.at === at ? null : x)), 4000) }
  })
  const { admin: iAdmin } = useMyCoins()
  const play = isPlay() // نسخة جوجل بلاي: من غير ألعاب الحظ
  const perksAll = usePerks()
  const theme = v?.owner ? itemOn(perksAll, v.owner, 'theme') : '' // 🏛 خلفية الحفلة اللي صاحبها شاريها
  const [envSheet, setEnvSheet] = useState(false) // 🧧
  // 💞 هدية بين اتنين مرتبطين: قلب فوق الكرسيين
  const [love, setLove] = useState(null)
  const loveOf = (uid) => (love && (love.a === uid || love.b === uid) ? love.at : null)
  // 👑 أكبر داعم في الغرفة النهارده
  const [topSup, setTopSup] = useState(null)
  const loadTop = () => pb.send(`/api/kemet/voice/topsup?room=${encodeURIComponent(id)}`, { method: 'GET', requestKey: null }).then((r) => setTopSup(r?.uid ? r : null)).catch(() => {})
  useEffect(() => { loadTop() }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  const inpRef = useRef(null)
  // 👆 دوسة على اسم حد في الشات = منشن ليه في خانة الكتابة
  const mention = (name) => { if (!name) return; setDraft((d) => `${d && !d.endsWith(' ') ? `${d} ` : d}@${name} `); setTimeout(() => inpRef.current?.focus(), 0) }
  // مشرف الغرفة دي بيتعرف لحظيًا من mods (لو اتعيّن أو اتشال وهو جوه)
  const isRoomMod = (uid) => !!v?.mods?.some((m) => m.uid === uid)
  const royal = (st.staff ?? st.royal) || isRoomMod(me)
  const canAppoint = iAdmin || (!!v?.owner && v.owner === me)
  const mySeat = seatOf(v, me)
  const [coupleBusy, setCoupleBusy] = useState(false)
  const [coupleInvitedAt, setCoupleInvitedAt] = useState(0)
  const partnerId = coupleOf(perksAll, me)?.partner
  const partnerSeat = seatOf(v, partnerId)
  const freeRingSeats = (v?.seats.ring || []).flatMap((seat, i) => !seat && !v.seats.locked.includes(i) ? [i] : [])
  const incomingCoupleInvite = st.status === 'on' && !myBan && !mySeat && partnerId && partnerSeat && lk.coupleInvite?.from === partnerId && lk.coupleInvite.roomId === id
  const canInviteCouple = !myBan && mySeat && partnerId && !partnerSeat && freeRingSeats.length > 0
    && st.status === 'on' && st.people.some((p) => p.uid === partnerId)
  // آخر إيموشن بعته كل عضو (بيظهر على كرسيه)
  const emoOf = (uid) => { for (let i = lk.flies.length - 1; i >= 0; i--) if (lk.flies[i].uid === uid) return lk.flies[i]; return null }
  const iMuted = !!v?.muted?.[me]

  // (لو اتنزّلت من الكرسي أو اتكتمت المايك بيتقفل من voiceSession — مش من هنا، علشان الشاشة دي
  //  لما بتفتح بتبدأ من غير بيانات الغرفة، وكانت بتقفل المايك على الفاضي كل ما ترجع للغرفة)
  // 🎤 أول ما يقعد على الكرسي المايك بيفتح لوحده (مرة واحدة لكل قعدة)، وهو يقدر يقفله بعد كده
  // (بنفتكر القعدة بوقتها، علشان لو قفل المايك وخرج من الشاشة ورجع مايتفتحش تاني لوحده)
  const seatAt = mySeat ? (v.seats[mySeat.side][mySeat.i]?.at || 0) : 0
  useEffect(() => {
    if (!mySeat) return
    const key = `${id}:${seatAt}`
    if (AUTO_MIC_DONE.has(key) || iMuted || !st.canPublish || st.mic) return
    AUTO_MIC_DONE.add(key)
    // كروم ساعات مابيطلعش رسالة الإذن غير بلمسة من العضو: لو فشلت نطلّعله زرار كبير يفتح بيه المايك
    lk.setMic(true).catch((e) => micFailed(e, 'voice.automic', true))
  }, [seatAt, st.canPublish, iMuted]) // eslint-disable-line react-hooks/exhaustive-deps
  // 🎙 المايك ماشتغلش: نعرف ليه، ونسجّل السبب (علشان نعرف لو فيه مشكلة في متصفح معيّن)
  const [micFix, setMicFix] = useState(null) // null | 'tap' | 'denied' | 'nomic' | 'busy' | 'other'
  async function micFailed(e, where, auto) {
    const kind = micErrKind(e)
    const perm = await micPerm()
    logDiag(where, e, { name: e?.name || '', kind, perm })
    // لسه ماترفضش نهائي (العضو قفل الرسالة أو المتصفح مستني لمسة): زرار «افتح المايك»
    if (kind === 'denied' && perm !== 'denied' && auto) return setMicFix('tap')
    setMicFix(kind)
  }
  async function micRetry() {
    setMicFix(null)
    try { await lk.setMic(true); showToast('🎙 المايك اشتغل') } catch (e) { micFailed(e, 'voice.micretry', false) }
  }

  const requests = useMemo(() => Object.entries(v?.hands || {}).map(([uid, h]) => ({ uid, ...h })).sort((a, b) => a.at - b.at), [v])
  const seenReq = useRef(null)
  useEffect(() => {
    const ids = requests.map((r) => r.uid)
    if (royal && seenReq.current) for (const r of requests) if (!seenReq.current.includes(r.uid)) showToast(`✋ ${r.name} طالب كرسي`)
    seenReq.current = ids
  }, [requests, royal]) // eslint-disable-line react-hooks/exhaustive-deps
  const seatedUids = useMemo(() => new Set(v ? [...v.seats.center, ...v.seats.ring].filter(Boolean).map((s) => s.uid) : []), [v])
  const listeners = st.people.filter((p) => !seatedUids.has(p.uid))
  // كل اللي في الغرفة (اللي بيسمعوا + اللي على الكراسي) — علشان شريط «منوّر» بتاع الـ VIP
  const roomPeople = useMemo(() => {
    const m = new Map(st.people.map((p) => [p.uid, p]))
    if (v) for (const s of [...v.seats.center, ...v.seats.ring]) if (s && !m.has(s.uid)) m.set(s.uid, { uid: s.uid, name: s.name })
    return [...m.values()]
  }, [st.people, v])
  // 🔒 الشات مقفول: بيظهر كلام المشرفين وصاحب الغرفة والأدمن بس
  const canTalk = (uid) => !v?.chatLock || uid === v?.owner || isRoomMod(uid) || isAdminUid(roles, uid)
  const lines = [...(v?.welcome ? [{ id: 'welcome', sys: true, text: `📣 ${v.welcome}` }] : []), ...sys.map((x) => ({ ...x, sys: true })), ...lk.chat.filter((l) => l.mine || canTalk(l.uid))].slice(-40)
  // الشات ليه مكان لوحده بيسكرول، وبينزل لآخر رسالة لما تيجي رسالة جديدة
  const chatRef = useRef(null)
  const lastLine = lines.length ? lines[lines.length - 1].id : ''
  useEffect(() => { const el = chatRef.current; if (el) el.scrollTop = el.scrollHeight }, [lastLine])

  const pk = usePk(id)
  // ورد وطماطم: ٣٠ رمية في اليوم لكل واحد
  const throwAt = (uid, name, e) => {
    const k = `kemet-throws-${new Date().toISOString().slice(0, 10)}`
    let n = 0
    try { n = Number(localStorage.getItem(k)) || 0 } catch {}
    if (n >= THROWS_DAY) return showToast('خلصت رمياتك النهارده 😄 استنى لبكرة')
    try { localStorage.setItem(k, String(n + 1)) } catch {}
    lk.throwAt(uid, name, e)
    // وقت التحدي: الوردة على واحد من الاتنين بنقطة ليه
    if (e === '🌹' && pk.cur?.status === 'live' && pkSideOf(pk.cur, uid)) pkRose(pk.cur.id, uid)
    setSheet(null)
  }
  const coverRef = useRef(null)
  const [coverBusy, setCoverBusy] = useState(false)
  async function changeCover(file) {
    setCoverBusy(true)
    try { await setVoiceCover(id, file); showToast(file ? '🖼 الغلاف اتغيّر' : 'الغلاف اتشال') } catch (e) { showToast(e?.response?.message || (e?.message === 'image too big' ? 'الصورة كبيرة أوي' : 'الصورة مارفعتش، جرب تاني')) }
    setCoverBusy(false)
  }
  const bgRef = useRef(null)
  const [bgBusy, setBgBusy] = useState(false)
  async function changeBg(file) {
    setBgBusy(true)
    try { await setVoiceBg(id, file); showToast(file ? '🖼 الخلفية اتغيّرت' : 'رجعت الخلفية العادية') } catch (e) { showToast(e?.response?.message || (e?.message === 'image too big' ? 'الصورة كبيرة أوي' : 'الصورة مارفعتش، جرب تاني')) }
    setBgBusy(false)
  }
  // ❤️ متابعة الحفلة (يجيلك إشعار لما تبدأ)
  const [pfs, setPfs] = useFollowStats({ party: v?.owner && v.owner !== me ? id : null })
  const togglePartyFollow = () => {
    const on = !pfs?.me
    setPfs((s) => s && { ...s, me: on, followers: s.followers + (on ? 1 : -1) })
    followParty(id, on).then(() => showToast(on ? '❤️ بتتابع الحفلة — هيجيلك إشعار لما تبدأ' : 'لغيت متابعة الحفلة')).catch((e) => showToast(e?.response?.message || 'حصلت مشكلة'))
  }
  const [pinIn, setPinIn] = useState('')
  const [newPin, setNewPin] = useState('')
  const [lockBusy, setLockBusy] = useState(false)
  async function doLock(pin) {
    if (pin && !/^[0-9]{4,6}$/.test(pin)) return showToast('الرقم السري من ٤ لـ ٦ أرقام')
    setLockBusy(true)
    try { await lockVoice(id, pin); setNewPin(''); showToast(pin ? `🔒 الغرفة اتقفلت — الرقم: ${pin}` : '🔓 الغرفة اتفتحت للكل') } catch (e) { showToast(e?.response?.message || 'حصلت مشكلة') }
    setLockBusy(false)
  }
  const act = (action, body, ok) => voiceAct(id, action, body).then(() => ok && showToast(ok)).catch((e) => showToast(e?.response?.message || e?.message || 'حصلت مشكلة'))

  async function toggleMic() {
    if (!mySeat) return showToast('اقعد على كرسي الأول علشان تتكلم 🎤')
    if (iMuted) return showToast('المشرف كاتم صوتك 🔇')
    if (!st.canPublish) { lk.reconnect(); return showToast('لحظة... بنجهّز المايك') }
    try { await lk.setMic(!st.mic); setMicFix(null) } catch (e) { micFailed(e, 'voice.mic', false) }
  }
  // اقعد على أول كرسي فاضي في الدايرة
  function sitAnywhere() {
    if (mySeat) return showToast('انت قاعد على كرسي بالفعل 🎤')
    if (myBan) return
    const i = v ? v.seats.ring.findIndex((s, k) => !s && !v.seats.locked.includes(k)) : -1
    if (i < 0) return showToast('مفيش كرسي فاضي دلوقتي')
    act('sit', { side: 'ring', seat: i }, '🎤 قعدت على الكرسي — المايك مفتوح')
  }
  async function sendCoupleInvite() {
    if (!canInviteCouple || coupleBusy) return
    if (Date.now() - coupleInvitedAt < 30000) return showToast('استنى شوية قبل ما تبعت دعوة تانية')
    setCoupleBusy(true)
    try {
      await lk.inviteCouple(partnerId)
      setCoupleInvitedAt(Date.now())
      setSheet(null)
      showToast('الدعوة اتبعتت لشريكك 🎤')
    } catch (e) {
      showToast(e?.message || 'مقدرناش نبعت الدعوة')
    } finally {
      setCoupleBusy(false)
    }
  }

  async function acceptCoupleInvite() {
    if (!incomingCoupleInvite || coupleBusy || !freeRingSeats.length) return
    const nearby = partnerSeat.side === 'ring' ? freeRingSeats.find((i) => Math.abs(i - partnerSeat.i) === 1
      && (!v.owner || Math.floor(i / 5) === Math.floor(partnerSeat.i / 5))) : undefined
    setCoupleBusy(true)
    try {
      await voiceAct(id, 'sit', { side: 'ring', seat: nearby ?? freeRingSeats[0] })
      lk.dismissCoupleInvite()
      showToast('قعدت على الكرسي 🎤')
    } catch (e) {
      showToast(e?.response?.message || 'مقدرناش نحجز الكرسي، جرب تاني')
    } finally {
      setCoupleBusy(false)
    }
  }

  function tapSeat(side, i) {
    const s = v.seats[side][i]
    const locked = side === 'ring' && v.seats.locked.includes(i)
    if (!s) {
      if (side === 'center' && !royal) return showToast('مجلس العرش للأدمن والمشرفين بس 👑')
      if (royal && side === 'ring') return setSheet({ kind: 'seat', side, i, locked })
      if (locked) return showToast('الكرسي ده مقفول 🔒')
      if (myBan) return
      if (side === 'center') return act('sit', { side, seat: i }, '👑 قعدت في مجلس العرش')
      // أي عضو يقعد على الكرسي الفاضي على طول
      return act('sit', { side, seat: i }, '🎤 قعدت على الكرسي — المايك مفتوح')
    }
    setSheet({ kind: 'person', uid: s.uid, name: s.name, side, i, seated: true })
  }
  // ممكن نبعت هدية لأي حد في الغرفة (قاعد على كرسي أو بيسمع)
  const giftPeople = useMemo(() => {
    const m = new Map()
    if (v) {
      v.seats.center.forEach((s) => { if (s && s.uid !== me) m.set(s.uid, { name: s.name, seat: '👑' }) })
      v.seats.ring.forEach((s, i) => { if (s && s.uid !== me && !m.has(s.uid)) m.set(s.uid, { name: s.name, seat: ar(i + 1) }) })
    }
    for (const p of st.people) if (p.uid !== me && !m.has(p.uid)) m.set(p.uid, { name: p.name, seat: '' })
    // 🎁 وكمان لنفسك (أول واحد في القايمة علشان يبان على طول)
    return [{ uid: me, name: 'لنفسي', seat: '', self: true }, ...[...m].map(([uid, x]) => ({ uid, ...x }))]
  }, [v, st.people, me])
  // 🎁 لوحة الهدايا (GiftPanel): لمين، التابات، العدد، والكومبو جواها
  function openGift(uid) {
    if (!GIFTS_ON) return showToast('🎁 الهدايا جاية قريب')
    setSheet({ kind: 'gift', to: uid || '' })
  }
  // خروج: بيقفل الصوت وبينزل من الكرسي
  function leave() {
    exit()
    navigate('/rooms')
  }
  // 😀 قاعد على كرسي: الإيموشن بيظهر على كرسيك — مش قاعد: بيتبعت رسالة في الشات
  function sendReact(e) {
    setSheet(null)
    if (mySeat) return lk.react(e)
    if (!canTalk(me)) return showToast('🔒 الشات مقفول دلوقتي — المشرفين بس اللي بيكتبوا')
    if (typeof e === 'number') lk.saySticker(e)
    else lk.say(e)
  }
  function sendText() {
    const t = draft.trim()
    if (!t) return
    if (!canTalk(me)) return showToast('🔒 الشات مقفول دلوقتي — المشرفين بس اللي بيكتبوا')
    if (hasBadWord(t, badWords)) return showToast('فيها كلمة ممنوعة 🚫')
    lk.say(t.slice(0, 200)); setDraft('')
  }

  if (v === null) return <main className="screen voice-screen"><p className="v-msg">الحفلة دي اتقفلت أو الغرفة مش موجودة 🌙</p><button type="button" className="v-btn-gold" style={{ margin: '0 auto' }} onClick={() => navigate('/rooms')}>ارجع للغرف</button></main>
  if (!v || roomId !== id) return <main className="screen voice-screen" aria-busy="true"><p className="v-msg" role="status">جاري فتح الغرفة…</p><button type="button" className="v-btn-gold" style={{ margin: '0 auto' }} onClick={() => navigate('/rooms')}>ارجع للغرف</button></main>
  const center = v?.seats.center || [null, null, null]
  const ring = v?.seats.ring || []
  const throneOrder = [1, 0, 2]
  const ringLinks = v?.owner ? [] : RING_POS.flatMap((position, i) => {
    const next = (i + 1) % RING_POS.length
    const partner = coupleOf(perksAll, ring[i]?.uid)?.partner
    if (!partner || ring[next]?.uid !== partner) return []
    return [{
      i, next,
      left: `${(parseFloat(position.left) + parseFloat(RING_POS[next].left)) / 2}%`,
      top: `${(parseFloat(position.top) + parseFloat(RING_POS[next].top)) / 2}%`,
    }]
  })
  const seatCoupleMark = (seat, side, i) => {
    const partner = coupleOf(perksAll, seat?.uid)?.partner
    if (!seatedUids.has(partner)) return ''
    if (side === 'ring' && !v.owner) return ringLinks.some((link) => link.i === i || link.next === i) ? '' : 'single'
    const row = side === 'center' ? throneOrder.map((index) => center[index]) : ring
    const index = side === 'center' ? throneOrder.indexOf(i) : i
    const rowSize = side === 'center' ? throneOrder.length : 5
    if (index % rowSize < rowSize - 1 && row[index + 1]?.uid === partner) return 'joined'
    if (index % rowSize > 0 && row[index - 1]?.uid === partner) return ''
    return 'single'
  }
  const speaking = (uid) => st.speakers.has(uid)

  // ⛔ ممنوع من الروم دي
  if (st.status === 'banned') {
    return (
      <main className="screen voice-screen">
        <div className="v-lockbox">
          <span className="v-lockic">⛔</span>
          <h2>{st.error}</h2>
          <p className="game-hint">تقدر تدخل أي روم تانية عادي</p>
          <button type="button" className="v-btn-gold" onClick={leave}>ارجع للغرف</button>
        </div>
      </main>
    )
  }
  // 🔒 الغرفة مقفولة ومحتاج الرقم السري
  if (st.status === 'locked') {
    return (
      <main className="screen voice-screen">
        <header className="v-top">
          <button type="button" className="v-ic" aria-label="رجوع" onClick={() => { exit(); navigate('/rooms') }}>›</button>
          <div className="v-t"><b>{v?.owner ? '🎉' : '👑'} {v?.name || 'الملوك القدماء'}</b><small>{v?.owner ? `🎙 حفلة ${v.ownerName}` : '🎙 غرفة صوتية'}</small></div>
        </header>
        <form className="v-lockbox" onSubmit={(e) => { e.preventDefault(); if (pinIn.trim()) lk.unlock(pinIn.trim()) }}>
          <span className="v-lockic">🔒</span>
          <h2>الغرفة مقفولة برقم سري</h2>
          <p>اسأل صاحب الغرفة أو المشرف على الرقم</p>
          <input className="v-pin" type="tel" inputMode="numeric" autoComplete="off" maxLength={6} placeholder="• • • •" aria-label="الرقم السري"
            value={pinIn} onChange={(e) => setPinIn(e.target.value.replace(/[^0-9٠-٩]/g, '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)))} />
          {st.error && <p className="v-pinerr">{st.error}</p>}
          <button type="submit" className="v-btn-gold" disabled={pinIn.length < 4}>ادخل</button>
          <button type="button" className="v-pinback" onClick={() => { exit(); navigate('/rooms') }}>رجوع للغرف</button>
        </form>
      </main>
    )
  }

  return (
    <main className={`screen voice-screen v-depth ${theme ? 'has-theme' : ''}`} style={!theme && v?.bg ? { backgroundImage: `linear-gradient(rgba(15, 11, 34, .35), rgba(15, 11, 34, .5)), url("${v.bg}")`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}>
      {theme && <div className={`v-theme v-th-${theme}`} aria-hidden="true" />}
      <header className="v-top">
        <button type="button" className="v-ic" aria-label="رجوع" onClick={() => navigate('/rooms')}>›</button>
        <button type="button" className="v-leave v-leave-top" onClick={leave}>خروج</button>
        <div className="v-t"><b className={`v-tn ${(v?.name || '').length > 22 ? 'v-tn-xl' : (v?.name || '').length > 14 ? 'v-tn-l' : ''}`}>{v?.locked ? '🔒 ' : ''}{v?.owner ? '🎉' : '👑'} {v?.name || 'الملوك القدماء'}</b><small>{v?.num ? <span className="room-idt" dir="ltr">ID {v.num}</span> : null}{v?.owner ? `🎙 حفلة ${v.ownerName}` : '🎙 غرفة صوتية'} · {ar(st.people.length || v?.here || 0)} موجودين{st.status === 'reconnecting' ? ' · بيرجع يتصل...' : ''}</small></div>
        {pfs && <button type="button" className={`v-ic v-ic-heart ${pfs.me ? 'on' : ''}`} aria-label={pfs.me ? 'الغي متابعة الحفلة' : 'تابع الحفلة'} onClick={togglePartyFollow}>{pfs.me ? '❤️' : '🤍'}</button>}
        <button type="button" className="v-ic v-ic-people" aria-label="الموجودين" onClick={() => setSheet({ kind: 'people' })}>👥<i>{ar(roomPeople.length)}</i></button>
        <button type="button" className="v-ic" aria-label="إعدادات الغرفة" onClick={() => setSheet({ kind: 'topic' })}>⚙️</button>
      </header>
      <PkBar room={id} pk={pk.cur} me={me} royal={royal} showToast={showToast} onSupport={(side, g) => {
        // الفرق: الدعم لأول واحد في الفريق (وبيتحسب للفريق كله)
        const c = pk.cur
        const to = side === 'A' ? ((c.teamA || [])[0] || c.a) : ((c.teamB || [])[0] || c.b)
        const name = side === 'A' ? c.aName : c.bName
        if (!to || to === me) { showToast('مينفعش تدعم نفسك 😄'); return false }
        if (g.id === 'rose') { throwAt(to, name, '🌹'); return true }
        return sendGift(id, to, g.id).then(() => true).catch((e) => { showToast(e?.response?.message || 'رصيدك مش مكفي 🪙'); return false })
      }} />
      {!pk.cur && <PkResult pk={pk.last} />}


      {st.status === 'nortc' && (
        IOS_OTHER
          ? <div className="v-error v-error-col"><span>📵 المتصفح ده مش بيشغّل الصوت على الآيفون — افتح الغرفة في Safari وهتشتغل على طول</span><div className="v-error-act"><a className="v-btn-gold" href={safariHref()}>🧭 افتح في Safari</a><button type="button" className="v-btn-line" onClick={() => setMicFix('nortc')}>طريقة تانية</button></div></div>
          : <div className="v-error"><span>📵 متصفحك قافل الصوت، فمش هتقدر تتكلم ولا تسمع من هنا</span><button type="button" className="v-btn-gold" onClick={() => setMicFix('nortc')}>اعرف الحل</button></div>
      )}
      {st.status === 'error' && (
        <div className="v-error"><span>{st.error}</span><button type="button" className="v-btn-gold" onClick={lk.reconnect}>جرب تاني</button></div>
      )}
      {st.status === 'on' && !st.canPlay && (
        <button type="button" className="v-unlock" onClick={lk.startAudio}>🎧 دوس هنا علشان تسمع الصوت</button>
      )}
      {(micFix === 'tap' || (st.micDenied && !micFix)) && mySeat && !st.mic && <button type="button" className="v-unlock v-micgo" onClick={micRetry}>🎙 دوس هنا علشان تفتح المايك وتتكلم</button>}

      {incomingCoupleInvite && (
        <div className="v-couple-invite" role="status">
          <span>💞 شريكك بيدعوك تطلع على المايك</span>
          <button type="button" className="v-btn-gold" disabled={coupleBusy || !freeRingSeats.length} onClick={acceptCoupleInvite}>{freeRingSeats.length ? 'اقبل' : 'الكراسي مشغولة'}</button>
          <button type="button" className="v-btn-line" onClick={lk.dismissCoupleInvite}>رفض</button>
        </div>
      )}
      {/* الكراسي صفوف: فوق مجلس العرش (للمشرفين)، وتحته كراسي الأعضاء */}
      {v?.owner ? (
        /* 🎉 الحفلة: كراسي صفوف أفقية (من غير مجلس العرش)، وعددها من ٥ لـ ٢٠ */
        <div className="v-rows">
          <div className={`v-grid ${ring.length > 15 ? 'v-grid-dense' : ''}`}>
            {ring.map((s, i) => (
              <div key={i} className="v-pos">
                <Seat seatNumber={i + 1} host={!!s && s.uid === v.owner} coupleMark={seatCoupleMark(s, 'ring', i)} curse={curseOn} s={s} dense={ring.length > 15} mod={s && isRoomMod(s.uid)} team={s && pk.cur?.status === 'live' && (pk.cur.teamA || []).length ? pkSideOf(pk.cur, s.uid) : ''} mark={s && pkMark(pk.last, s.uid)} hits={s && lk.hits[s.uid]} emo={s && emoOf(s.uid)} wave={s && itemOn(perksAll, s.uid, 'wave')} side="ring" got={s && wish.w?.received?.[s.uid]} locked={v.seats.locked.includes(i)} speaking={s && speaking(s.uid)} muted={s && v.muted[s.uid]} love={s && loveOf(s.uid)} onTap={() => tapSeat('ring', i)} />
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* 👑 الملوك القدماء: الدايرة زي ما هي — النص لمجلس العرش، وحواليه كراسي الأعضاء */
        <div className="v-circle">
          <div className="v-ring" />
          {ringLinks.map(({ i, left, top }) => (
            <span key={i} className="vs-couple-mark vs-couple-bridge" style={{ left, top }} role="img" aria-label="الكابل على المايك" />
          ))}
          <div className="v-center">
            <span className="v-ankh">☥</span>
            <div className="v-throne">
              {throneOrder.map((i) => (
                <Seat coupleMark={seatCoupleMark(center[i], 'center', i)} curse={curseOn} key={i} s={center[i]} mark={center[i] && pkMark(pk.last, center[i].uid)} hits={center[i] && lk.hits[center[i].uid]} emo={center[i] && emoOf(center[i].uid)} wave={center[i] && itemOn(perksAll, center[i].uid, 'wave')} side="center" big={i === 0} speaking={center[i] && speaking(center[i].uid)}
                  got={center[i] && wish.w?.received?.[center[i].uid]} muted={center[i] && v?.muted?.[center[i].uid]} love={center[i] && loveOf(center[i].uid)} onTap={() => v && tapSeat('center', i)} />
              ))}
            </div>
          </div>
          {ring.map((s, i) => (
            <div key={i} className="v-pos" style={RING_POS[i]}>
              <Seat coupleMark={seatCoupleMark(s, 'ring', i)} curse={curseOn} s={s} mod={s && isRoomMod(s.uid)} team={s && pk.cur?.status === 'live' && (pk.cur.teamA || []).length ? pkSideOf(pk.cur, s.uid) : ''} mark={s && pkMark(pk.last, s.uid)} hits={s && lk.hits[s.uid]} emo={s && emoOf(s.uid)} wave={s && itemOn(perksAll, s.uid, 'wave')} side="ring" got={s && wish.w?.received?.[s.uid]} locked={v.seats.locked.includes(i)} speaking={s && speaking(s.uid)} muted={s && v.muted[s.uid]} love={s && loveOf(s.uid)} onTap={() => tapSeat('ring', i)} />
            </div>
          ))}
        </div>
      )}

      {royal && requests.length > 0 && (
        <button type="button" className="v-reqs" onClick={() => setSheet({ kind: 'reqs' })}>✋ طلبات الكراسي ({ar(requests.length)})</button>
      )}

      <section className="v-listen">
        <h4>🎧 بيسمعوا ({ar(listeners.length)})</h4>
        <div className="v-lrow">
          {listeners.slice(0, 40).map((p) => (
            <button key={p.uid} type="button" className="v-l" onClick={() => setSheet({ kind: 'person', uid: p.uid, name: p.name, seated: false })}>
              <Face uid={p.uid} name={p.name} size={38} />
              {v?.hands?.[p.uid] && <i className="v-l-hand">✋</i>}
            </button>
          ))}
          {listeners.length === 0 && <small className="v-none">لسه محدش بيسمع بس</small>}
        </div>
      </section>

      {topSup && (
        <button type="button" className="v-topsup" onClick={() => navigate(`/u/${topSup.uid}`)}>
          <span className="v-topsup-c">👑</span><Face uid={topSup.uid} name={topSup.name} size={26} /><b>{topSup.name}</b><small>أكبر داعم النهارده · <Coin size="sm" /> {fmtCoins(topSup.n)}</small>
        </button>
      )}
      {v?.pinned && <div className="v-pinned"><span>📌</span>{v.pinned}</div>}
      {v?.chatLock && <div className="v-locked-chat">🔒 الشات مقفول — المشرفين بس اللي بيكتبوا</div>}
      <div className="v-chat" ref={chatRef}>
        {lines.map((l) => <div key={l.id} className={`v-cm ${l.sys ? 'v-sys' : ''}`}>{l.sys ? <>{l.text}{l.join && l.uid !== me && <button type="button" className="v-welcome" onClick={() => { mention(l.join); setDraft((d) => d.includes('نورت') ? d : `${d}نورت 🌹`) }}>👋 رحّب بيه</button>}</> : <>{l.mine ? <b>{l.name}:</b> : <button type="button" className="v-cm-name" onClick={() => mention(l.name)} aria-label={`منشن ${l.name}`}>{l.name}:</button>} {l.s ? <Sticker i={l.s} size={56} /> : l.text}</>}</div>)}
      </div>

      <footer className="v-bar">
        <form className="v-inp" onSubmit={(e) => { e.preventDefault(); sendText() }}>
          <input ref={inpRef} value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={200} disabled={!canTalk(me)} placeholder={canTalk(me) ? 'اكتب حاجة...' : '🔒 الشات مقفول دلوقتي'} />
          <button type="submit" className={`v-send ${draft.trim() ? 'on' : ''}`} aria-label="ابعت" disabled={!canTalk(me) || !draft.trim()} onMouseDown={(e) => e.preventDefault()}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M20 12H5m0 0 6-6m-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </form>
        <button type="button" className="v-btn" aria-label="تفاعل" onClick={() => setSheet({ kind: 'react' })}>😀</button>
        {/* اختصارات الغرفة في العمود فوق المايك */}
        <div className="v-side">
          <button type="button" className="v-btn v-btn-games" aria-label="الألعاب" onClick={() => setSheet({ kind: 'games' })}><GoldIcon name="games" size={30} /></button>
          {!play && <button type="button" className="v-btn v-btn-env" aria-label="عيدية" onClick={() => setEnvSheet(true)}><EnvIcon size={24} /></button>}
          <button type="button" className="v-btn" aria-label="هدية" onClick={() => openGift()}><GoldIcon name="gift" size={28} /></button>
          <button type="button" className={`v-btn v-btn-music${v?.music?.playing || lk.roomAudio.sharing || lk.roomAudio.remoteSharing ? ' v-btn-music-on' : ''}`}
            aria-label="إعدادات الصوت" aria-haspopup="dialog" aria-expanded={sheet?.kind === 'audio'}
            onClick={() => setSheet({ kind: 'audio' })}>
            <span aria-hidden="true">♪</span>
          </button>
        </div>
        <button type="button" className={`v-btn ${st.mic ? 'v-mic-on' : 'v-mic-off'}`}
          aria-label={st.mic ? 'اقفل المايك' : 'افتح المايك'} onClick={toggleMic}>
          <MicIcon off={!st.mic} />
        </button>
      </footer>

      {/* 🔔 رسايل الخاص وانت في الغرفة: إشعار + رد سريع (ليك انت بس) */}
      <RoomDMNotice showToast={showToast} />

      {!play && <EnvelopeLayer room={id} me={me} sheetOpen={envSheet} onSheet={setEnvSheet} showToast={showToast} />}

      {sheet?.kind === 'audio' && (
        <Sheet onClose={() => setSheet(null)}>
          <span className="grabber" aria-hidden="true" />
          <h2 className="sheet-title">الصوت</h2>
          <div className="v-sound-panel" role="dialog" aria-label="إعدادات الصوت">
            <label className="v-sound-level"><span>صوت المايكات عندك</span><input type="range" min="0" max="1" step="0.05" value={lk.roomAudio.voiceVolume} onChange={(e) => lk.roomAudio.setVolume('voice', Number(e.target.value))} /></label>
            <label className="v-sound-level"><span>صوت الموسيقى عندك</span><input type="range" min="0" max="1" step="0.05" value={music.muted ? 0 : music.vol} onChange={(e) => { music.setVol(Number(e.target.value)); if (music.muted) music.setMuted(false) }} /></label>
            {v?.music && (
        <div className={`v-music ${v.music.playing ? 'on' : ''}`}>
          <span className="v-music-ic">{v.music.playing ? <span className="v-eq"><i /><i /><i /><i /></span> : '⏸'}</span>
          <span className="v-music-t"><small>🎵 {v.music.playing ? 'شغّالة دلوقتي' : 'واقفة'}</small><b>{v.music.title}</b></span>
          {music.blocked && v.music.playing && !music.muted ? <button type="button" className="v-btn-gold v-music-go" onClick={music.unlock}>🎧 اسمع</button> : (
            <button type="button" className="v-sbtn" aria-label={music.muted ? 'شغّل الصوت عندي' : 'اكتم الأغاني عندي'} onClick={() => music.setMuted(!music.muted)}>{music.muted ? '🔇' : '🔊'}</button>
          )}
          {royal && (v.music.playing
            ? <button type="button" className="v-sbtn" aria-label="وقّف مؤقتًا" onClick={() => musicAct(id, 'pause').catch(() => {})}>⏸</button>
            : <button type="button" className="v-sbtn" aria-label="كمّل" onClick={() => musicAct(id, 'resume').catch(() => {})}>▶️</button>)}
          {royal && <button type="button" className="v-sbtn" aria-label="اللي بعدها" onClick={() => musicAct(id, 'next', {}).catch(() => {})}>⏭</button>}
        </div>
      )}
            {lk.roomAudio.sharing ? (
              <button type="button" className="menu-item" onClick={lk.roomAudio.stopShare}>⏹ إيقاف مشاركة الصوت</button>
            ) : supportsRoomAudioShare() ? (
              <button type="button" className="menu-item" disabled={!mySeat || !st.canPublish || st.status !== 'on'} onClick={() => lk.roomAudio.share().catch((e) => { if (e?.name !== 'NotAllowedError') showToast(e?.message || 'مقدرناش نشارك الصوت') })}>🎵 شغّل صوت تبويب في الروم</button>
            ) : (
              <p className="sheet-sub">تشغيل أغاني من تطبيق تاني زي Spotify في الروم غير متاح في النسخة دي.</p>
            )}
            {royal && <details className="v-sound-songs"><summary>مكتبة الروم والملفات المرفوعة</summary><SongsBox room={id} v={v} showToast={showToast} /></details>}
          </div>
        </Sheet>
      )}

      {sheet?.kind === 'teams' && (
        <Sheet onClose={() => setSheet(null)}>
          <span className="grabber" aria-hidden="true" />
          <h2 className="sheet-title">🔴🔵 تحدي فرق</h2>
          <p className="sheet-sub">كراسي ١–٤ الفريق الأحمر، وكراسي ٥–٨ الفريق الأزرق. أي هدية أو وردة لحد في الفريق بتتحسب للفريق كله، وآخر دقيقة بالضعف 🔥</p>
          <div className="v-throws">
            {[3, 5, 10].map((m) => (
              <button key={m} type="button" className="pill-btn pill-gold" onClick={() => { pkAct(id, { action: 'teams', mins: m }).then(() => showToast('⚔️ تحدي الفرق بدأ!')).catch((er) => showToast(er?.response?.message || 'حصلت مشكلة')); setSheet(null) }}>⚔️ {ar(m)} دقايق</button>
            ))}
          </div>
        </Sheet>
      )}
      {sheet?.kind === 'support' && (
        <Sheet onClose={() => setSheet(null)}>
          <span className="grabber" aria-hidden="true" />
          <SupportBoard />
        </Sheet>
      )}
      {sheet?.kind === 'react' && (
        <Sheet className="v-react-sheet" onClose={() => setSheet(null)}>
          <div className="v-reacts">{REACTS.map((e) => <button key={e} type="button" onClick={() => sendReact(e)}>{e}</button>)}</div>
          <p className="gs-lbl">{mySeat ? '✨ إيموشنات كيمت المتحركة — بتظهر على كرسيك' : '✨ إيموشنات كيمت المتحركة — بتتبعت في الشات'}</p>
          <StickerPanel onSend={(sid) => sendReact(sid)} />
        </Sheet>
      )}
      {sheet?.kind === 'topic' && (
        <Sheet className="v-set" onClose={() => setSheet(null)}>
          <h2 className="sheet-title">⚙️ إعدادات الغرفة</h2>
          <div className="v-quick">
            <button type="button" className="v-qbtn" onClick={() => setSheet({ kind: 'support' })}><span>💪</span>الداعمين</button>
            {royal && !pk.cur && <button type="button" className="v-qbtn" onClick={() => setSheet({ kind: 'teams' })}><span>⚔️</span>تحدي الفرق</button>}
          </div>
          {royal && <>
          <button type="button" className={`v-chatlock ${v?.chatLock ? 'on' : ''}`} onClick={() => act('chatlock', { on: !v?.chatLock }, v?.chatLock ? '🔓 الشات اتفتح للكل' : '🔒 الشات اتقفل — المشرفين بس')}>
            {v?.chatLock ? '🔓 افتح الشات للكل' : '🔒 اقفل الشات (المشرفين بس يكتبوا)'}
          </button>
          <RoomText key={`w${v?.welcome}`} label="📣 رسالة الترحيب" hint="بتظهر لكل حد بيدخل الروم" value={v?.welcome || ''} onSave={(t) => act('welcome', { text: t }, t ? '📣 رسالة الترحيب اتحفظت' : 'رسالة الترحيب اتشالت')} />
          <RoomText key={`p${v?.pinned}`} label="📌 رسالة مثبّتة" hint="بتفضل ظاهرة فوق الشات" value={v?.pinned || ''} onSave={(t) => act('pin', { text: t }, t ? '📌 الرسالة اتثبّتت' : 'الرسالة المثبّتة اتشالت')} />
          {canAppoint && (
            <>
              <p className="rename-lbl">🛡 مشرفين الغرفة <small>({ar(v?.mods?.length || 0)} من ١٠)</small></p>
              {(v?.mods || []).length === 0 ? <small className="v-bgby">لسه مفيش مشرفين — دوس على أي حد في الغرفة واختار «خليه مشرف»</small> : (
                <div className="v-mods">
                  {v.mods.map((m) => (
                    <div key={m.uid} className="v-mod">
                      <Face uid={m.uid} name={m.name} size={34} /><b>{m.name}</b>
                      <button type="button" onClick={() => { if (window.confirm(`تشيل الإشراف من ${m.name}؟`)) act('mod', { uid: m.uid, on: false }, `${m.name} مبقاش مشرف`) }}>شيل</button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
          {canAppoint && (v?.banned || []).length > 0 && (
            <>
              <p className="rename-lbl">⛔ الممنوعين من الروم <small>({ar(v.banned.length)})</small></p>
              <div className="v-mods">
                {v.banned.map((m) => (
                  <div key={m.uid} className="v-mod">
                    <Face uid={m.uid} name={m.name} size={34} /><b>{m.name}</b>
                    <button type="button" className="v-unban" onClick={() => act('ban', { uid: m.uid, on: false }, `✅ ${m.name} يقدر يدخل تاني`)}>فك المنع</button>
                  </div>
                ))}
              </div>
            </>
          )}
          {v && (v.owner || isAdminUid(roles, me)) && <>
          <p className="rename-lbl">🎴 صورة الغلاف <small>(بتظهر في قايمة الحفلات)</small></p>
          <div className="v-bgrow">
            {v.cover ? <img className="v-coverprev" src={v.cover} alt="" /> : <span className="v-coverprev v-bgnone">من غير غلاف</span>}
            <div className="v-bgbtns">
              <button type="button" className="pill-btn pill-gold" disabled={coverBusy} onClick={() => coverRef.current?.click()}>{coverBusy ? 'بيترفع...' : v.cover ? '🎴 غيّر الغلاف' : '🎴 اختار غلاف'}</button>
              {v.cover && <button type="button" className="pill-btn" disabled={coverBusy} onClick={() => changeCover(null)}>✕ شيل الغلاف</button>}
            </div>
          </div>
          <input ref={coverRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) changeCover(f) }} />
          </>}
          <p className="rename-lbl">🖼 خلفية الغرفة</p>
          <div className="v-bgrow">
            {v?.bg ? <img className="v-bgprev" src={v.bg} alt="" /> : <span className="v-bgprev v-bgnone">الخلفية العادية</span>}
            <div className="v-bgbtns">
              <button type="button" className="pill-btn pill-gold" disabled={bgBusy} onClick={() => bgRef.current?.click()}>{bgBusy ? 'بيترفع...' : v?.bg ? '🖼 غيّر الصورة' : '🖼 اختار صورة'}</button>
              {v?.bg && <button type="button" className="pill-btn" disabled={bgBusy} onClick={() => changeBg(null)}>✕ شيل الخلفية</button>}
            </div>
          </div>
          {v?.bg && v.bgBy && <small className="v-bgby">آخر تغيير: {v.bgBy}</small>}
          {v && (v.owner || isAdminUid(roles, me)) && <PartyRename key={v.name} v={v} showToast={showToast} />}
          {v?.owner && <>
          <p className="rename-lbl">🪑 عدد الكراسي</p>
          <div className="v-count">
            <button type="button" className="v-sbtn" aria-label="كرسي أقل" disabled={ring.length <= 5} onClick={() => act('seatcount', { n: ring.length - 1 })}>−</button>
            <b>{ar(ring.length)}</b>
            <button type="button" className="v-sbtn" aria-label="كرسي زيادة" disabled={ring.length >= 20} onClick={() => act('seatcount', { n: ring.length + 1 })}>+</button>
            <small className="v-bgby">من ٥ لـ ٢٠ · لو قلّلت، اللي على الكراسي اللي اتشالت بينزلوا</small>
          </div>
          </>}
          <p className="rename-lbl">🎵 أغاني الغرفة</p>
          <SongsBox room={id} v={v} showToast={showToast} />
          <p className="rename-lbl">🔒 قفل الغرفة برقم سري</p>
          {v?.locked ? (
            <div className="v-lockrow">
              <span className="v-lockon">🔒 الغرفة مقفولة — اللي يدخل لازم يكتب الرقم</span>
              <form className="rename-row" onSubmit={(e) => { e.preventDefault(); doLock(newPin) }}>
                <input className="input" type="tel" inputMode="numeric" maxLength={6} placeholder="رقم جديد" value={newPin} onChange={(e) => setNewPin(e.target.value.replace(/[^0-9]/g, ''))} aria-label="رقم سري جديد" />
                <button type="submit" className="pill-btn pill-gold" disabled={lockBusy || newPin.length < 4}>غيّر الرقم</button>
              </form>
              <button type="button" className="pill-btn" disabled={lockBusy} onClick={() => doLock(null)}>🔓 افتح الغرفة للكل</button>
            </div>
          ) : (
            <form className="rename-row" onSubmit={(e) => { e.preventDefault(); doLock(newPin) }}>
              <input className="input" type="tel" inputMode="numeric" maxLength={6} placeholder="من ٤ لـ ٦ أرقام" value={newPin} onChange={(e) => setNewPin(e.target.value.replace(/[^0-9]/g, ''))} aria-label="الرقم السري" />
              <button type="submit" className="pill-btn pill-gold" disabled={lockBusy || newPin.length < 4}>🔒 اقفل</button>
            </form>
          )}
          <small className="v-bgby">المشرفين وصاحب الحفلة بيدخلوا من غير رقم، واللي قاعدين على الكراسي دلوقتي بيفضلوا جوه.</small>
          <input ref={bgRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) changeBg(f) }} />
          {v?.owner && (v.owner === me || isAdminUid(roles, me)) && <button type="button" className="pill-btn pill-danger" style={{ marginTop: 8 }} onClick={() => {
            if (!window.confirm('تقفل الحفلة؟ كل اللي جوه هيخرجوا')) return
            closeParty(v.id).then(() => { exit?.(); navigate('/rooms') }).catch((e) => showToast(e?.response?.message || 'حصلت مشكلة'))
          }}>⏻ اقفل الحفلة خالص</button>}
          </>}
        </Sheet>
      )}
      {sheet?.kind === 'people' && (
        <Sheet onClose={() => setSheet(null)}>
          <h2 className="sheet-title">👥 الموجودين في الغرفة ({ar(roomPeople.length)})</h2>
          {[['على الكراسي 🎤', roomPeople.filter((p) => seatedUids.has(p.uid))], ['بيسمعوا 🎧', roomPeople.filter((p) => !seatedUids.has(p.uid))]].map(([title, list]) => list.length > 0 && (
            <div key={title} className="vp-sec">
              <p className="vp-h">{title} ({ar(list.length)})</p>
              {list.map((p) => (
                <button key={p.uid} type="button" className="vp-row" onClick={() => setSheet({ kind: 'person', uid: p.uid, name: p.name, seated: seatedUids.has(p.uid) })}>
                  <Face uid={p.uid} name={p.name} size={40} />
                  <span className="vp-name"><UserName name={p.uid === me ? `${p.name} (انت)` : p.name} uid={p.uid} role={isAdminUid(roles, p.uid) ? 'admin' : null} /></span>
                  <span className="vp-st">{speaking(p.uid) ? '🗣 بيتكلم' : v?.muted?.[p.uid] ? '🔇' : v?.hands?.[p.uid] ? '✋' : ''}</span>
                </button>
              ))}
            </div>
          ))}
          {roomPeople.length === 0 && <p className="game-hint">محدش في الغرفة دلوقتي</p>}
        </Sheet>
      )}
      {sheet?.kind === 'reqs' && (
        <Sheet onClose={() => setSheet(null)}>
          <h2 className="sheet-title">✋ طلبات الكراسي</h2>
          {requests.length === 0 && <p className="game-hint">مفيش طلبات دلوقتي</p>}
          {requests.map((r) => (
            <div key={r.uid} className="v-req">
              <Face uid={r.uid} name={r.name} size={42} />
              <span className="v-req-n"><b>{r.name}</b>{r.seat != null && <small>طالب كرسي {ar(r.seat + 1)}</small>}</span>
              <button type="button" className="v-req-ok" onClick={() => act('invite', { uid: r.uid }, `${r.name} طلع على الكرسي 🎤`)}>قبول</button>
              <button type="button" className="v-req-no" onClick={() => act('clearhand', { uid: r.uid }, 'اترفض الطلب')}>رفض</button>
            </div>
          ))}
        </Sheet>
      )}
      {sheet?.kind === 'seat' && (
        <Sheet onClose={() => setSheet(null)}>
          <h2 className="sheet-title">كرسي فاضي</h2>
          {!sheet.locked && <button type="button" className="menu-item" onClick={() => { act('sit', { side: 'ring', seat: sheet.i }); setSheet(null) }}>🎤 اقعد عليه</button>}
          <button type="button" className="menu-item" onClick={() => { act('lock', { seat: sheet.i, on: !sheet.locked }, sheet.locked ? 'الكرسي اتفتح' : 'الكرسي اتقفل 🔒'); setSheet(null) }}>{sheet.locked ? '🔓 افتح الكرسي' : '🔒 اقفل الكرسي'}</button>
        </Sheet>
      )}
      {sheet?.kind === 'move' && (
        <Sheet onClose={() => setSheet(null)}>
          <h2 className="sheet-title">🔀 انقل {sheet.name} لكرسي</h2>
          <div className="v-move">
            {v.seats.ring.map((x, k) => (
              <button key={k} type="button" disabled={!!x || v.seats.locked.includes(k)} onClick={() => { act('move', { uid: sheet.uid, seat: k }, `🔀 ${sheet.name} اتنقل لكرسي ${ar(k + 1)}`); setSheet(null) }}>
                {x ? '👤' : v.seats.locked.includes(k) ? '🔒' : '🪑'}<small>{ar(k + 1)}</small>
              </button>
            ))}
          </div>
        </Sheet>
      )}
      {sheet?.kind === 'games' && <MiniGamesSheet room={id} me={me} onClose={() => setSheet(null)} showToast={showToast} />}
      {sheet?.kind === 'person' && (
        <Sheet className="up-sheet" onClose={() => setSheet(null)}>
          {/* 👑 نفس البروفايل الملكي الموحّد — جوه شيت فوق الغرفة: الصوت والمايك والكرسي زي ما هم */}
          <UnifiedProfile uid={sheet.uid} embedded showToast={showToast}
            roomTag={sheet.uid === v?.owner ? '🎉 صاحب الحفلة' : isRoomMod(sheet.uid) ? '🛡 مشرف الغرفة' : ''} />
          {sheet.uid === me ? (
            <>
              {GIFTS_ON && <button type="button" className="menu-item" onClick={() => openGift(me)}>🎁 ابعت لنفسك هدية</button>}
              {sheet.seated && <button type="button" className="menu-item" onClick={() => { act('leave', {}, 'نزلت من الكرسي'); setSheet(null) }}>⬇️ انزل من الكرسي</button>}
            </>
          ) : (
            <>
              {royal && mySeat && sheet.seated && !pk.cur && (
                <div className="v-throws">
                  {[3, 5, 10].map((m) => (
                    <button key={m} type="button" className="pill-btn pill-gold" onClick={() => { pkAct(id, { action: 'invite', to: sheet.uid, mins: m }).then(() => showToast(`⚔️ بعتنا التحدي لـ ${sheet.name}`)).catch((er) => showToast(er?.response?.message || 'حصلت مشكلة')); setSheet(null) }}>⚔️ تحداه {ar(m)} د</button>
                  ))}
                </div>
              )}
              {canAppoint && sheet.uid !== v?.owner && !isAdminUid(roles, sheet.uid) && (
                <button type="button" className="menu-item danger" onClick={() => { if (window.confirm(`تمنع ${sheet.name} من الروم دي؟ هيطلع ومش هيقدر يدخلها تاني`)) { act('ban', { uid: sheet.uid, on: true }, `⛔ ${sheet.name} اتمنع من الروم`); setSheet(null) } }}>⛔ امنعه من الروم دي</button>
              )}
              {canAppoint && sheet.uid !== v?.owner && (isRoomMod(sheet.uid)
                ? <button type="button" className="menu-item" onClick={() => { act('mod', { uid: sheet.uid, on: false }, `${sheet.name} مبقاش مشرف`); setSheet(null) }}>🛡 شيل الإشراف</button>
                : <button type="button" className="menu-item" onClick={() => { act('mod', { uid: sheet.uid, on: true }, `🛡 ${sheet.name} بقى مشرف في الغرفة`); setSheet(null) }}>🛡 خليه مشرف في الغرفة دي</button>)}
              {royal && sheet.seated && (
                <>
                  {v.seats.ring.some((x, k) => !x && !v.seats.locked.includes(k)) && <button type="button" className="menu-item" onClick={() => setSheet({ kind: 'move', uid: sheet.uid, name: sheet.name })}>🔀 انقله لكرسي تاني</button>}
                  <button type="button" className="menu-item" onClick={() => { act('mute', { uid: sheet.uid, on: !v.muted[sheet.uid] }, v.muted[sheet.uid] ? 'اتفك الكتم' : 'اتكتم 🔇'); setSheet(null) }}>{v.muted[sheet.uid] ? '🔊 فك الكتم' : '🔇 اكتم صوته'}</button>
                  <button type="button" className="menu-item danger" onClick={() => { act('kick', { uid: sheet.uid }, 'نزل من الكرسي'); setSheet(null) }}>⬇️ نزّله من الكرسي</button>
                </>
              )}
              {canInviteCouple && sheet.uid === partnerId && (
                <button type="button" className="menu-item" disabled={coupleBusy} onClick={sendCoupleInvite}>💞 ادعُ شريكك للمايك</button>
              )}
              {royal && !sheet.seated && (
                <button type="button" className="menu-item" onClick={() => { act('invite', { uid: sheet.uid }, `${sheet.name} طلع على الكرسي 🎤`); setSheet(null) }}>🎤 طلّعه على كرسي{v?.hands?.[sheet.uid] ? ' (طالب كرسي ✋)' : ''}</button>
              )}
            </>
          )}
        </Sheet>
      )}
      {sheet?.kind === 'gift' && (
        <GiftPanel room={id} people={giftPeople.map((p) => (p.self ? { ...p, name: 'لنفسي' } : p))} to={sheet.to || giftPeople.find((p) => !p.self)?.uid || me}
          voiceLayout groups lucky={!play} anon couple onClose={() => setSheet(null)} showToast={showToast} />
      )}
      <GiftFX cur={gq.cur} onStart={gq.started} />
      {curse.phase === 'fly' && <CurseFly key={curse.at} gift={curse.gift} />}
      {micFix && micFix !== 'tap' && <MicFix kind={micFix} onRetry={micRetry} onClose={() => setMicFix(null)} />}
      <RoomCoupleGifts room={id} me={me} />
      <VipEntry people={roomPeople} Face={Face} />
      {toast}
    </main>
  )
}
