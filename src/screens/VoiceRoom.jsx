import { ROOM_SOUND_EFFECTS, playThemeSound, playRoomActivitySound, prepareRoomActivitySound } from '../sound.js'
import { useSoundMuted, setSoundMuted } from '../emojis.jsx'
import './voice-couple.css'
import './voice-room-bear.css'
import { useVoiceRoomActivity, VoiceActivityTabs, VoiceActivityFeed, swipeTabs } from './voice-room-activity.jsx'
import './voice-room-depth.css'
import './voice-room-settings.css'
import './voice-audio.css'
import { setRoomAnnouncements, setRoomGravity, setRoomSpeedMode, useRoomAnnouncements, useRoomGravity, useRoomSpeedMode } from '../roomAnnouncements.js'
import { supportsRoomAudioShare } from '../voiceRoomAudio.js'
import { PhonePlayerPanel, PhoneLibrarySheet, RoomSongBar } from '../components/PhonePlayer.jsx'
import { useIsGuest, GuestWall } from '../components/Signup.jsx'
import { GoldIcon } from '../components/SkinArt.jsx'
import { Home, Back, Close, Gear, Lock, Members, Mic, RoomChat, RoomSeat, RoomTheme, RoomVolume } from '../components/Icons.jsx'
import { MiniGamesSheet, useRoomWins } from '../components/MiniGames.jsx'
import { MoraChatCard, useRoomMoras, mergeMoraLines } from '../components/MoraChatCard.jsx'
import { usePk, pkAct, pkRose, pkSideOf, usePkCfg } from '../pk.js'
import { PkBar, PkResult, pkMark, SupportBoard } from '../components/Pk.jsx'
import { useRoyalAudio } from '../components/support-royal-audio.js'
import BottomNav from '../components/BottomNav.jsx'
// الغرفة الصوتية "الملوك القدماء" — شكل الدايرة:
// النص (مجلس العرش) للأدمن والمشرفين، والدايرة اللي برّه للأعضاء، واللي تحت بيسمعوا
// الصوت مباشر عن طريق LiveKit (على سيرفرنا)، والكلام والتفاعلات بتتبعت جوه الغرفة ومش بتتحفظ
import { useLayoutEffect, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Avatar, Sheet, UserName, useToast } from '../components/ui.jsx'
import { PhoneMusicIcon } from '../components/RoomPhoneMusic.jsx'
import { isAdminUid } from '../roles.js'
import { pb } from '../pb/client.js'
import { Sticker, StickerPanel } from '../components/Chat.jsx'
import { emojiOf, useEmojis, preloadNoisyEmojis } from '../emojis.jsx'
import { usePerks, useFrame, coupleOf, itemOn } from '../perks.js'
import { EnvelopeLayer, EnvIcon } from '../components/Envelope.jsx'
import { RoomCoupleGifts } from '../components/CoupleGifts.jsx'
import GiftPanel from '../components/GiftPanel.jsx'
import { useWeekTop } from '../weektop.jsx'
import { useAuth } from '../auth.jsx'
import RoomDMNotice from '../components/RoomDMNotice.jsx'
import { useUser } from '../dm.js'
import NewbieTag from '../components/welcome/NewbieTag.jsx'
import { MemberWave } from '../components/MemberArt.jsx'
import Quick3dIcon from '../components/Quick3dIcon.jsx'
import { isMemberArt, setArtCalm } from '../vipArt.js'
import { colorIndex } from '../rooms.js'
import { hasBadWord, useFilter } from '../filter.js'
import { logDiag } from '../diag.js'
import { ar } from '../utils.js'
import { useFollowStats, followParty } from '../follow.js'
import UnifiedProfile from '../components/profile/UnifiedProfile.jsx'
import roomMusicIcon from '../assets/room-music.webp'
import roomHeadphonesIcon from '../assets/room-headphones.webp'
import { useVoiceRoom, voiceAct, setVoiceBg, setVoiceCover, lockVoice, useSongs, uploadSong, deleteSong, musicAct, SONG_MAX_MB, seatOf, REACTS, THROWS_DAY } from '../voice.js'
import { useVoiceSession } from '../voiceSession.jsx'
import { GIFTS_ON, giftOf, sendGift, useGiftFeed, useGiftQueue } from '../gifts.js'
import GiftFX from '../components/GiftFX.jsx'
import MicFix, { micErrKind, micPerm, IOS_OTHER, safariHref } from '../components/MicFix.jsx'
import { useVips, vipLevelOf, vipPieceOn } from '../vip.js'
import { hasVipKit, vipKitArt, SwanArt, SwanFrame } from '../components/SwanVip.jsx'
import RoomChatRanks, { useRoomChatRanks } from '../components/RoomChatRanks.jsx'
import { VipEntry } from '../components/Vip.jsx'
import { royalKit, RoyalMicWave, RoyalBubble, VipDecor } from '../components/VipRoyal.jsx'
import UniversalAvatarFrame from '../components/UniversalAvatarFrame.jsx'
import { useSeatSize } from '../seatSize.js'
import { useWish, useWishDone, SeatGot } from '../components/Wish.jsx'
import { JackpotPill } from '../components/Jackpot.jsx'
import { LuckHappyStrip } from '../components/LuckHappy.jsx'
import { closeParty, renameParty } from '../party.js'

import { useMyCoins } from '../components/Coins.jsx'
import { isPlay } from '../browser.js'
import { GameCenterSheet, GameDock } from '../gamecenter/GameCenter.jsx'
import IceInvite from '../gamecenter/IceInvite.jsx'
import { GC_GAMES } from '../gamecenter/registry.js'
import { playSafe } from '../playSafe.js'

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

// 🎙️ صورة العضو على المايك: قطر الصورة = مقاس دايرة المقعد (واحد لكل المقاعد اللي في نفس الصف)
// والإطار (من المتجر أو قطعة أو VIP) بيتحسب من القطر ده في UniversalAvatarFrame — مابيصغّرش الصورة أبداً
function SeatFace({ uid, name, talking, got, memberWave }) {
  const memberships = useVips()
  const level = vipLevelOf(memberships, uid)
  const equippedFrame = useFrame(uid)
  const vipFrame = !equippedFrame && hasVipKit(level) && vipPieceOn(memberships, uid, 'round')
  const ref = useRef(null)
  const [box, setBox] = useState({ size: 0, cell: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    const seat = el.closest('.vs')
    const update = () => setBox((b) => {
      const size = el.clientWidth, cell = seat ? seat.clientWidth : 0
      return b.size === size && b.cell === cell ? b : { size, cell }
    })
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    if (seat) observer.observe(seat)
    return () => observer.disconnect()
  }, [])
  // 🎙️ موجة الطقم الملكي: بس والعضو بيتكلم فعلاً (حالة الكلام من LiveKit)
  const wave = talking && level > 0 && royalKit(level) && vipPieceOn(memberships, uid, 'seat')
  // 🎙️ موجة العضو الخاصة بتتحط في نفس طبقة الصورة (زي الموجة الملكية): في نص الصورة بالظبط وورا الصورة مش فوقها
  return <span ref={ref} className="vs-face">
    {box.size > 0 && <UniversalAvatarFrame uid={uid} name={name} size={box.size} cell={box.cell}
      frameId={equippedFrame || ''} vipLevel={vipFrame ? level : 0}
      mic={memberWave ? <MemberWave id={memberWave} /> : wave ? <RoyalMicWave level={level} uid={uid} /> : null}
      score={got ? <SeatGot n={got} /> : null} />}
    {box.size > 0 && level > 0 && royalKit(level) && vipPieceOn(memberships, uid, 'seat') && <VipDecor level={level} uid={uid} place="seat" speaking={talking} />}
  </span>
}

const ILLUSTRATED_SEATS = {
  bear: ['winged-bear-seat'],
  velvet: ['velvet-chair-seat'],
  pets: ['plush-bunny-seat', 'plush-kitten-seat'],
  lanterns: ['amber-lantern-seat', 'glass-orb-seat'],
  crystals: ['amethyst-seat', 'aquamarine-seat'],
  celestial: ['crescent-seat', 'cloud-star-seat'],
}
const SEAT_LOOK_NAMES = {
  classic: 'كرسي كيمت', mic: 'مايك', celebrate: 'نجمة',
  bear: 'الدب المجنّح', velvet: 'الكرسي القطيفة', pets: 'الأرانب والقطط',
  lanterns: 'الفوانيس والكرات الزجاجية', crystals: 'الأحجار الكريمة', celestial: 'الهلال والنجوم',
}

const SEAT_SPEAKING_SPARKS = {
  lanterns: ['·', '✦', '·'],
  crystals: ['◆', '✧', '◇'],
  celestial: ['★', '✦', '★'],
}

function IllustratedSeatArt({ look, index = 0 }) {
  const images = ILLUSTRATED_SEATS[look]
  const src = `${import.meta.env.BASE_URL}skins/${images[index % images.length]}.webp`
  return <img className="v-illustrated-seat-art" src={src} alt="" aria-hidden="true" decoding="async" />
}

function Seat({ s, side, locked, speaking, muted, hand, big, onTap, hits, mark, team, got, mod, love, emo, wave, coupleMark, seatNumber, host, look, index, reduceMotion, emptyVip }) {
  const illustrated = side !== 'center' && Object.prototype.hasOwnProperty.call(ILLUSTRATED_SEATS, look)
  const vipChair = !s && !locked && emptyVip > 0
  const talking = s && speaking && !muted
  const wtop = useWeekTop()
  return (
    <button type="button" data-occ={s ? '1' : undefined} data-uid={s?.uid || undefined} aria-label={seatNumber ? `مايك ${seatNumber}${s ? `، ${s.name}` : locked ? '، مقفول' : ''}` : undefined} className={`vs ${(vipChair || (illustrated && !s && !locked)) ? 'vs-illustrated-empty' : ''} ${host ? 'vs-host' : ''} ${big ? 'vs-big' : ''} ${side === 'center' ? 'vs-royal' : ''} ${talking ? 'vs-talk' : ''} ${team ? `vs-team-${team}` : ''} ${s && wave ? `vs-w vs-w-${wave}` : ''}`} onClick={onTap}>
      <span className="vs-av">
        {talking && <><i className="vs-wave" /><i className="vs-wave vs-wave2" /></>}
        {talking && illustrated && !reduceMotion && <span aria-hidden="true" className={`v-bear-voice-sparks v-seat-sparks-${look}`}>
          {(SEAT_SPEAKING_SPARKS[look] || ['✦', '♥', '✧']).map((spark, i) => <i key={i}>{spark}</i>)}
        </span>}
        {s ? <SeatFace uid={s.uid} name={s.name} talking={talking} got={got} memberWave={talking && isMemberArt(wave) ? wave : null} />
          : <span className="vs-empty">{locked ? '🔒' : vipChair ? <SwanArt level={emptyVip} name="seat" className="v-illustrated-seat-art v-vip-seat-art" /> : side === 'center' ? '👑' : illustrated ? <IllustratedSeatArt look={look} index={index} /> : <><span className="v-seat-classic">+</span><span className="v-seat-mic-icon"><Mic /></span><span className="v-seat-celebrate-icon">✦</span></>}</span>}
        {/* 🧟 لعنة المومياء: الصورة بتتغطّى بالمومياء المتحركة وبترجع لوحدها (الكرسي الفاضي والمايك مالهمش دعوة) */}
        {hand && <i className="vs-hand">✋</i>}
        {mark === 'win' && <i className="vs-pkwin" aria-label="بطل التحدي">⚔️👑</i>}
        {mark === 'lose' && <i className="vs-pklose" aria-hidden="true">🍅</i>}
        {love && <i key={love} className="vs-love" aria-hidden="true">💞</i>}
        {/* 😀 الإيموشن اللي صاحب الكرسي داسه: بيظهر على كرسيه هو بس */}
        {s && emo && <i key={emo.id} className={`vs-emo ${emo.s ? 'vs-emo-stk' : ''}`} aria-hidden="true">{emo.s ? <Sticker i={emo.s} size={big ? 92 : 66} auto mute /> : emo.emoji}</i>}
        {(hits || []).map((h) => <i key={h.id} className={`vs-hit ${h.e === '🍅' ? 'vs-splat' : 'vs-rose'}`} aria-hidden="true">{h.e}</i>)}
      </span>
      {coupleMark && <span className={`vs-couple-mark vs-couple-${coupleMark}`} role="img" aria-label="الكابل على المايك" />}
      {!s && seatNumber && <small className="vs-seat-id" dir="ltr">{seatNumber}</small>}
      {(s || locked || side === 'center') && (
        <span className="vs-name-line">
          {host && <span className="vs-host-icon" role="img" aria-label="صاحب الروم"><Home size={11} /></span>}
          <span className="vs-nm">{s && wtop?.uid === s.uid ? '👑 ' : ''}{s && mod ? '🛡 ' : ''}{s ? s.name : locked ? 'مقفول' : 'للمشرفين'}</span>
        </span>
      )}
    </button>
  )
}

function SpeedModeDialog({ onCancel, onConfirm }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} className="v-speed-dialog" aria-labelledby="v-speed-title" onCancel={(event) => { event.preventDefault(); onCancel() }}>
    <h2 id="v-speed-title">وضع السرعة</h2>
    <p>لتخفيف الحركة في الغرفة، وضع السرعة بيوقّف مؤثرات الهدايا عندك ويجمع الهدايا المتكررة في رسالة واحدة في الشات.</p>
    <div className="v-speed-actions">
      <button type="button" className="pill-btn pill-gold" onClick={onConfirm}>تأكيد</button>
      <button type="button" className="pill-btn" autoFocus onClick={onCancel}>إلغاء</button>
    </div>
  </dialog>
}

const VOICE_CONNECTION_LABELS = {
  on: 'متصل بالصوت',
  connecting: 'جاري الاتصال بالصوت',
  reconnecting: 'بيحاول يرجع يتصل',
  locked: 'الغرفة مقفولة برقم سري',
  banned: 'الدخول للغرفة غير متاح',
  nortc: 'المتصفح مش بيدعم اتصال الصوت',
  error: 'اتصال الصوت تعذّر',
}

function RoomInvite({ id, name, locked, showToast, onClose }) {
  const link = new URL(window.location.href)
  link.search = ''
  link.hash = `/voice/${encodeURIComponent(id)}`
  const input = useRef(null)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link.href)
      showToast('رابط الغرفة اتنسخ')
    } catch {
      input.current?.select()
      showToast('اختار نسخ من القائمة عشان تنسخ رابط الغرفة')
    }
  }
  const share = async () => {
    try { await navigator.share({ title: name, url: link.href }) }
    catch (error) { if (error.name !== 'AbortError') await copy() }
  }
  return <Sheet className="v-set v-settings v-room-invite" onClose={onClose}>
    <h2 className="sheet-title">دعوة للغرفة</h2>
    <b>{name}</b>
    <input ref={input} className="input" dir="ltr" aria-label="رابط الغرفة" value={link.href} readOnly onFocus={(event) => event.currentTarget.select()} />
    {locked && <small>الضيف هيحتاج الرقم السري عشان يدخل الغرفة.</small>}
    <button type="button" className="pill-btn pill-gold" onClick={copy}>نسخ رابط الغرفة</button>
    {typeof navigator.share === 'function' && <button type="button" className="pill-btn" onClick={share}>مشاركة الرابط</button>}
  </Sheet>
}

function RoomMicTest({ onClose }) {
  const [status, setStatus] = useState('idle')
  const [level, setLevel] = useState(0)
  const run = useRef(null)
  const stop = () => {
    const current = run.current
    run.current = null
    if (!current) return
    cancelAnimationFrame(current.frame)
    current.stream?.getTracks().forEach((track) => track.stop())
    current.context?.close().catch(() => {})
  }
  useEffect(() => {
    const onVisibility = () => { if (document.hidden && run.current) { stop(); setStatus('idle'); setLevel(0) } }
    document.addEventListener('visibilitychange', onVisibility)
    return () => { document.removeEventListener('visibilitychange', onVisibility); stop() }
  }, [])
  async function start() {
    if (run.current) return
    const current = {}
    run.current = current
    setStatus('starting')
    try {
      const Context = window.AudioContext || window.webkitAudioContext
      if (!Context || !navigator.mediaDevices?.getUserMedia) throw new Error('unsupported')
      current.context = new Context()
      const resumed = current.context.resume().then(() => true, () => false)
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (run.current !== current) { stream.getTracks().forEach((track) => track.stop()); return }
      current.stream = stream
      if (!await resumed) throw new Error('audio context unavailable')
      if (run.current !== current) return
      const analyser = current.context.createAnalyser()
      analyser.fftSize = 512
      current.context.createMediaStreamSource(stream).connect(analyser)
      const samples = new Uint8Array(analyser.fftSize)
      let last = 0
      function sample(now) {
        if (run.current !== current) return
        if (now - last >= 80) {
          analyser.getByteTimeDomainData(samples)
          const rms = Math.sqrt(samples.reduce((sum, value) => sum + ((value - 128) / 128) ** 2, 0) / samples.length)
          setLevel(Math.min(100, Math.round(rms * 360)))
          last = now
        }
        current.frame = requestAnimationFrame(sample)
      }
      current.frame = requestAnimationFrame(sample)
      setStatus('active')
    } catch {
      if (run.current !== current) return
      stop()
      setStatus('error')
    }
  }
  return <Sheet className="v-set v-settings" onClose={onClose}>
    <h2 className="sheet-title">اختبار المايك</h2>
    <p className="sheet-sub">الاختبار على جهازك بس. صوت الاختبار مش بيتبعت للغرفة.</p>
    {status === 'active' && <meter className="v-mic-meter" aria-label="مستوى صوت المايك" min="0" max="100" low="3" high="85" optimum="60" value={level} />}
    {status === 'error' && <small role="alert">مقدرناش نفتح المايك للاختبار. راجع إذن المايك في المتصفح.</small>}
    <button type="button" className="pill-btn pill-gold" disabled={status === 'starting'} onClick={status === 'active' ? () => { stop(); setLevel(0); setStatus('idle') } : start}>
      {status === 'starting' ? 'جاري فتح المايك…' : status === 'active' ? 'إنهاء الاختبار' : 'ابدأ اختبار المايك'}
    </button>
    <button type="button" className="pill-btn" onClick={onClose}>رجوع لإعدادات الصوت</button>
  </Sheet>
}

function RoomPresets({ v, onAction }) {
  const [name, setName] = useState('')
  const presets = v.look.presets || []
  return <div className="v-settings-content">
    <div className="v-room-presets">
      {presets.map((preset) => <div className="v-room-preset" key={preset.key}>
        {preset.room && <img src={`${import.meta.env.BASE_URL}skins/${preset.room}.webp`} alt="" />}
        <b>{preset.name}</b>
        <small>{ar(preset.count)} كراسي · {SEAT_LOOK_NAMES[preset.seat] || SEAT_LOOK_NAMES.classic}</small>
        <button type="button" className="pill-btn pill-gold" onClick={() => onAction('applypreset', { key: preset.key }, 'شكل الغرفة اتطبّق')}>طبّق الشكل</button>
        <button type="button" className="pill-btn" aria-label={`حذف ${preset.name}`} onClick={() => onAction('deletepreset', { key: preset.key }, 'الشكل اتمسح')}>حذف</button>
      </div>)}
    </div>
    {presets.length < 4 && <form className="rename-row" onSubmit={(event) => {
      event.preventDefault()
      if (name.trim()) onAction('savepreset', { name: name.trim() }, 'شكل الغرفة اتحفظ')
    }}>
      <input className="input" aria-label="اسم الشكل" placeholder="اسم الشكل" maxLength={24} value={name} onChange={(event) => setName(event.target.value)} />
      <button type="submit" className="pill-btn pill-gold" disabled={!name.trim()}>احفظ الشكل الحالي</button>
    </form>}
    <small className="v-bgby">الشكل بيحفظ اختيار الخلفية من المعرض، وشكل المايك وعدد الكراسي.</small>
  </div>
}

function RoomSettingsTile({ label, icon, onClick, pressed, description, className = '' }) {
  return (
    <button type="button" className={`v-settings-tile ${className}`} onClick={onClick} aria-pressed={pressed}>
      <span className="v-settings-icon" aria-hidden="true">{icon}</span>
      <span className="v-settings-tile-label">{label}{description && <small>{description}</small>}</span>
      {description && typeof pressed === 'boolean' && <span className="v-settings-switch" aria-hidden="true" />}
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
const pinDigits = (value) => value.replace(/[٠-٩۰-۹]/g, (digit) =>
  String('٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹'.indexOf(digit) % 10)
).replace(/[^0-9]/g, '')
const NEON_PALACE = 'neon-palace'
const NEON_PALACE_ART = `${import.meta.env.BASE_URL}skins/${NEON_PALACE}.webp?v=2`
const ROOM_THEMES = { black: 'أسود', blue: 'أزرق', green: 'أخضر', pink: 'وردي', purple: 'بنفسجي', sand: 'رملي', white: 'فاتح' }
const OPERATIONS = { savepreset: 'حفظ شكل الغرفة', applypreset: 'تطبيق شكل محفوظ', deletepreset: 'حذف شكل محفوظ', rename: 'تغيير اسم الغرفة', mod: 'تعديل المشرفين', kick: 'إنزال من كرسي', mute: 'تعديل كتم المايك', invite: 'قبول طلب كرسي', lock: 'تعديل قفل كرسي', seatcount: 'تغيير عدد الكراسي', look: 'تغيير مظهر الغرفة', topic: 'تغيير الموضوع', welcome: 'تعديل الترحيب', pin: 'تعديل الترحيب الإضافي', ban: 'تعديل القائمة السوداء', chatlock: 'تعديل قفل الشات', move: 'نقل عضو بين الكراسي', clearhand: 'رفض طلب كرسي', background: 'تغيير الخلفية', password: 'تعديل قفل الغرفة', cover: 'تغيير صورة الغرفة' }

function RoomOperations({ room }) {
  const [result, setResult] = useState(null)
  useEffect(() => {
    let active = true
    pb.send('/api/kemet/voice/operations', { query: { room }, requestKey: null })
      .then(({ items }) => { if (active) setResult({ items }) })
      .catch(() => { if (active) setResult({ error: true }) })
    return () => { active = false }
  }, [room])
  if (!result) return <p role="status">بيحمّل السجل…</p>
  if (result.error) return <p role="alert">مقدرناش نحمّل السجل، افتحه تاني.</p>
  if (!result.items.length) return <p>لسه مفيش عمليات مسجّلة.</p>
  return <ul className="v-operation-list">{result.items.map((entry, index) => (
    <li key={`${entry.at}-${index}`}><b>{OPERATIONS[entry.action] || 'تعديل الغرفة'}</b><small>{entry.name} · {new Date(entry.at).toLocaleString('ar-EG-u-nu-latn')}</small></li>
  ))}</ul>
}

function RoomHeadphones({ muted }) {
  return <span className={`v-room-headphones${muted ? ' is-muted' : ''}`} aria-hidden="true"><img src={roomHeadphonesIcon} alt="" draggable={false} /></span>
}

function RoomMusicIcon() {
  return <img className="v-music-icon" src={roomMusicIcon} alt="" aria-hidden="true" draggable={false} />
}

function RoomMusicPlayer({ room, current, list, run, canManage }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!current?.playing) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [current?.playing])
  const position = current?.playing ? Math.max(0, (now - current.at) / 1000) : (current?.pos || 0)
  const duration = current?.dur || 0
  const index = list.findIndex((song) => song.id === current?.song)
  const play = (song) => run(musicAct(room, 'play', { song: song.id }))
  return <div className="v-music-player">
    <div className="v-music-now"><RoomMusicIcon /><b>{current?.title || 'مفيش أغنية شغالة'}</b></div>
    {duration > 0 && <><progress aria-label="تقدّم الأغنية" max={duration} value={Math.min(duration, position)} /><small dir="ltr">{mmss(Math.min(position, duration))} / {mmss(duration)}</small></>}
    {canManage && <div className="v-music-buttons">
      <button type="button" className="v-sbtn" aria-label="الأغنية السابقة" disabled={index < 0 || list.length < 2} onClick={() => play(list[(index + list.length - 1) % list.length])}>⏮</button>
      <button type="button" className="v-sbtn" aria-label={current?.playing ? 'إيقاف مؤقت' : 'تشغيل'} disabled={!current && !list.length} onClick={() => current ? run(musicAct(room, current.playing ? 'pause' : 'resume')) : play(list[0])}>{current?.playing ? '⏸' : '▶'}</button>
      <button type="button" className="v-sbtn" aria-label="الأغنية التالية" disabled={!current || list.length < 2} onClick={() => run(musicAct(room, 'next', { from: current.song }))}>⏭</button>
    </div>}
  </div>
}

function SongsBox({ room, showToast, music, canManage }) {
  const list = useSongs(room, canManage)
  const ref = useRef(null)
  const [busy, setBusy] = useState('')
  const cur = music.now
  const run = (p, ok) => p.then(() => ok && showToast(ok)).catch((e) => showToast(e?.response?.message || 'حصلت مشكلة'))
  async function uploadFiles(files) {
    if (!files.length || busy) return
    let uploaded = 0
    const failures = []
    for (const [index, file] of files.entries()) {
      setBusy(`${ar(index + 1)} من ${ar(files.length)}`)
      if (!/^audio\//.test(file.type) && !/\.(mp3|m4a|aac|ogg|wav|opus)$/i.test(file.name)) {
        failures.push('اختار ملفات صوت')
        continue
      }
      try { await uploadSong(room, file); uploaded += 1 } catch (error) {
        failures.push(error?.message === 'song too big' ? `أقصى حجم للأغنية ${SONG_MAX_MB} ميجا` : error?.response?.message || 'حصلت مشكلة في الرفع')
      }
    }
    setBusy('')
    showToast(failures.length ? `اتحمّل ${ar(uploaded)} من ${ar(files.length)}. ${failures[0]}` : `اتحمّل ${ar(uploaded)} ملف صوت`)
  }
  return (
    <div className="v-songs">
      <RoomMusicPlayer room={room} current={cur} list={list || []} run={run} canManage={canManage} />
      <label className="v-sound-level"><span>صوت الموسيقى عندي</span><input type="range" min="0" max="1" step="0.05" value={music.muted ? 0 : music.vol} onChange={(e) => { music.setVol(Number(e.target.value)); if (music.muted) music.setMuted(false) }} /></label>
      {music.mediaError && cur?.playing && !music.muted && <div role="status">
        <small>{music.mediaError}</small>
        <button type="button" className="pill-btn" onClick={music.unlock}>جرّب تاني</button>
      </div>}
      {music.blocked && cur?.playing && !music.muted && <button type="button" className="pill-btn pill-gold" onClick={music.unlock}>فعّل صوت الموسيقى</button>}
      {canManage && <>
      <button type="button" className="pill-btn pill-gold v-songup" disabled={!!busy} onClick={() => ref.current?.click()}>{busy ? `بيتّحمّل ${busy}` : 'إضافة أغاني'}</button>
      <input ref={ref} type="file" accept="audio/*,.mp3,.m4a,.aac,.ogg,.wav,.opus" multiple hidden onChange={(e) => { const files = Array.from(e.target.files || []); e.target.value = ''; uploadFiles(files) }} />
      {list === null ? <small className="v-bgby">بيحمّل...</small> : list.length === 0 ? <small className="v-bgby">لسه مفيش أغاني في القائمة</small> : (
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
      </>}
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
  const vipRanks = useVips()
  const composerVip = vipLevelOf(vipRanks, me)
  const swanComposer = hasVipKit(composerVip) && vipPieceOn(vipRanks, me, 'emblem')
  const navigate = useNavigate()
  const v = useVoiceRoom(id)
  const ownerVip = vipLevelOf(vipRanks, v?.owner)
  // 👑 كرسي الـ VIP بقى شكل من أشكال المايك: بيظهر لو صاحب الغرفة VIP وسايب الشكل الأساسي، ولو اختار شكل تاني يظهر اللي اختاره
  const ownerVipSeat = hasVipKit(ownerVip) && vipPieceOn(vipRanks, v?.owner, 'seat') ? ownerVip : 0
  const emptyVip = ownerVipSeat && (v?.look?.seat || 'classic') === 'classic' ? ownerVipSeat : 0
  const ownerFrame = hasVipKit(ownerVip) && vipPieceOn(vipRanks, v?.owner, 'square')
  const neonPalace = v?.look.room === NEON_PALACE
  const [toast, showToast] = useToast()
  const seatSize = useSeatSize()
  // الصوت شغال من مكان عام (voiceSession) علشان يفضل شغال لو رحت أي شاشة تانية
  const { roomId, lk, sys, enter, exit, music } = useVoiceSession()
  // 🎧 تطبيق بيمنع سحب صوته: بنقول بس (منع الصدى بيفضل شغّال)
  const autoMusic = lk.roomAudio.autoMusic
  useEffect(() => {
    if (autoMusic) showToast('🎧 التطبيق ده مابيسمحش بنقل صوته · شغّلها من «أغاني موبايلك»')
  }, [autoMusic]) // eslint-disable-line react-hooks/exhaustive-deps
  // 🎮 اللي بيكسب في ألعاب الغرفة بيظهر للكل
  const announcements = useRoomAnnouncements(me)
  const gravity = useRoomGravity(me)
  const speedMode = useRoomSpeedMode(me)
  const soundsMuted = useSoundMuted()
  // 🐢 وضع السرعة: الإطارات المتحركة بتبان ثابتة جوه الغرفة بس
  useEffect(() => { setArtCalm(speedMode); return () => setArtCalm(false) }, [speedMode])
  const [confirmSpeedMode, setConfirmSpeedMode] = useState(false)
  const [gameAnnouncement, setGameAnnouncement] = useState(null)
  useRoomWins(id, (text) => setGameAnnouncement({ text }), { enabled: announcements, acrossRooms: true })
  useEffect(() => {
    if (!gameAnnouncement) return
    const timeout = setTimeout(() => setGameAnnouncement(null), 4200)
    return () => clearTimeout(timeout)
  }, [gameAnnouncement])
  useEffect(() => { enter(id) }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  // الحفلة اتقفلت وانت جوه: نخرج من الصوت
  useEffect(() => { if (v === null && roomId === id) exit() }, [v, roomId, id]) // eslint-disable-line react-hooks/exhaustive-deps
  const { st } = lk
  const [arrivalWelcome, setArrivalWelcome] = useState(null)
  const welcome = v?.welcome?.trim()
  const previousPin = v?.pinned?.trim()
  useEffect(() => {
    if (arrivalWelcome !== null || roomId !== id || st.status !== 'on' || !v) return
    setArrivalWelcome([previousPin, welcome].filter((text, index, messages) =>
      text && messages.indexOf(text) === index).join('\n'))
  }, [arrivalWelcome, id, previousPin, roomId, st.status, v, welcome])
  useEffect(() => {
    if (!arrivalWelcome) return
    const timer = window.setTimeout(() => setArrivalWelcome(''), 5000)
    return () => window.clearTimeout(timer)
  }, [arrivalWelcome])
  const badWords = useFilter()
  const [draft, setDraft] = useState('')
  const [gcGame, setGcGame] = useState(null) // 🎮 اللعبة المفتوحة في النافذة السفلية
  const [sheet, setSheet] = useState(null) // { kind: 'seat'|'person'|'topic'|'react', ... }
  const royalAudio = useRoyalAudio(sheet?.kind === 'support')
  // الهدايا: أي هدية بتتبعت في الغرفة بتظهر للكل
  const gq = useGiftQueue()
  const [giftVibration, setGiftVibration] = useState(false)
  const [listenBusy, setListenBusy] = useState(false)
  const roomGiftEffects = v?.look.effects !== 'off'
  const roomEmoSound = v?.look.esnd !== 'off'
  const emoCat = useEmojis()
  useEffect(() => { if (roomEmoSound && emoCat.size) preloadNoisyEmojis() }, [roomEmoSound, emoCat])
  const showGiftEffects = roomGiftEffects && !speedMode
  useEffect(() => gq.clear, [id]) // الغرفة اتغيرت/اتقفلت: الهدايا القديمة تتشال
  const wish = useWish(id)
  useWishDone(wish.w, showToast)
  useGiftFeed(id, (r) => {
    if (showGiftEffects) gq.push(r)
    if (giftVibration) navigator.vibrate?.(65)
    wish.tick()
    const c = r.from && coupleOf(perksAll, r.from)
    if (showGiftEffects && c && c.partner === r.to) { const at = Date.now(); setLove({ a: r.from, b: r.to, at }); setTimeout(() => setLove((x) => (x?.at === at ? null : x)), 4000) }
  })
  const { admin: iAdmin } = useMyCoins()
  const play = isPlay() // نسخة جوجل بلاي: من غير ألعاب الحظ
  const perksAll = usePerks()
  const theme = v?.owner && !v.look.room ? itemOn(perksAll, v.owner, 'theme') : '' // 🏛 خلفية الحفلة اللي صاحبها شاريها
  const [envSheet, setEnvSheet] = useState(false) // 🧧
  // عمود الاختصارات (الألعاب/العيدية/الموسيقى): بيتقفل ويتفتح بسهم، وبيفتكر اختيارك
  const [sideOpen, setSideOpen] = useState(() => { try { return localStorage.getItem('kemet.vside') !== '0' } catch { return true } })
  // 💬 فتح وقفل «الكل/الهدايا/الدردشة» (بيتحفظ زي عمود الاختصارات)
  const [chatOpen, setChatOpen] = useState(() => { try { return localStorage.getItem('kemet.vchat') !== '0' } catch { return true } })
  const chatSeen = useRef('')
  const toggleChat = () => setChatOpen((o) => { if (o) chatSeen.current = messages[messages.length - 1]?.id || ''; try { localStorage.setItem('kemet.vchat', o ? '0' : '1') } catch { /* مش مهم */ } return !o })
  const toggleSide = () => setSideOpen((o) => { try { localStorage.setItem('kemet.vside', o ? '0' : '1') } catch { /* مش مهم */ } return !o })
  // 💞 هدية بين اتنين مرتبطين: قلب فوق الكرسيين
  const [love, setLove] = useState(null)
  const loveOf = (uid) => (love && (love.a === uid || love.b === uid) ? love.at : null)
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
    let cancelled = false
    micPerm().then((permission) => {
      if (cancelled) return
      AUTO_MIC_DONE.add(key)
      if (permission !== 'granted') {
        setMicFix(permission === 'denied' ? 'denied' : 'tap')
        return
      }
      lk.setMic(true).catch((e) => micFailed(e, 'voice.automic', true))
    })
    return () => { cancelled = true }
  }, [id, !!mySeat, seatAt, st.canPublish, st.mic, iMuted]) // eslint-disable-line react-hooks/exhaustive-deps
  // 🎙 المايك ماشتغلش: نعرف ليه، ونسجّل السبب (علشان نعرف لو فيه مشكلة في متصفح معيّن)
  const [micFix, setMicFix] = useState(null) // null | 'tap' | 'denied' | 'nomic' | 'busy' | 'other'
  async function micFailed(e, where, auto, retry = true) {
    const kind = micErrKind(e)
    const perm = await micPerm()
    logDiag(where, e, { name: e?.name || '', kind, perm })
    // الإذن موجود أصلاً: المايك اتلخبط لحظة (لمسات سريعة، النظام لسه بيقفل التراك القديم) — نجرب تاني بهدوء مرة واحدة
    if (retry && perm === 'granted' && mySeat && !iMuted) {
      await new Promise((r) => setTimeout(r, 800))
      try { await lk.setMic(true); setMicFix(null); return } catch (e2) { return micFailed(e2, where + '.retry', auto, false) }
    }
    // لسه ماترفضش نهائي (العضو قفل الرسالة أو المتصفح مستني لمسة): زرار «افتح المايك»
    if (kind === 'denied' && perm !== 'denied' && auto) return setMicFix('tap')
    // رسالة «الأذونات» بس لما الإذن مرفوض فعلاً — غير كده المشكلة إن المايك مشغول
    setMicFix(kind === 'denied' && perm === 'granted' ? 'busy' : kind)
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
  // كل اللي في الغرفة (اللي بيسمعوا + اللي على الكراسي) — علشان شريط «منوّر» بتاع الـ VIP
  const roomPeople = useMemo(() => {
    const m = new Map(st.people.map((p) => [p.uid, p]))
    if (v) for (const s of [...v.seats.center, ...v.seats.ring]) if (s && !m.has(s.uid)) m.set(s.uid, { uid: s.uid, name: s.name })
    return [...m.values()]
  }, [st.people, v])
  // 🔒 الشات مقفول: بيظهر كلام المشرفين وصاحب الغرفة والأدمن بس
  const canTalk = (uid) => !v?.chatLock || uid === v?.owner || isRoomMod(uid) || isAdminUid(roles, uid)
  const [activityTab, setActivityTab] = useState('chat')
  const [activityMuted, setActivityMuted] = useState(() => localStorage.getItem('kemet-room-activity-muted') === '1')
  const [animatedMessage, setAnimatedMessage] = useState(null)
  const chatRef = useRef(null)
  const followsChat = useRef(true)
  const [hasNewRoomMessage, setHasNewRoomMessage] = useState(false)
  const messages = lk.chat.filter((line) => line.mine || canTalk(line.uid))
  const visibleLines = [...sys.map((line) => ({ ...line, sys: true })), ...messages].slice(-40)
  const chatRanks = useRoomChatRanks(visibleLines)
  const connectedToRoom = st.status === 'on' && roomId === id
  const { challenges, reload: refreshMoras } = useRoomMoras(connectedToRoom ? id : null)
  const chatLines = mergeMoraLines(visibleLines, challenges.filter((challenge) => (challenge.a === me || canTalk(challenge.a)) && (challenge.status === 'open' || challenge.status === 'done')))
  const lastLine = chatLines.at(-1)
  const lastLineKey = lastLine?.mora ? lastLine.id + ':' + lastLine.mora.status : lastLine?.id
  const lastMessageId = messages.at(-1)?.id
  const previousMessage = useRef(lastMessageId)
  const roomMuted = lk.roomAudio.roomMuted
  const cue = (kind) => { if (!activityMuted && !roomMuted && !speedMode) playRoomActivitySound(kind) }
  const activity = useVoiceRoomActivity(v && roomId === id ? id : null, (kind, sourceRoom) => {
    if (activityTab === 'all' || sourceRoom === id) cue(kind)
  })
  const chatCue = useRef(cue)
  chatCue.current = cue
  useEffect(() => {
    if (!lastMessageId || previousMessage.current === lastMessageId) return
    previousMessage.current = lastMessageId
    chatCue.current('chat')
    setAnimatedMessage(lastMessageId)
    if (!followsChat.current) setHasNewRoomMessage(true)
    const timer = setTimeout(() => setAnimatedMessage(null), 600)
    return () => clearTimeout(timer)
  }, [lastMessageId])
  useEffect(() => {
    const chat = chatRef.current
    if (chat && activityTab === 'chat' && followsChat.current) chat.scrollTop = chat.scrollHeight
  }, [activityTab, lastLineKey])

  function toggleActivitySound() {
    if (activityMuted) prepareRoomActivitySound()
    setActivityMuted(!activityMuted)
    localStorage.setItem('kemet-room-activity-muted', activityMuted ? '0' : '1')
  }

  function trackChatScroll(event) {
    const chat = event.currentTarget
    followsChat.current = chat.scrollHeight - chat.clientHeight - chat.scrollTop <= 24
    if (followsChat.current) setHasNewRoomMessage(false)
  }

  function jumpToLatestMessage() {
    const chat = chatRef.current
    if (!chat) return
    followsChat.current = true
    chat.scrollTop = chat.scrollHeight
    setHasNewRoomMessage(false)
  }

  const pk = usePk(id)
  const pkCfg = usePkCfg()
  const teamMins = pkCfg.teamMins.includes(sheet?.mins) ? sheet.mins : pkCfg.teamMins.includes(5) ? 5 : pkCfg.teamMins[0]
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
    if (pin && !/^[0-9]{4,6}$/.test(pin)) return showToast('الرقم السري من 4 لـ 6 أرقام')
    setLockBusy(true)
    try { await lockVoice(id, pin); setNewPin(''); showToast(pin ? `🔒 الغرفة اتقفلت — الرقم: ${pin}` : '🔓 الغرفة اتفتحت للكل') } catch (e) { showToast(e?.response?.message || 'حصلت مشكلة') }
    setLockBusy(false)
  }
  const act = (action, body, ok) => voiceAct(id, action, body).then(() => ok && showToast(ok)).catch((e) => showToast(e?.response?.message || e?.message || 'حصلت مشكلة'))

  const { musicMode } = lk
  const micWait = useRef(null)
  const stRef = useRef(st)
  stRef.current = st
  useEffect(() => () => clearTimeout(micWait.current), [])
  async function toggleMic() {
    if (!mySeat) return showToast('اقعد على كرسي الأول علشان تتكلم 🎤')
    if (iMuted) return showToast('المشرف كاتم صوتك 🔇')
    if (!st.canPublish) {
      // ⚠️ مانعيدش الاتصال وهو لسه بيتوصّل: كل دوسة كانت بتقطع المحاولة وتبدأ من الأول، فالصوت يفضل فاصل
      if (st.status === 'connecting' || st.status === 'reconnecting') return showToast('لحظة... الصوت بيتوصّل')
      if (st.status !== 'on') { lk.reconnect(); return showToast('لحظة... بنوصّل الصوت') }
      // متصل بس إذن المايك لسه ماوصلش بعد ما قعدت: نستنى شوية قبل ما نعيد الاتصال
      clearTimeout(micWait.current)
      micWait.current = setTimeout(() => { if (!stRef.current.canPublish && stRef.current.status === 'on') lk.reconnect() }, 5000)
      return showToast('لحظة... بنجهّز المايك')
    }
    if (lk.micBusy()) return
    const on = !st.mic
    try { await lk.setMic(on); setMicFix(null) } catch (e) { micFailed(e, 'voice.mic', false, on) }
  }
  function toggleRoomSound() {
    lk.roomAudio.setRoomMuted(!roomMuted)
    if (roomMuted) {
      lk.startAudio()
      if (music.now?.playing && !music.muted) music.unlock()
    }
  }

  async function enterListeningMode() {
    if (!mySeat || listenBusy) return
    setListenBusy(true)
    try {
      await lk.setMic(false)
      lk.roomAudio.stopShare()
      await voiceAct(id, 'leave')
      setMicFix(null)
      showToast('نزلت من الكرسي ولسه بتسمع الغرفة')
    } catch (error) {
      showToast(error?.response?.message || 'مقدرناش نفعّل وضع الاستماع. جرّب تاني')
    } finally {
      setListenBusy(false)
    }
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
    // لو انت قاعد على المايك: «لنفسي» بتاخد رقم كرسيك وبتدخل مع «كل المايك»
    let mine = ''
    if (v) { if (v.seats.center.some((x) => x?.uid === me)) mine = '👑'; else { const i = v.seats.ring.findIndex((x) => x?.uid === me); if (i >= 0) mine = ar(i + 1) } }
    return [{ uid: me, name: 'لنفسي', seat: mine, self: true }, ...[...m].map(([uid, x]) => ({ uid, ...x }))]
  }, [v, st.people, me])
  // 🎁 لوحة الهدايا (GiftPanel): لمين، التابات، العدد، والكومبو جواها
  function openGift(uid) {
    if (!GIFTS_ON) return showToast('🎁 الهدايا جاية قريب')
    setSheet({ kind: 'gift', to: uid || '' })
  }
  // خروج: بيقفل الصوت وبينزل من الكرسي
  function leave() {
    exit()
    navigate('/rooms', { replace: true })
  }
  // زرار الرجوع بتاع الموبايل/المتصفح جوه الغرفة: بيفتح «خيارات الخروج» بدل ما يخرّجك
  const inRoomNow = st.status === 'on' && roomId === id
  useEffect(() => {
    if (!inRoomNow) return
    const here = () => location.hash.split('?')[0] === `#/voice/${id}`
    history.pushState({ ...(history.state || {}), kemetGuard: 1 }, '', location.href)
    const onPop = () => {
      if (!here()) return
      history.pushState({ ...(history.state || {}), kemetGuard: 1 }, '', location.href)
      setSheet((s) => (s?.kind === 'exit' ? null : { kind: 'exit' }))
    }
    addEventListener('popstate', onPop)
    return () => removeEventListener('popstate', onPop)
  }, [inRoomNow, id])
  // 😀 قاعد على كرسي: الإيموشن بيظهر على كرسيك (فوق) وفي الشات (تحت) مع بعض — مش قاعد: في الشات بس
  function sendReact(e) {
    setSheet(null)
    // الإيموشن الصوتي/الفيديو بيعدي على السيرفر الأول (قفل الصوت في الغرفة)، وبعدها يظهر على الكرسي
    const noisy = typeof e === 'number' && !!emojiOf(e)?.noisy
    if (noisy && !roomEmoSound) return showToast('🔇 الإيموشنات الصوتية مقفولة في الغرفة دي')
    if (mySeat) lk.react(e)
    if (!canTalk(me)) return mySeat ? undefined : showToast('🔒 الشات مقفول دلوقتي — المشرفين بس اللي بيكتبوا')
    const why = (err) => showToast(err?.response?.message || 'الرسالة ماتبعتتش، جرب تاني')
    if (typeof e === 'number') lk.saySticker(e).catch(why)
    else lk.say(e).catch(why)
  }
  function sendText() {
    const t = draft.trim()
    if (!t) return
    if (!canTalk(me)) return showToast('🔒 الشات مقفول دلوقتي — المشرفين بس اللي بيكتبوا')
    if (hasBadWord(t, badWords)) return showToast('فيها كلمة ممنوعة 🚫')
    followsChat.current = true
    setHasNewRoomMessage(false)
    setActivityTab('chat')
    setDraft('')
    // 🛡 السيرفر هو اللي بيقرر (Kemet Guard): لو اترفضت، الكلام يرجع في الخانة والسبب يظهر
    lk.say(t.slice(0, 200)).catch((err) => {
      setDraft((d) => d || t)
      showToast(err?.response?.message || 'الرسالة ماتبعتتش، جرب تاني')
    })
  }

  if (v === null) return <main className="screen voice-screen"><p className="v-msg">الحفلة دي اتقفلت أو الغرفة مش موجودة 🌙</p><button type="button" className="v-btn-gold" style={{ margin: '0 auto' }} onClick={leave}>ارجع للغرف</button></main>
  if (!v || roomId !== id) return <main className="screen voice-screen" aria-busy="true"><p className="v-msg" role="status">جاري فتح الغرفة…</p><button type="button" className="v-btn-gold" style={{ margin: '0 auto' }} onClick={leave}>ارجع للغرف</button></main>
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
          <button type="button" className="v-ic" aria-label="رجوع" onClick={leave}>›</button>
          <div className="v-t"><b>{v?.owner ? '🎉' : '👑'} {v?.name || 'الملوك القدماء'}</b><small>{v?.owner ? `🎙 حفلة ${v.ownerName}` : '🎙 غرفة صوتية'}</small></div>
        </header>
        <form className="v-lockbox" onSubmit={(e) => { e.preventDefault(); if (pinIn.trim()) lk.unlock(pinIn.trim()) }}>
          <span className="v-lockic">🔒</span>
          <h2>الغرفة مقفولة برقم سري</h2>
          <p>اسأل صاحب الغرفة أو المشرف على الرقم</p>
          <input className="v-pin" type="tel" inputMode="numeric" autoComplete="off" maxLength={6} placeholder="• • • •" aria-label="الرقم السري"
            value={pinIn} onChange={(e) => setPinIn(pinDigits(e.target.value))} />
          {st.error && <p className="v-pinerr">{st.error}</p>}
          <button type="submit" className="v-btn-gold" disabled={pinIn.length < 4}>ادخل</button>
          <button type="button" className="v-pinback" onClick={leave}>رجوع للغرف</button>
        </form>
      </main>
    )
  }

  return (
    <main onClickCapture={!activityMuted && !roomMuted && !speedMode ? prepareRoomActivitySound : undefined}
      className={`screen voice-screen v-depth v-seats-${seatSize} ${neonPalace ? 'v-neon-palace' : ''} ${theme ? 'has-theme' : ''} v-seat-${v.look.seat || 'classic'}${speedMode ? ' v-seat-still' : ''}`} style={!theme && (v.look.room || v.bg) ? { backgroundImage: `linear-gradient(rgba(15, 11, 34, .35), rgba(15, 11, 34, .5)), url("${neonPalace ? NEON_PALACE_ART : v.look.room ? `${import.meta.env.BASE_URL}skins/${v.look.room}.webp` : v.bg}")`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}>
      {theme && <div className={`v-theme v-th-${theme}`} aria-hidden="true" />}
      <header className="v-top v-room-header" dir="rtl">
        <span className={`v-room-header-photo${ownerFrame ? " swan-vip-host" : ""}`} aria-hidden="true">
          {ownerFrame ? <>
            <Face uid={v.owner} name={v.ownerName} size={royalKit(ownerVip) ? 30 : 42} />
            <SwanFrame square level={ownerVip} photo={30 / 44} />
          </> : v.cover || v.bg ? <img src={v.cover || v.bg} alt="" /> : '👑'}
        </span>
        <div className="v-room-header-info">
          <b>{v.name || 'الملوك القدماء'}</b>
          <small>
            {v.locked && <span aria-label="الغرفة مقفولة">🔒</span>}
            {v.num ? <button type="button" className="v-room-id" dir="ltr" aria-label={`نسخ رقم الغرفة ${v.num}`} onClick={(e) => { e.stopPropagation(); try { navigator.clipboard?.writeText(String(v.num)); showToast('📋 اتنسخ رقم الغرفة') } catch { /* مش مهم */ } }}>ID {ar(v.num)}<i aria-hidden="true">⧉</i></button> : null}
            {st.status === 'reconnecting' && <span role="status">بيرجع يتصل…</span>}
          </small>
        </div>
        <div className="v-room-header-actions">
          {pfs && <button type="button" className={`v-ic-heart ${pfs.me ? 'on' : ''}`} aria-label={pfs.me ? 'الغي متابعة الحفلة' : 'تابع الحفلة'} onClick={togglePartyFollow}>{pfs.me ? '❤️' : '🤍'}</button>}
          <button type="button" className="v-support-trigger" aria-label="ترتيب الداعمين"
            aria-haspopup="dialog" aria-expanded={sheet?.kind === 'support'} onClick={() => { royalAudio.start(); setSheet({ kind: 'support' }) }}>
            <span aria-hidden="true">🏆</span>
          </button>
          <button type="button" aria-label={`الموجودين: ${ar(roomPeople.length)}`} onClick={() => setSheet({ kind: 'people' })}>{ar(roomPeople.length)}</button>
          <button type="button" className="v-ic-min" aria-label="صغّر الغرفة وكمّل استماع" onClick={() => navigate('/rooms')}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 5 8.5 15.5M8 8.5v7.5h7.5" /><path d="M4 20h7" opacity=".55" /></svg>
          </button>
          <button type="button" aria-label="غادر الغرفة" onClick={leave}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v9m5.5-6a8 8 0 1 1-11 0" /></svg>
          </button>
        </div>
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
      {!pk.cur && <PkResult pk={pk.last} onRematch={royal && pk.last && ((pk.last.teamA || []).length ? pkCfg.teamsOn : pkCfg.roomOn) ? () => {
        const L = pk.last, n = (L.teamA || []).length
        const body = n ? { action: 'teams', size: [1, 4, 6, 9].includes(n) ? n : 1, mins: L.mins } : { action: 'start', a: L.a, b: L.b, mins: L.mins }
        pkAct(id, body).then(() => showToast('🔁 الجولة التانية بدأت!')).catch((er) => showToast(er?.response?.message || 'حصلت مشكلة'))
      } : undefined} />}
      {!play && <LuckHappyStrip compact onClick={() => setSheet({ kind: 'games' })} />}


      {st.status === 'nortc' && (
        IOS_OTHER
          ? <div className="v-error v-error-col"><span>📵 المتصفح ده مش بيشغّل الصوت على الآيفون — افتح الغرفة في Safari وهتشتغل على طول</span><div className="v-error-act"><a className="v-btn-gold" href={safariHref()}>🧭 افتح في Safari</a><button type="button" className="v-btn-line" onClick={() => setMicFix('nortc')}>طريقة تانية</button></div></div>
          : <div className="v-error"><span>📵 متصفحك قافل الصوت، فمش هتقدر تتكلم ولا تسمع من هنا</span><button type="button" className="v-btn-gold" onClick={() => setMicFix('nortc')}>اعرف الحل</button></div>
      )}
      {st.status === 'error' && (
        <div className="v-error"><span>{st.error}</span><button type="button" className="v-btn-gold" onClick={lk.reconnect}>جرب تاني</button></div>
      )}
      {(!roomMuted && ((st.status === 'on' && !st.canPlay) || (music.blocked && music.now?.playing && !music.muted))) && (
        <button type="button" className="v-unlock" onClick={() => { lk.startAudio(); if (music.now?.playing && !music.muted) music.unlock() }}>فعّل صوت الغرفة</button>
      )}
      {(micFix === 'tap' || (st.micDenied && !micFix)) && !iMuted && st.canPublish && mySeat && !st.mic && <button type="button" className="v-unlock v-micgo" onClick={micRetry}>🎙 دوس هنا علشان تفتح المايك وتتكلم</button>}

      {incomingCoupleInvite && (
        <div className="v-couple-invite" role="status">
          <span>💞 شريكك بيدعوك تطلع على المايك</span>
          <button type="button" className="v-btn-gold" disabled={coupleBusy || !freeRingSeats.length} onClick={() => { if (neonPalace && !roomMuted) playThemeSound(1, { inRoom: true }); acceptCoupleInvite() }}>{freeRingSeats.length ? 'اقبل' : 'الكراسي مشغولة'}</button>
          <button type="button" className="v-btn-line" onClick={lk.dismissCoupleInvite}>رفض</button>
        </div>
      )}
      {/* الكراسي صفوف: فوق مجلس العرش (للمشرفين)، وتحته كراسي الأعضاء */}
      {v?.owner ? (
        /* 🎉 الحفلة: كراسي صفوف أفقية (من غير مجلس العرش)، وعددها من ٥ لـ ٢٠ */
        <div className="v-rows">
          <div className="v-grid" dir="rtl">
            {ring.map((s, i) => (
              <div key={i} className="v-pos">
                <Seat emptyVip={emptyVip} look={v.look.seat} index={i} reduceMotion={speedMode} seatNumber={i + 1} host={!!s && s.uid === v.owner} coupleMark={seatCoupleMark(s, 'ring', i)} s={s} mod={s && isRoomMod(s.uid)} team={s && pk.cur?.status === 'live' && (pk.cur.teamA || []).length ? pkSideOf(pk.cur, s.uid) : ''} mark={s && pkMark(pk.last, s.uid)} hits={s && lk.hits[s.uid]} emo={s && emoOf(s.uid)} wave={s && itemOn(perksAll, s.uid, 'wave')} side="ring" got={!gravity && s && wish.w?.received?.[s.uid]} locked={v.seats.locked.includes(i)} speaking={s && speaking(s.uid)} muted={s && v.muted[s.uid]} love={s && loveOf(s.uid)} onTap={() => tapSeat('ring', i)} />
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
                <Seat emptyVip={emptyVip} coupleMark={seatCoupleMark(center[i], 'center', i)} key={i} s={center[i]} mark={center[i] && pkMark(pk.last, center[i].uid)} hits={center[i] && lk.hits[center[i].uid]} emo={center[i] && emoOf(center[i].uid)} wave={center[i] && itemOn(perksAll, center[i].uid, 'wave')} side="center" big={i === 0} speaking={center[i] && speaking(center[i].uid)}
                  got={!gravity && center[i] && wish.w?.received?.[center[i].uid]} muted={center[i] && v?.muted?.[center[i].uid]} love={center[i] && loveOf(center[i].uid)} onTap={() => v && tapSeat('center', i)} />
              ))}
            </div>
          </div>
          {ring.map((s, i) => (
            <div key={i} className="v-pos" style={RING_POS[i]}>
              <Seat emptyVip={emptyVip} look={v.look.seat} index={i} reduceMotion={speedMode} coupleMark={seatCoupleMark(s, 'ring', i)} s={s} mod={s && isRoomMod(s.uid)} team={s && pk.cur?.status === 'live' && (pk.cur.teamA || []).length ? pkSideOf(pk.cur, s.uid) : ''} mark={s && pkMark(pk.last, s.uid)} hits={s && lk.hits[s.uid]} emo={s && emoOf(s.uid)} wave={s && itemOn(perksAll, s.uid, 'wave')} side="ring" got={!gravity && s && wish.w?.received?.[s.uid]} locked={v.seats.locked.includes(i)} speaking={s && speaking(s.uid)} muted={s && v.muted[s.uid]} love={s && loveOf(s.uid)} onTap={() => tapSeat('ring', i)} />
            </div>
          ))}
        </div>
      )}

      {royal && requests.length > 0 && (
        <button type="button" className="v-reqs" onClick={() => setSheet({ kind: 'reqs' })}>✋ طلبات الكراسي ({ar(requests.length)})</button>
      )}

      <RoomSongBar audio={lk.roomAudio} me={me} onOpen={() => setSheet({ kind: 'audio' })} />

      <VoiceActivityTabs selected={activityTab} onSelect={setActivityTab} muted={activityMuted} onToggleSound={toggleActivitySound}
        open={chatOpen} onToggle={toggleChat} fresh={!chatOpen && !!messages.length && messages[messages.length - 1].id !== chatSeen.current} />

      {arrivalWelcome && <div className="v-pinned v-arrival-welcome" role="status">
        <span aria-hidden="true">👋</span><span>{ar(arrivalWelcome)}</span>
      </div>}
      {v?.chatLock && <div className="v-locked-chat">🔒 الشات مقفول — المشرفين بس اللي بيكتبوا</div>}
      <div className="v-chat v-room-chat" ref={chatRef} onScroll={trackChatScroll} hidden={!chatOpen || activityTab !== 'chat'} {...swipeTabs(activityTab, setActivityTab)}>
        {chatLines.map((line) => {
          if (line.mora) return play ? null : <MoraChatCard key={line.id} room={id} challenge={line.mora} count={line.count} me={me}
            canAccept={connectedToRoom && !myBan} onChange={refreshMoras} showToast={showToast} />
          const vip = vipLevelOf(vipRanks, line.uid)
          const royal = !line.sys && !!royalKit(vip)
          const redDragon = !line.sys && vip === 6 && !royal
          const swan = !line.sys && hasVipKit(vip) && vipPieceOn(vipRanks, line.uid, 'message')
          const animated = !speedMode && animatedMessage === line.id
          const message = line.s ? <Sticker i={line.s} size={56} auto={roomEmoSound && line.at > Date.now() - 5000} /> : playSafe(line.text)
          return <div key={line.id} className={`v-cm${line.sys ? ' v-sys' : ''}${swan ? ' swan-vip-message' : ''}${swan && royal ? ' royal-vip-message' : ''}${redDragon ? ' vip6-chat-message' : ''}${animated ? ' v-activity-animated' : ''}`}>
            {line.sys ? <>
              {ar(line.text ?? '')}
              {line.join && line.uid && <NewbieTag uid={line.uid} />}
              {line.join && line.uid !== me && <button type="button" className="v-welcome" onClick={() => { mention(line.join); setDraft((text) => text.includes('نورت') ? text : text + 'نورت 🌹') }}>👋 رحّب بيه</button>}
            </> : <>
              <span className="room-chat-sender">
                {redDragon && <span className="vip6-chat-face"><Face uid={line.uid} name={line.name} size={20} /></span>}
                {line.mine ? <b>{line.name}</b> : <button type="button" className="v-cm-name" onClick={() => mention(line.name)} aria-label={`منشن ${line.name}`}>{line.name}</button>}
                <RoomChatRanks points={chatRanks[line.uid]} vip={vipPieceOn(vipRanks, line.uid, 'badge') ? vip : 0} />
                {royal && <VipDecor level={vip} uid={line.uid} place="chat" />}
              </span>
              {swan && royal ? <RoyalBubble level={vip} uid={line.uid}>{message}</RoyalBubble> : <span className={swan ? 'swan-vip-message-text' : 'room-chat-message-text'}
                style={swan ? { borderImageSource: `url(${vipKitArt('message', vip)})` } : undefined}>
                <span dir="auto">{message}</span>
              </span>}
            </>}
          </div>
        })}
      </div>

      {!chatOpen && <div className="v-chat-spacer" aria-hidden="true" />}
      {chatOpen && activityTab !== 'chat' && <VoiceActivityFeed key={activityTab} activity={activity} selected={activityTab} room={id} roomName={v.name} speedMode={speedMode} swipe={swipeTabs(activityTab, setActivityTab)} />}

      <footer className="v-bar v-room-toolbar" dir="rtl">
        {activityTab === 'chat' && hasNewRoomMessage && <button className="v-new-room-message" type="button" onClick={jumpToLatestMessage}>
          <span aria-hidden="true">↓</span> رسالة جديدة
        </button>}
        {mySeat && (
          <button type="button" className={`v-btn ${st.mic && !iMuted ? 'v-mic-on' : 'v-mic-off'}${musicMode ? ' v-mic-music' : ''}`}
            aria-label={st.mic && !iMuted ? 'اقفل المايك' : 'افتح المايك'} onClick={toggleMic}>
            <MicIcon off={!st.mic || iMuted} />
          </button>
        )}
        <button type="button" className={`v-btn v-bar-headphones${roomMuted ? ' is-muted' : ''}`} aria-pressed={!roomMuted}
          aria-label={roomMuted ? 'شغّل صوت الغرفة' : 'اكتم صوت الغرفة عندك'} onClick={toggleRoomSound}>
          <RoomHeadphones muted={roomMuted} />
        </button>
        <form className={`v-inp${swanComposer ? " swan-vip-composer" : ""}${swanComposer && composerVip === 6 ? " vip6-chat-composer" : ""}${draft.trim() ? ' v-inp-has-draft' : ''}`} onSubmit={(e) => { e.preventDefault(); sendText() }}>
          {swanComposer && <SwanArt level={composerVip} name="emblem" className="swan-vip-composer-mark" />}
          <input ref={inpRef} value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={200} aria-label="رسالة للغرفة"
            disabled={!canTalk(me)} placeholder={canTalk(me) ? 'قول مرحبًا…' : 'الشات مقفول'} />
          <button type="button" className="v-compose-emoji" aria-label="تفاعل" onClick={() => setSheet({ kind: 'react' })}>😀</button>
          {draft.trim() && <button type="submit" className="v-send on" aria-label="ابعت" disabled={!canTalk(me)} onMouseDown={(e) => e.preventDefault()}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M20 12H5m0 0 6-6m-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>}
        </form>
        <button type="button" className="v-btn" aria-label="الرسائل الخاصة" onClick={() => navigate('/messages')}>
          <GoldIcon name="nav-messages" size={26} />
        </button>
        <button type="button" className="v-btn v-room-settings-trigger" aria-label="إعدادات الغرفة" aria-haspopup="dialog"
          aria-expanded={sheet?.kind === 'topic'} onClick={() => { if (neonPalace && !roomMuted) playThemeSound(4, { inRoom: true }); setSheet({ kind: 'topic' }) }}>
          <span className="v-settings-petals" aria-hidden="true"><i /><i /><i /><i /></span>
        </button>
        <button type="button" className="v-btn v-toolbar-gift" aria-label="هدية" onClick={() => openGift()}><GoldIcon name="gift" size={28} /></button>
        {/* اختصارات الغرفة في العمود فوق المايك */}
        <div className={`v-side${sideOpen ? '' : ' v-side-closed'}`}>
          <div className="v-side-items" id="v-side-items" aria-hidden={!sideOpen} inert={sideOpen ? undefined : ''}>
          <button type="button" className="v-btn v-btn-games" aria-label="الألعاب" onClick={() => setSheet({ kind: 'games' })}><GoldIcon name="games" size={30} /></button>
          {!play && <button type="button" className="v-btn v-btn-env" aria-label="عيدية" onClick={() => setEnvSheet(true)}><EnvIcon size={24} /></button>}
          <button type="button" className={`v-btn v-btn-music${music.now?.playing || lk.roomAudio.sharing || lk.roomAudio.remoteSharing ? ' v-btn-music-on' : ''}`}
            aria-label="موسيقى الغرفة" aria-haspopup="dialog" aria-expanded={sheet?.kind === 'topic' && sheet.section === 'موسيقى الغرفة'}
            onClick={() => setSheet({ kind: 'topic', section: 'موسيقى الغرفة' })}>
            <RoomMusicIcon />
          </button>
          {royal && !pk.cur && pkCfg.teamsOn && <button type="button" className="v-btn v-btn-pk" aria-label="PK" onClick={() => setSheet({ kind: 'teams' })}>
            <b className="v-side-pk" dir="ltr" aria-hidden="true"><i>P</i><i>K</i></b>
          </button>}
          </div>
          <button type="button" className={`v-side-toggle${!sideOpen && (music.now?.playing || lk.roomAudio.sharing || lk.roomAudio.remoteSharing) ? ' has-dot' : ''}`}
            aria-label={sideOpen ? 'اقفل الاختصارات' : 'افتح الاختصارات'} aria-expanded={sideOpen} aria-controls="v-side-items" onClick={toggleSide}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9.5 6 6 6-6" /></svg>
          </button>
        </div>
      </footer>

      {/* 🔔 رسايل الخاص وانت في الغرفة: إشعار + رد سريع (ليك انت بس) */}
      <RoomDMNotice showToast={showToast} />

      {!play && <EnvelopeLayer room={id} me={me} sheetOpen={envSheet} onSheet={setEnvSheet} showToast={showToast} />}

      {sheet?.kind === 'exit' && (
        <Sheet className="v-set v-settings v-room-exit" onClose={() => setSheet(null)}>
          <div role="dialog" aria-labelledby="v-room-exit-title">
            <h2 className="sheet-title" id="v-room-exit-title">خيارات الخروج</h2>
            <button type="button" className="pill-btn pill-gold" onClick={() => navigate('/rooms')}>صغّر الغرفة وكمّل استماع</button>
            <button type="button" className="pill-btn" onClick={leave}>غادر الغرفة</button>
            <button type="button" className="pill-btn v-exit-cancel" onClick={() => setSheet(null)}>إلغاء</button>
          </div>
        </Sheet>
      )}
      {sheet?.kind === 'invite' && <RoomInvite id={id} name={v.name} locked={v.locked} showToast={showToast} onClose={() => setSheet(null)} />}
      {sheet?.kind === 'gift-preferences' && (
        <Sheet className="v-set v-settings" onClose={() => setSheet(null)}>
          <h2 className="sheet-title">إعدادات الهدايا</h2>
          <div className="v-settings-grid v-gift-preferences">
            <RoomSettingsTile label="اهتزاز الهدية" icon="▣" pressed={giftVibration} onClick={() => {
              if (!navigator.vibrate) return showToast('الاهتزاز مش متاح على الجهاز ده')
              setGiftVibration(!giftVibration)
            }} />
          </div>
        </Sheet>
      )}
      {sheet?.kind === 'mic-test' && <RoomMicTest onClose={() => setSheet({ kind: 'audio' })} />}
      {sheet?.kind === 'timed-mute' && (
        <Sheet className="v-set v-settings" onClose={() => setSheet(sheet.back || null)}>
          <h2 className="sheet-title">كتم مؤقت</h2>
          <p className="sheet-sub">كتم مايك {sheet.name}. السماح بالمايك بيرجع تلقائيًا بعد انتهاء المدة.</p>
          <div className="v-throws">{[5, 15].map((minutes) => (
            <button key={minutes} type="button" className={`pill-btn ${(sheet.minutes || 5) === minutes ? 'pill-gold' : ''}`} aria-pressed={(sheet.minutes || 5) === minutes} onClick={() => setSheet({ ...sheet, minutes })}>{ar(minutes)} دقايق</button>
          ))}</div>
          <button type="button" className="pill-btn pill-gold" onClick={() => {
            act('mute', { uid: sheet.uid, on: true, minutes: sheet.minutes || 5 }, 'الكتم المؤقت اتفعّل')
            setSheet(null)
          }}>تأكيد الكتم</button>
          <button type="button" className="pill-btn" onClick={() => setSheet(null)}>إلغاء</button>
        </Sheet>
      )}
      {sheet?.kind === 'audio' && (
        <Sheet onClose={() => setSheet(null)}>
          <span className="grabber" aria-hidden="true" />
          <h2 className="sheet-title">الصوت</h2>
          <div className="v-sound-panel" role="dialog" aria-label="إعدادات الصوت">
            {mySeat && <button type="button" className="menu-item" onClick={toggleMic}>{st.mic ? 'اكتم المايك' : 'افتح المايك'}</button>}
            {mySeat && <button type="button" className="menu-item" disabled={listenBusy} onClick={enterListeningMode}>انزل من المقعد وخليك بتسمع</button>}
            <section className="v-connection-state">
              <b role="status" className={st.status === 'on' ? 'v-connection-on' : undefined}>● {VOICE_CONNECTION_LABELS[st.status] || 'الصوت غير متصل'}</b>
              {st.status === 'on' && !st.canPlay && <button type="button" className="pill-btn" onClick={lk.startAudio}>شغّل السماع</button>}
              {!['locked', 'banned', 'nortc'].includes(st.status) && (
                <button type="button" className="pill-btn pill-gold" disabled={st.status === 'connecting'} onClick={lk.reconnect}>إعادة اتصال الصوت</button>
              )}
            </section>
            <button type="button" className="menu-item" onClick={() => {
              if (st.mic) return showToast('اقفل المايك في الغرفة الأول، وبعدها افتح الاختبار')
              setSheet({ kind: 'mic-test' })
            }}>اختبار المايك</button>
            {!v.locked && <button type="button" className="menu-item" onClick={() => setSheet({ kind: 'sound-effects' })}>المؤثرات الصوتية</button>}
            <label className="v-sound-level"><span>صوت المايكات عندك</span><input type="range" min="0" max="1" step="0.05" value={lk.roomAudio.voiceVolume} onChange={(e) => lk.roomAudio.setVolume('voice', Number(e.target.value))} /></label>
            <label className="v-sound-level"><span>صوت الموسيقى عندك</span><input type="range" min="0" max="1" step="0.05" value={music.muted ? 0 : music.vol} onChange={(e) => { music.setVol(Number(e.target.value)); if (music.muted) music.setMuted(false) }} /></label>
            {music.now && (
        <div className={`v-music ${music.now.playing ? 'on' : ''}`}>
          <span className="v-music-ic">{music.now.playing ? <span className="v-eq"><i /><i /><i /><i /></span> : '⏸'}</span>
          <span className="v-music-t"><small>🎵 {music.now.playing ? 'شغّالة دلوقتي' : 'واقفة'}</small><b>{music.now.title}</b></span>
          {music.blocked && music.now.playing && !music.muted ? <button type="button" className="v-btn-gold v-music-go" onClick={music.unlock}>🎧 اسمع</button> : (
            <button type="button" className="v-sbtn" aria-label={music.muted ? 'شغّل الصوت عندي' : 'اكتم الأغاني عندي'} onClick={() => music.setMuted(!music.muted)}>{music.muted ? '🔇' : '🔊'}</button>
          )}
          {canAppoint && (music.now.playing
            ? <button type="button" className="v-sbtn" aria-label="وقّف مؤقتًا" onClick={() => musicAct(id, 'pause').catch(() => {})}>⏸</button>
            : <button type="button" className="v-sbtn" aria-label="كمّل" onClick={() => musicAct(id, 'resume').catch(() => {})}>▶️</button>)}
          {canAppoint && <button type="button" className="v-sbtn" aria-label="اللي بعدها" onClick={() => musicAct(id, 'next', {}).catch(() => {})}>⏭</button>}
        </div>
      )}
            {/* 🎵 أغنية من الموبايل: بتتبث لوحدها (مش من المايك) فمفيش صدى، وبتوطى لما حد يتكلم */}
            <PhonePlayerPanel audio={lk.roomAudio} canManage={canAppoint || !!mySeat} allowShare={supportsRoomAudioShare()} mm={mySeat ? { on: musicMode, set: lk.setMusicMode, level: lk.musicLevel, setLevel: lk.setMusicLevel } : null}
              ready={!!mySeat && st.canPublish && st.status === 'on'} showToast={showToast} openLibrary={(add) => setSheet({ kind: 'phone-lib', add, back: 'audio' })} />
            <button type="button" className="pill-btn" onClick={() => setSheet({ kind: 'topic', section: 'موسيقى الغرفة' })}>مشغّل موسيقى الغرفة</button>
          </div>
        </Sheet>
      )}

      {sheet?.kind === 'sound-effects' && (
        <Sheet className="v-set v-settings" onClose={() => setSheet({ kind: 'audio' })}>
          <h2 className="sheet-title">المؤثرات الصوتية</h2>
          <div className="v-room-effect-grid">
            {ROOM_SOUND_EFFECTS.map(({ id: effect, label, icon }) => (
              <button key={effect} type="button" className="menu-item"
                disabled={!mySeat || !st.canPublish || st.status !== 'on'}
                onClick={() => lk.playEffect(effect).then((sent) => {
                  if (!sent) showToast('استنى لحظة قبل ما تشغّل مؤثر تاني')
                }).catch(() => showToast('مقدرناش نشغّل المؤثر في الغرفة'))}>
                <span aria-hidden="true">{icon}</span>{label}
              </button>
            ))}
          </div>
          {(!mySeat || !st.canPublish || st.status !== 'on') && <p className="sheet-sub">اقعد على مايك عشان تشغّل مؤثر للغرفة.</p>}
          <a className="sheet-sub" href={`${import.meta.env.BASE_URL}credits/room-sounds.txt`} target="_blank" rel="noreferrer">مصادر المؤثرات</a>
          <button type="button" className="pill-btn" onClick={() => setSheet({ kind: 'audio' })}>رجوع للصوت</button>
        </Sheet>
      )}

      {sheet?.kind === 'teams' && (
        <Sheet onClose={() => setSheet(null)}>
          <span className="grabber" aria-hidden="true" />
          <h2 className="sheet-title">PK · تحدي الفرق</h2>
          <p className="sheet-sub">الفريقين من نصّين الكراسي. أول لاعبين قاعدين في كل ناحية حسب العدد المختار بيدخلوا، والهدايا والورد بيتحسبوا للفريق.</p>
          <p className="rename-lbl">عدد اللاعبين في كل فريق</p>
          <div className="v-throws">
            {[1, 4, 6, 9].map((size) => (
              <button key={size} type="button" dir="ltr" aria-pressed={(sheet.size ?? 1) === size} className={`pill-btn ${(sheet.size ?? 1) === size ? 'pill-gold' : ''}`} onClick={() => setSheet({ ...sheet, size })}>{size}v{size}</button>
            ))}
          </div>
          <p className="rename-lbl">مدة التحدي</p>
          <div className="v-throws">
            {pkCfg.teamMins.map((m) => (
              <button key={m} type="button" aria-pressed={teamMins === m} className={`pill-btn ${teamMins === m ? 'pill-gold' : ''}`} onClick={() => setSheet({ ...sheet, mins: m })}>{ar(m)} دقايق</button>
            ))}
          </div>
          <button type="button" className="pill-btn pill-gold" onClick={() => {
            pkAct(id, { action: 'teams', size: sheet.size ?? 1, mins: teamMins }).then(() => showToast('⚔️ تحدي الفرق بدأ!')).catch((er) => showToast(er?.response?.message || 'حصلت مشكلة'))
            setSheet(null)
          }}>ابدأ التحدي</button>
        </Sheet>
      )}
      {sheet?.kind === 'support' && (
        <Sheet className="v-support-sheet" onClose={() => setSheet(null)}>
          <span className="grabber" aria-hidden="true" />
          {/* ⏳ الجاكبوت بقى هنا جوه الكاس بدل ما يبقى شريط في نص الغرفة */}
          {!play && <div className="v-support-jp"><JackpotPill /></div>}
          <SupportBoard key={id} room={id} roomName={v.name} sound={royalAudio} onClose={() => setSheet(null)} />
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
        <Sheet className={`v-set v-settings${sheet.section ? '' : ` v-settings-overview${neonPalace ? ' v-neon-palace-settings' : ''}`}`} onClose={() => setSheet(null)}>
          <svg className="v-settings-icon-defs" aria-hidden="true" width="0" height="0">
            <defs>
              <linearGradient id="v-settings-crystal" x2="30%" y2="100%">
                <stop stopColor="#fffaf0" />
                <stop offset=".32" stopColor="#f8e9c9" />
                <stop offset=".5" stopColor="#caa675" />
                <stop offset=".68" stopColor="#e5cca3" />
                <stop offset="1" stopColor="#9d744e" />
              </linearGradient>
            </defs>
          </svg>
          <header className="v-settings-head">
            {sheet.section && <button type="button" className="v-settings-close" aria-label="رجوع للإعدادات" onClick={() => setSheet({ kind: 'topic', section: sheet.back })}><Back /></button>}
            <h2 className="sheet-title">{sheet.section || 'إعدادات الغرفة'}</h2>
            <button type="button" className="v-settings-close" aria-label="إغلاق إعدادات الغرفة" onClick={() => setSheet(null)}><Close /></button>
          </header>
          {!sheet.section && <>
            <div className="v-settings-grid">
              {royal && <RoomSettingsTile label="الدردشة" icon={<RoomChat />} onClick={() => setSheet({ kind: 'topic', section: 'الدردشة' })} />}
              {royal && <RoomSettingsTile label="إدارة الغرفة" icon={<Gear />} onClick={() => setSheet({ kind: 'topic', section: 'إدارة الغرفة' })} />}
              {royal && <RoomSettingsTile label="السمة" icon={<RoomTheme />} onClick={() => setSheet({ kind: 'topic', section: 'السمة' })} />}
              {royal && v.owner && <RoomSettingsTile label="وضع المايك" icon={<RoomSeat />} onClick={() => setSheet({ kind: 'topic', section: 'الكراسي' })} />}
              <RoomSettingsTile label="موسيقى الغرفة" icon={<RoomMusicIcon />} onClick={() => setSheet({ kind: 'topic', section: 'موسيقى الغرفة' })} />
              {royal && <RoomSettingsTile label="قفل الغرفة" icon={<Lock />} onClick={() => setSheet({ kind: 'topic', section: 'قفل الغرفة' })} />}
              {royal && <RoomSettingsTile label="مظهر المايك" icon={<Mic />} onClick={() => setSheet({ kind: 'topic', section: 'مظهر المايك' })} />}
              {royal && <RoomSettingsTile label={`قائمة الانتظار (${ar(requests.length)})`} icon={<Members />} onClick={() => setSheet({ kind: 'reqs' })} />}
              {royal && !pk.cur && pkCfg.teamsOn && <RoomSettingsTile label="PK" icon={<b className="v-settings-pk" dir="ltr"><i>P</i><i>K</i></b>} onClick={() => setSheet({ kind: 'teams' })} />}
              <RoomSettingsTile label="دعوة للغرفة" icon="↗" onClick={() => setSheet({ kind: 'invite' })} />
              <RoomSettingsTile label="إعدادات الصوت" icon={<RoomVolume />} onClick={() => setSheet({ kind: 'audio' })} />
              <RoomSettingsTile label="الهدايا" icon={<GoldIcon name="gift" size={24} />} onClick={() => setSheet({ kind: 'gift-preferences' })} />
            </div>
            <div className="v-settings-quick">
              <h3>تحكم سريع</h3>
              <div className="v-settings-grid">
                <RoomSettingsTile label="وضع السرعة" description="تخفيف المؤثرات" icon="ϟ" pressed={speedMode} onClick={() => {
                  if (speedMode) setRoomSpeedMode(me, false)
                  else setConfirmSpeedMode(true)
                }} />
                <RoomSettingsTile label="الجاذبية" description="إخفاء أرقام الدعم" icon="♥" pressed={gravity} onClick={() => setRoomGravity(me, !gravity)} />
                <RoomSettingsTile label="الشاشة العائمة" description="شرائط الإعلانات" icon={<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3" /><rect x="12" y="11" width="6" height="5" rx="1" fill="currentColor" stroke="none" /></svg>} pressed={announcements} onClick={() => {
                  if (announcements) setGameAnnouncement(null)
                  setRoomAnnouncements(me, !announcements)
                }} />
                {royal && <RoomSettingsTile label="تأثير الهدية" description="المؤثرات في الغرفة" icon={<GoldIcon name="gift" size={24} />} pressed={roomGiftEffects} onClick={() => act('look', { key: 'effects', value: roomGiftEffects ? 'off' : 'on' })} />}
                {royal && <RoomSettingsTile label="الإيموشنات الصوتية" description={roomEmoSound ? 'شغّالة' : 'مقفولة'} icon={roomEmoSound ? '🔊' : '🔇'} pressed={roomEmoSound} onClick={() => act('look', { key: 'esnd', value: roomEmoSound ? 'off' : 'on' }, roomEmoSound ? '🔇 الإيموشنات الصوتية اتقفلت في الغرفة' : '🔊 الإيموشنات الصوتية اتفتحت')} />}
                <RoomSettingsTile label="كتم الأصوات" description="الإيموشنات والهدايا عندك" icon={soundsMuted ? '🔇' : '🔊'} pressed={soundsMuted} onClick={() => setSoundMuted(!soundsMuted)} />
                <RoomSettingsTile label="أغنية من موبايلك" description={lk.roomAudio.fileShare ? 'شغّالة في الغرفة' : 'شغّلها للغرفة كلها'}
                  icon={<PhoneMusicIcon />} pressed={!!lk.roomAudio.fileShare} onClick={() => setSheet({ kind: 'audio' })} />

              </div>
            </div>
          </>}
          {sheet.section === 'موسيقى الغرفة' && <div className="v-settings-content">
            <PhonePlayerPanel audio={lk.roomAudio} canManage={canAppoint || !!mySeat} allowShare={supportsRoomAudioShare()} mm={mySeat ? { on: musicMode, set: lk.setMusicMode, level: lk.musicLevel, setLevel: lk.setMusicLevel } : null}
              ready={!!mySeat && st.canPublish && st.status === 'on'} showToast={showToast} openLibrary={(add) => setSheet({ kind: 'phone-lib', add, back: 'music' })} />
            <SongsBox room={id} showToast={showToast} music={music} canManage={canAppoint} />
          </div>}
          {royal && <>
            {sheet.section === 'إدارة الغرفة' && <div className="v-settings-content">
              {['شكل الغرفة', 'الدردشة', 'الإشراف والخصوصية', 'القائمة السوداء', 'سجل عمليات الغرفة', 'قفل الغرفة'].map((section) => (
                <button key={section} type="button" className="menu-item" onClick={() => setSheet({ kind: 'topic', section, back: 'إدارة الغرفة' })}>{section}</button>
              ))}
              <RoomText key={v.topic} label="موضوع الغرفة" hint="بيظهر مع بيانات الغرفة" value={v.topic} onSave={(text) => act('topic', { text }, 'موضوع الغرفة اتحفظ')} />
              <RoomSettingsTile label="تأثير هدية الغرفة" icon={<GoldIcon name="gift" size={24} />} pressed={roomGiftEffects} onClick={() => act('look', { key: 'effects', value: roomGiftEffects ? 'off' : 'on' })} />
              <RoomSettingsTile label="الإيموشنات الصوتية" description={roomEmoSound ? 'شغّالة' : 'مقفولة'} icon={roomEmoSound ? '🔊' : '🔇'} pressed={roomEmoSound} onClick={() => act('look', { key: 'esnd', value: roomEmoSound ? 'off' : 'on' }, roomEmoSound ? '🔇 الإيموشنات الصوتية اتقفلت في الغرفة' : '🔊 الإيموشنات الصوتية اتفتحت')} />
            </div>}
            {sheet.section === 'سجل عمليات الغرفة' && <RoomOperations room={id} />}
            {sheet.section === 'مظهر المايك' && <div className="v-settings-grid">
              {Object.entries(SEAT_LOOK_NAMES).map(([value, label]) => (
                <RoomSettingsTile key={value} label={value === 'classic' && ownerVipSeat ? 'كرسي VIP' : label} icon={value === 'classic' && ownerVipSeat ? <SwanArt level={ownerVipSeat} name="seat" className="v-illustrated-seat-art v-vip-seat-art" /> : value === 'classic' ? <RoomSeat /> : value === 'mic' ? <Mic /> : value === 'celebrate' ? '✦' : <IllustratedSeatArt look={value} />} pressed={(v.look.seat || 'classic') === value} onClick={() => act('look', { key: 'seat', value })} />
              ))}
            </div>}
            {sheet.section === 'أشكال الغرفة المحفوظة' && v.owner && canAppoint && <RoomPresets v={v} onAction={act} />}
            {sheet.section === 'السمة' && <div className="v-settings-content">
              {v.owner && canAppoint && <button type="button" className="menu-item" onClick={() => setSheet({ kind: 'topic', section: 'أشكال الغرفة المحفوظة', back: 'السمة' })}>أشكال الغرفة المحفوظة</button>}
              <div className="v-throws">
                {[['room', 'خلفية الغرفة'], ['gift', 'خلفية الهدايا']].map(([tab, label]) => (
                  <button type="button" key={tab} className={`pill-btn ${(sheet.tab || 'room') === tab ? 'pill-gold' : ''}`} aria-pressed={(sheet.tab || 'room') === tab} onClick={() => setSheet({ ...sheet, tab })}>{label}</button>
                ))}
              </div>
              <div className="v-settings-grid">
                {Object.entries(ROOM_THEMES).map(([value, label]) => <button key={value} type="button" className="v-settings-tile v-theme-swatch" aria-pressed={v.look[sheet.tab || 'room'] === value} onClick={() => act('look', { key: sheet.tab || 'room', value })}>
                  <img src={`${import.meta.env.BASE_URL}skins/${value}.webp`} alt="" loading="lazy" />{label}
                </button>)}
              </div>
              {(!sheet.tab || sheet.tab === 'room') && (
                <button type="button" className="v-settings-tile v-theme-swatch v-neon-palace-swatch"
                  aria-pressed={neonPalace} onClick={() => act('look', { key: 'room', value: NEON_PALACE })}>
                  <img src={NEON_PALACE_ART} alt="" loading="lazy" />
                  <span>قصر النيون</span>
                </button>
              )}
              <button type="button" className="pill-btn" onClick={() => act('look', { key: sheet.tab || 'room', value: '' })}>رجّع الخلفية الأصلية</button>
            </div>}
            {sheet.section === 'الدردشة' && <div className="v-settings-content">
              <button type="button" className={`v-chatlock ${v?.chatLock ? 'on' : ''}`} onClick={() => act('chatlock', { on: !v?.chatLock }, v?.chatLock ? '🔓 الشات اتفتح للكل' : '🔒 الشات اتقفل — المشرفين بس')}>
                {v?.chatLock ? '🔓 افتح الشات للكل' : '🔒 اقفل الشات (المشرفين بس يكتبوا)'}
              </button>
              <RoomText key={`w${v?.welcome}`} label="📣 رسالة الترحيب" hint="بتظهر لكل حد بيدخل الروم" value={v?.welcome || ''} onSave={(t) => act('welcome', { text: t }, t ? '📣 رسالة الترحيب اتحفظت' : 'رسالة الترحيب اتشالت')} />
              <RoomText key={`p${v?.pinned}`} label="👋 ترحيب إضافي عند الدخول" hint="بيظهر خمس ثواني للعضو اللي دخل" value={v?.pinned || ''} onSave={(t) => act('pin', { text: t }, t ? 'رسالة الترحيب الإضافية اتحفظت' : 'رسالة الترحيب الإضافية اتشالت')} />
            </div>}
            {sheet.section === 'الإشراف والخصوصية' && <div className="v-settings-content">
              {canAppoint && (
                <>
                  <p className="rename-lbl">🛡 مشرفين الغرفة <small>({ar(v?.mods?.length || 0)} من 10)</small></p>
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
            </div>}
            {sheet.section === 'القائمة السوداء' && <div className="v-settings-content">
              {(!v.banned.length || !canAppoint) && <p>{canAppoint ? 'القائمة السوداء فاضية' : 'صاحب الغرفة أو الأدمن يقدر يدير القائمة السوداء'}</p>}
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
            </div>}
            {sheet.section === 'قفل الغرفة' && <div className="v-settings-content">
              <p className="rename-lbl">قفل الغرفة برقم سري</p>
              {v?.locked ? (
                <div className="v-lockrow">
                  <span className="v-lockon">🔒 الغرفة مقفولة — اللي يدخل لازم يكتب الرقم</span>
                  <form className="rename-row" onSubmit={(e) => { e.preventDefault(); doLock(newPin) }}>
                    <input className="input" type="tel" inputMode="numeric" maxLength={6} placeholder="رقم جديد" value={newPin} onChange={(e) => setNewPin(pinDigits(e.target.value))} aria-label="رقم سري جديد" />
                    <button type="submit" className="pill-btn pill-gold" disabled={lockBusy || newPin.length < 4}>غيّر الرقم</button>
                  </form>
                  <button type="button" className="pill-btn" disabled={lockBusy} onClick={() => doLock(null)}>🔓 افتح الغرفة للكل</button>
                </div>
              ) : (
                <form className="rename-row" onSubmit={(e) => { e.preventDefault(); doLock(newPin) }}>
                  <input className="input" type="tel" inputMode="numeric" maxLength={6} placeholder="من 4 لـ 6 أرقام" value={newPin} onChange={(e) => setNewPin(pinDigits(e.target.value))} aria-label="الرقم السري" />
                  <button type="submit" className="pill-btn pill-gold" disabled={lockBusy || newPin.length < 4}>🔒 اقفل</button>
                </form>
              )}
              <small className="v-bgby">المشرفين وصاحب الحفلة بيدخلوا من غير رقم، واللي قاعدين على الكراسي دلوقتي بيفضلوا جوه.</small>
            </div>}
            {sheet.section === 'شكل الغرفة' && <div className="v-settings-content">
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
              <input ref={bgRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) changeBg(f) }} />
            </div>}
            {v.owner && sheet.section === 'الكراسي' && <div className="v-settings-content">
                <p className="rename-lbl">🪑 عدد الكراسي</p>
                <div className="v-settings-grid">
                  {[5, 10, 15, 20].map((count) => (
                    <RoomSettingsTile key={count} label={`${ar(count)} كراسي`} icon={<RoomSeat />} pressed={ring.length === count} onClick={() => {
                      if (ring.length !== count) act('seatcount', { n: count })
                    }} />
                  ))}
                </div>
                <div className="v-count">
                  <button type="button" className="v-sbtn" aria-label="كرسي أقل" disabled={ring.length <= 5} onClick={() => act('seatcount', { n: ring.length - 1 })}>−</button>
                  <b>{ar(ring.length)}</b>
                  <button type="button" className="v-sbtn" aria-label="كرسي زيادة" disabled={ring.length >= 20} onClick={() => act('seatcount', { n: ring.length + 1 })}>+</button>
                  <small className="v-bgby">من 5 لـ 20 · لو قلّلت، اللي على الكراسي اللي اتشالت بينزلوا</small>
                </div>
              </div>}
            {!sheet.section && v?.owner && (v.owner === me || isAdminUid(roles, me)) && <button type="button" className="pill-btn pill-danger v-settings-end" onClick={() => {
              if (!window.confirm('تقفل الحفلة؟ كل اللي جوه هيخرجوا')) return
              closeParty(v.id).then(leave).catch((e) => showToast(e?.response?.message || 'حصلت مشكلة'))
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
          <h2 className="sheet-title">المقعد</h2>
          {!sheet.locked && <button type="button" className="menu-item" onClick={() => { act('sit', { side: 'ring', seat: sheet.i }); setSheet(null) }}>🎤 اقعد عليه</button>}
          <button type="button" className="menu-item" onClick={() => { act('lock', { seat: sheet.i, on: !sheet.locked }, sheet.locked ? 'الكرسي اتفتح' : 'الكرسي اتقفل 🔒'); setSheet(null) }}>{sheet.locked ? '🔓 افتح الكرسي' : '🔒 اقفل الكرسي'}</button>
        </Sheet>
      )}
      {sheet?.kind === 'move' && (
        <Sheet onClose={() => setSheet(sheet.back || null)}>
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
      {sheet?.kind === 'phone-lib' && <PhoneLibrarySheet audio={lk.roomAudio} add={sheet.add} showToast={showToast}
        onClose={() => setSheet(sheet.back === 'audio' ? { kind: 'audio' } : { kind: 'topic', section: 'موسيقى الغرفة' })} />}
      {sheet?.kind === 'games' && <MiniGamesSheet room={id} me={me} onClose={() => setSheet(null)} showToast={showToast} onGameCenter={() => setSheet({ kind: 'gamecenter' })}
        onMoraOpened={() => { refreshMoras(); setSheet(null); setChatOpen(true); setActivityTab('chat'); followsChat.current = true }} />}
      {sheet?.kind === 'gamecenter' && <GameCenterSheet onClose={() => setSheet(null)} showToast={showToast} onOpen={(g) => { setSheet(null); setGcGame(g) }} />}
      {!gcGame && <IceInvite room={id} onOpen={() => { const g = GC_GAMES.find((x) => x.id === 'ice-battle'); if (g) setGcGame({ ...g, ver: g.latest }) }} />}
      {!gcGame && <IceInvite room={id} prefix="bomblb_" api="bomb" emoji="💣" label="للقنبلة المجنونة" onOpen={() => { const g = GC_GAMES.find((x) => x.id === 'crazy-bomb'); if (g) setGcGame({ ...g, ver: g.latest }) }} />}
      {!gcGame && <IceInvite room={id} prefix="spylb_" api="spy" emoji="🕵️" label="لمين الجاسوس؟" onOpen={() => { const g = GC_GAMES.find((x) => x.id === 'who-is-the-spy'); if (g) setGcGame({ ...g, ver: g.latest }) }} />}
      {gcGame && <GameDock key={gcGame.id + '@' + gcGame.ver} game={gcGame} room={id} onClose={() => setGcGame(null)} onBack={() => { setGcGame(null); setSheet({ kind: 'gamecenter' }) }} />}
      {sheet?.kind === 'person' && (
        <>
          <Sheet className="up-sheet v-member-profile" onClose={() => setSheet(null)}>
            {(sheet.uid !== me || GIFTS_ON || mySeat || sheet.seated) && (
              <button type="button" className="v-member-options-toggle" aria-label="خيارات العضو"
                aria-expanded={!!sheet.actions} onClick={() => setSheet({ ...sheet, actions: true })}>⋯</button>
            )}
            <button type="button" className="v-member-profile-close" aria-label="إغلاق البروفايل"
              onClick={() => setSheet(null)}>×</button>
            <UnifiedProfile uid={sheet.uid} embedded showToast={showToast}
              roomTag={sheet.uid === v?.owner ? '🎉 صاحب الحفلة' : isRoomMod(sheet.uid) ? '🛡 مشرف الغرفة' : ''} />
            {/* ⚡ أزرار سريعة لصاحب الغرفة والمشرفين: من أول دوسة */}
            {royal && sheet.uid !== me && sheet.uid !== v?.owner && (() => {
              const ringIdx = v.seats.ring.findIndex((x) => x?.uid === sheet.uid)
              const seated = !!sheet.seated
              const muted = !!v.muted[sheet.uid]
              const banOk = canAppoint && !isAdminUid(roles, sheet.uid)
              return (
                <div className="v-quick" role="group" aria-label="إدارة سريعة للعضو">
                  {seated && <button type="button" className={`v-q3d ${muted ? 'on' : ''}`} onClick={() => { act('mute', { uid: sheet.uid, on: !muted }, muted ? 'اتفك الكتم' : 'اتكتم 🔇'); setSheet(null) }}>
                    <span className="v-q3d-ic" aria-hidden="true"><Quick3dIcon name="mic" slash={!muted} /></span><small>{muted ? 'فك الكتم' : 'اكتم'}</small></button>}
                  {seated && <button type="button" className="v-q3d" onClick={() => { act('kick', { uid: sheet.uid }, 'نزل من الكرسي'); setSheet(null) }}>
                    <span className="v-q3d-ic" aria-hidden="true"><Quick3dIcon name="down" /></span><small>نزّله</small></button>}
                  {seated && ringIdx >= 0 && <button type="button" className="v-q3d" onClick={() => { voiceAct(id, 'kick', { uid: sheet.uid }).then(() => act('lock', { seat: ringIdx, on: true }, `نزل والكرسي ${ar(ringIdx + 1)} اتقفل 🔒`)).catch((e) => showToast(e?.response?.message || 'حصلت مشكلة')); setSheet(null) }}>
                    <span className="v-q3d-ic" aria-hidden="true"><Quick3dIcon name="lock" /></span><small>نزّله واقفل</small></button>}
                  {!seated && <button type="button" className="v-q3d" onClick={() => { act('invite', { uid: sheet.uid }, `${sheet.name} طلع على الكرسي 🎤`); setSheet(null) }}>
                    <span className="v-q3d-ic" aria-hidden="true"><Quick3dIcon name="mic" /></span><small>طلّعه</small></button>}
                  {banOk && <button type="button" className="v-q3d v-q3d-danger" onClick={() => { if (window.confirm(`تمنع ${sheet.name} من الروم دي؟ هيطلع ومش هيقدر يدخلها تاني`)) { act('ban', { uid: sheet.uid, on: true }, `⛔ ${sheet.name} اتمنع من الروم`); setSheet(null) } }}>
                    <span className="v-q3d-ic" aria-hidden="true"><Quick3dIcon name="ban" /></span><small>امنعه</small></button>}
                </div>
              )
            })()}
          </Sheet>
          {sheet.actions && <div className="v-member-options-layer">
            <Sheet className="v-member-options" onClose={() => setSheet({ ...sheet, actions: false })}>
              <span className="grabber" aria-hidden="true" />
              <h2 className="sheet-title">خيارات العضو</h2>
              {sheet.uid === me ? (
                <>
                  {GIFTS_ON && <button type="button" className="menu-item" onClick={() => openGift(me)}>🎁 ابعت لنفسك هدية</button>}
                  {mySeat && <button type="button" className="menu-item" onClick={() => { setSheet(null); toggleMic() }}>
                    {st.mic ? 'اقفل المايك' : 'افتح المايك'}
                  </button>}
                  {sheet.seated && <button type="button" className="menu-item" onClick={() => { act('leave', {}, 'نزلت من الكرسي'); setSheet(null) }}>⬇️ انزل من الكرسي</button>}
                </>
              ) : (
                <>
                  <button type="button" className="menu-item" onClick={() => lk.roomAudio.toggleMemberMute(sheet.uid)}>
                    {lk.roomAudio.mutedMembers.has(sheet.uid) ? 'شغّل صوته عندي' : 'كتم صوته عندي'}
                  </button>
                  {royal && mySeat && sheet.seated && !pk.cur && pkCfg.roomOn && (
                    <div className="v-throws">
                      {pkCfg.roomMins.map((m) => (
                        <button key={m} type="button" className="pill-btn pill-gold" onClick={() => { pkAct(id, { action: 'invite', to: sheet.uid, mins: m }).then(() => showToast(`⚔️ بعتنا التحدي لـ ${sheet.name}`)).catch((er) => showToast(er?.response?.message || 'حصلت مشكلة')); setSheet(null) }}>⚔️ تحداه {ar(m)} د</button>
                      ))}
                    </div>
                  )}
                  {canInviteCouple && sheet.uid === partnerId && (
                    <button type="button" className="menu-item" disabled={coupleBusy} onClick={sendCoupleInvite}>💞 ادعُ شريكك للمايك</button>
                  )}
                  {(royal || (canAppoint && sheet.uid !== v?.owner)) && <h3 className="v-member-options-section">إدارة العضو</h3>}
                  {canAppoint && sheet.uid !== v?.owner && (isRoomMod(sheet.uid)
                    ? <button type="button" className="menu-item" onClick={() => { act('mod', { uid: sheet.uid, on: false }, `${sheet.name} مبقاش مشرف`); setSheet(null) }}>🛡 شيل الإشراف</button>
                    : <button type="button" className="menu-item" onClick={() => { act('mod', { uid: sheet.uid, on: true }, `🛡 ${sheet.name} بقى مشرف في الغرفة`); setSheet(null) }}>🛡 خليه مشرف في الغرفة دي</button>)}
                  {royal && sheet.seated && (
                    <>
                      {v.seats.ring.some((x, k) => !x && !v.seats.locked.includes(k)) && <button type="button" className="menu-item" onClick={() => setSheet({ kind: 'move', uid: sheet.uid, name: sheet.name, back: sheet })}>🔀 انقله لكرسي تاني</button>}
                      {!v.muted[sheet.uid] && <button type="button" className="menu-item" onClick={() => setSheet({ kind: 'timed-mute', uid: sheet.uid, name: sheet.name, back: sheet })}>كتم مؤقت</button>}
                      <button type="button" className="menu-item" onClick={() => { act('mute', { uid: sheet.uid, on: !v.muted[sheet.uid] }, v.muted[sheet.uid] ? 'اتفك الكتم' : 'اتكتم 🔇'); setSheet(null) }}>{v.muted[sheet.uid] ? '🔊 فك الكتم' : '🔇 اكتم صوته'}</button>
                      <button type="button" className="menu-item danger" onClick={() => { act('kick', { uid: sheet.uid }, 'نزل من الكرسي'); setSheet(null) }}>⬇️ نزّله من الكرسي</button>
                    </>
                  )}
                  {royal && !sheet.seated && (
                    <button type="button" className="menu-item" onClick={() => { act('invite', { uid: sheet.uid }, `${sheet.name} طلع على الكرسي 🎤`); setSheet(null) }}>🎤 طلّعه على كرسي{v?.hands?.[sheet.uid] ? ' (طالب كرسي ✋)' : ''}</button>
                  )}
                  {canAppoint && sheet.uid !== v?.owner && !isAdminUid(roles, sheet.uid) && (
                    <button type="button" className="menu-item danger" onClick={() => { if (window.confirm(`تمنع ${sheet.name} من الروم دي؟ هيطلع ومش هيقدر يدخلها تاني`)) { act('ban', { uid: sheet.uid, on: true }, `⛔ ${sheet.name} اتمنع من الروم`); setSheet(null) } }}>⛔ امنعه من الروم دي</button>
                  )}
                </>
              )}
            </Sheet>
          </div>}
        </>
      )}
      {sheet?.kind === 'gift' && (
        <GiftPanel room={id} people={giftPeople.map((p) => (p.self ? { ...p, name: 'لنفسي' } : p))} to={sheet.to || giftPeople.find((p) => !p.self)?.uid || me}
          voiceLayout groups lucky={!play} anon couple onClose={() => setSheet(null)} showToast={showToast} />
      )}
      {announcements && gameAnnouncement && <div className="v-game-announcement" role="status">{gameAnnouncement.text}</div>}
      {showGiftEffects && <GiftFX showRibbon={announcements} cur={gq.cur} onStart={gq.started} backdrop={v.look.gift ? `${import.meta.env.BASE_URL}skins/${v.look.gift}.webp` : undefined} />}
      {micFix && micFix !== 'tap' && <MicFix kind={micFix} onRetry={micRetry} onClose={() => setMicFix(null)} />}
      {showGiftEffects && <RoomCoupleGifts room={id} me={me} />}
      <VipEntry people={roomPeople} Face={Face} />
      {confirmSpeedMode && <SpeedModeDialog onCancel={() => setConfirmSpeedMode(false)} onConfirm={() => {
        gq.clear()
        setLove(null)
        setRoomSpeedMode(me, true)
        setConfirmSpeedMode(false)
      }} />}
      {toast}
    </main>
  )
}
