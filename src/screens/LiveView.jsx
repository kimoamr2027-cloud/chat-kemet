// 🔴 شاشة اللايف: المضيف بيبث بالكاميرا، والمتفرجين بيعلّقوا ويبعتوا قلوب وهدايا
import { EmoMuteBtn } from '../emojis.jsx'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { Sheet, useToast } from '../components/ui.jsx'
import GiftFX from '../components/GiftFX.jsx'
import { LiveGoal, LiveGoalEditor, LiveSummary } from './LiveSupport.jsx'
import { LiveChatFeed, LiveChatModeration, liveComment } from './LiveChat.jsx'
import LiveLevels from './LiveLevels.jsx'
import LiveMusic from './LiveMusic.jsx'
import LiveFanClub from './LiveFanClub.jsx'
import GiftPanel from '../components/GiftPanel.jsx'
import { useAuth } from '../auth.jsx'
import { followUser, useFollowStats } from '../follow.js'
import { isAdminUid } from '../roles.js'
import { useLive, useLives, joinLive, takeJoin, endLive, reportLive, liveGuestAct } from '../live.js'
import { FILTERS, savedFilter, saveFilter, savedFilterStrength, saveFilterStrength, makeFilterProcessor } from '../liveFilters.js'
import { makeBeautyProcessor, webglOk } from '../beauty/engine.js'
import { savedBeauty, saveBeauty, beautyActive, AUTO_CYCLE, savedFx, saveFx, FX_DEFAULT } from '../beauty/looks.js'
import { makeVoiceProcessor } from '../beauty/voice.js'
import BeautyPanel from '../components/BeautyPanel.jsx'
import { useLivePk, livePkAct, pkRose, PUNISH_MS, usePkCfg } from '../pk.js'
import { PkBar, PkResult, getQuickGift } from '../components/Pk.jsx'
import { sendGift, useGiftFeed, useGiftQueue, giftOf } from '../gifts.js'
import { useFilter, hasBadWord } from '../filter.js'
import { reportUser, useAvatar } from '../dm.js'
import { logDiag } from '../diag.js'
import MicFix, { micErrKind } from '../components/MicFix.jsx'
import { LIVE_PRO } from '../livePro.js'
import './live-pro.css'
import { ar } from '../utils.js'

const REPORTS = ['محتوى مش لايق 🔞', 'شتيمة أو إهانة', 'سن صغير', 'حاجة تانية']

const LIVE_VOLUME = 2.2

const GL = typeof document !== 'undefined' && webglOk()
function currentCameraFilter() {
  const mode = savedFilter()
  const f = FILTERS.find((x) => x.id === mode)
  return (!LIVE_PRO && f?.pro) || (!GL && f?.gl) ? 'smooth' : mode
}

// أندرويد بيحط دايرة رمادية فيها ▶ مكان أي فيديو لسه مابدأش — صورة شفافة بتلغيها
const POSTER = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'

// 🙋 مربع ضيف في اللايف (فيديو صغير + اسمه)
function GuestTile({ track, name, mirror, onTap }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    if (!track || !el) return
    track.attach(el)
    return () => { track.detach(el) }
  }, [track])
  return (
    <button type="button" className="lg-tile" onClick={onTap}>
      {track ? <video ref={ref} className={mirror ? 'live-mirror' : ''} poster={POSTER} autoPlay playsInline muted /> : <span className="lg-wait">⏳</span>}
      <b>{name}</b>
    </button>
  )
}

function LiveFollow({ uid, label, showToast }) {
  const [stats, setStats] = useFollowStats({ u: uid })
  const [sending, setSending] = useState(false)
  if (!stats) return null
  async function toggle() {
    const on = !stats.me
    setSending(true)
    try {
      await followUser(uid, on)
      setStats((current) => current && { ...current, me: on })
    } catch {
      showToast(label('متابعة المضيف ما تمّتش', 'Could not update the follow'))
    } finally { setSending(false) }
  }
  return <button type="button" className="live-pro-clean-toggle" aria-pressed={stats.me} onClick={toggle} disabled={sending}>
    {stats.me ? label('متابَع', 'Following') : label('تابع', 'Follow')}
  </button>
}

export default function LiveView() {
  const { id } = useParams()
  const capture = useLocation().state?.liveCapture
  const navigate = useNavigate()
  const { user, profile, roles } = useAuth()
  const admin = isAdminUid(roles, user.uid)
  const rec = useLive(id)
  const hostAvatar = useAvatar(rec?.host)
  const [clean, setClean] = useState(false)
  const [connection, setConnection] = useState('')
  const [attempt, setAttempt] = useState(0)
  const english = (document.documentElement.lang || navigator.language || '').startsWith('en')
  const label = (ar, en) => english ? en : ar
  const [toast, showToast] = useToast()
  const [st, setSt] = useState({ status: 'connecting', host: false, canPlay: true, mic: true, viewers: 0, err: '' })
  const [frame, setFrame] = useState(false) // أول صورة من الفيديو وصلت؟
  const tm = useRef({}) // ⏱ توقيت كل خطوة في الاتصال
  useEffect(() => { setFrame(false) }, [attempt])
  // لو صاحب اللايف قافل الكاميرا: بعد 10 ثواني من الاتصال بنشيل شاشة الانتظار برضه
  useEffect(() => {
    if (st.status !== 'on' || frame) return
    const t = setTimeout(() => setFrame(true), 10000)
    return () => clearTimeout(t)
  }, [st.status, frame])
  const micWanted = useRef(capture?.mic !== false)
  const [micFix, setMicFix] = useState(null) // 🎙 المايك/الكاميرا ماشتغلوش: خطوات حسب المتصفح
  const [comments, setComments] = useState([])
  const [hearts, setHearts] = useState([])
  const [draft, setDraft] = useState('')
  const [commentBusy, setCommentBusy] = useState(false)
  const [moderating, setModerating] = useState(null)
  const [sheet, setSheet] = useState(null)
  const [sureEnd, setSureEnd] = useState(false)
  const videoRef = useRef(null)
  const screenRef = useRef(null)
  const screenTrack = useRef(null)
  const sharePending = useRef(false)
  const [screenShared, setScreenShared] = useState(false)
  const [sharingBusy, setSharingBusy] = useState(false)
  const showScreen = (track) => {
    const video = screenRef.current
    if (!video || !track) return
    if (screenTrack.current && screenTrack.current !== track) screenTrack.current.detach(video)
    screenTrack.current = track
    track.attach(video)
    setScreenShared(true)
  }
  const hideScreen = (track) => {
    if (track && screenTrack.current !== track) return
    if (screenRef.current) screenTrack.current?.detach(screenRef.current)
    screenTrack.current = null
    setScreenShared(false)
  }
  const peerRef = useRef(null)
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(t) }, [])
  const pk = useLivePk(id)
  const pkCfg = usePkCfg()
  const lives = useLives()
  // المنافس في التحدي (وبيفضل ظاهر دقيقة وقت العقاب)
  const pkShown = pk.cur?.status === 'live' ? pk.cur : pk.last && Date.now() - pk.last.endAt < PUNISH_MS ? pk.last : null
  const peerId = pkShown ? (pkShown.liveA === id ? pkShown.liveB : pkShown.liveA) : null
  const iAmB = pkShown?.liveB === id
  const peerName = pkShown ? (pkShown.liveA === id ? pkShown.bName : pkShown.aName) : ''
  // 🔇 كتم صوت المنافس عندي بس (الصورة بتفضل شغالة)
  const [peerMuted, setPeerMuted] = useState(false)
  const peerMutedRef = useRef(false)
  const peerAudios = useRef(new Set())
  useEffect(() => { peerMutedRef.current = peerMuted; peerAudios.current.forEach((el) => { el.muted = peerMuted }) }, [peerMuted])
  const audioBox = useRef(null)
  const roomRef = useRef(null)
  const facing = useRef(capture?.facing === 'environment' ? 'environment' : 'user')
  // 🙋 الضيوف: الفيديو بتاع كل ضيف (حسب رقمه)، وصاحب اللايف مين
  const [guestVideos, setGuestVideos] = useState({})
  const [myCam, setMyCam] = useState(null)
  const hostIdRef = useRef('')
  const guests = rec?.guests || []
  const asks = rec?.asks || {}
  const askList = Object.entries(asks).map(([uid, a]) => ({ uid, ...a })).sort((a, b) => a.at - b.at)
  const guestMode = guests.find((g) => g.uid === user.uid)?.mode || (guests.some((g) => g.uid === user.uid) ? 'video' : '')
  const iGuest = Boolean(guestMode)
  const iAsked = !!asks[user.uid]
  const gAct = (action, uid, ok, mode) => liveGuestAct(id, action, uid, mode).then(() => ok && showToast(ok)).catch((e) => showToast(e?.response?.message || 'حصلت مشكلة'))
  // ✨ فلتر الوش (للمضيف)
  const [filter, setFilter] = useState(currentCameraFilter)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [filterStrength, setFilterStrength] = useState(savedFilterStrength)
  const [compareNatural, setCompareNatural] = useState(false)
  const strengthRef = useRef(LIVE_PRO ? filterStrength : 100)
  const updateFilterStrength = (value, compare = compareNatural) => {
    strengthRef.current = compare ? 0 : value
    procRef.current?.setStrength(strengthRef.current)
  }
  const changeFilterStrength = (value) => {
    setFilterStrength(value)
    saveFilterStrength(value)
    updateFilterStrength(value)
  }
  const compareFilter = () => {
    setCompareNatural(!compareNatural)
    updateFilterStrength(filterStrength, !compareNatural)
  }
  const procRef = useRef(null)
  // 💄 التجميل (محرك WebGL): بيشتغل مع الفلتر في نفس الوقت، ومحفوظ على الموبايل فبيرجع لوحده في كل لايف
  const [beauty, setBeautyState] = useState(savedBeauty)
  const beautyRef = useRef(beauty)
  const [power, setPower] = useState(0) // 0 عادي · 1 · 2 موفّر (الموبايل تقيل)
  const [autoCycle, setAutoCycle] = useState(false)
  // 🎭 الملامح والميكب والمؤثرات والخلفية
  const [fx, setFxState] = useState(savedFx)
  const fxRef = useRef(fx)
  const [fxError, setFxError] = useState(false)
  const [gameScore, setGameScore] = useState(0)
  // 🎙 مؤثرات الصوت + 🔍 زووم وفلاش الكاميرا (للمضيف)
  const [voice, setVoiceState] = useState(() => { try { return localStorage.getItem('kemet-live-voice') || '' } catch { return '' } })
  const voiceRef = useRef(voice)
  const voiceProc = useRef(null)
  const [cam, setCam] = useState({ zoom: null, torch: false }) // اللي الكاميرا بتدعمه
  const [zoom, setZoomState] = useState(1)
  const [torch, setTorchState] = useState(false)
  const applyVoice = async (room = roomRef.current) => {
    try {
      const { Track } = await import('livekit-client')
      const t = room?.localParticipant.getTrackPublication(Track.Source.Microphone)?.audioTrack
      if (!t) return
      const m = voiceRef.current
      if (!m) { if (voiceProc.current) { await t.stopProcessor(); voiceProc.current = null } return }
      if (voiceProc.current && t.getProcessor?.() === voiceProc.current) { await voiceProc.current.setMode(m); return }
      const p = makeVoiceProcessor(m)
      await t.setProcessor(p)
      voiceProc.current = p
    } catch (e) { logDiag('live.voice', e); showToast('مؤثرات الصوت مش شغالة على الموبايل ده') }
  }
  const setVoice = (m) => { voiceRef.current = m; setVoiceState(m); try { localStorage.setItem('kemet-live-voice', m) } catch { /* */ } applyVoice() }
  const camTrack = async () => {
    const { Track } = await import('livekit-client')
    return roomRef.current?.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack?.mediaStreamTrack
  }
  const readCam = async () => {
    const mt = await camTrack()
    const c = mt?.getCapabilities?.() || {}
    setCam({ zoom: c.zoom && c.zoom.max > c.zoom.min ? c.zoom : null, torch: !!c.torch })
    setZoomState(mt?.getSettings?.().zoom || c.zoom?.min || 1); setTorchState(false)
  }
  const setZoom = async (z) => { setZoomState(z); try { await (await camTrack())?.applyConstraints({ advanced: [{ zoom: z }] }) } catch { /* الكاميرا مش بتدعم */ } }
  const setTorch = async (on) => { try { await (await camTrack())?.applyConstraints({ advanced: [{ torch: on }] }); setTorchState(on) } catch { showToast('الفلاش مش متاح في الكاميرا دي') } }
  // 📶 جودة الفرجة (للمتفرج): تلقائي حسب النت · عالية · موفّرة للباقة
  const [quality, setQualityState] = useState(() => { try { return localStorage.getItem('kemet-live-q') || 'auto' } catch { return 'auto' } })
  const qualityRef = useRef(quality)
  const cycleQuality = () => {
    const q = { auto: 'high', high: 'saver', saver: 'auto' }[qualityRef.current] || 'auto'
    qualityRef.current = q; setQualityState(q); try { localStorage.setItem('kemet-live-q', q) } catch { /* */ }
    const VQ = { high: 2, saver: 0 } // VideoQuality.HIGH / LOW
    // التلقائي محتاج الاتصال يتعمل من الأول (adaptiveStream بيتحدد وقت الاتصال)، والباقي بيتغير على طول لو الاتصال يدوي
    const room = roomRef.current
    if (q !== 'auto' && room && room.options?.adaptiveStream === false) {
      room.remoteParticipants.forEach((p) => p.videoTrackPublications.forEach((pub) => pub.setVideoQuality?.(VQ[q])))
    } else { setSt((s) => ({ ...s, status: 'connecting' })); setAttempt((n) => n + 1) }
    showToast({ auto: '📶 الجودة: تلقائي حسب النت', high: '📶 الجودة: عالية', saver: '📶 الجودة: موفّرة للباقة' }[q])
  }
  const fxActive = (f) => Object.keys(FX_DEFAULT).some((k) => f[k] && f[k] !== FX_DEFAULT[k] && !['lipC', 'shadowC'].includes(k))
  const applyFilter = async (mode, room = roomRef.current) => {
    try {
      const { Track } = await import('livekit-client')
      const t = room?.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack
      if (!t) return
      const need = mode !== 'none' || (GL && (beautyActive(beautyRef.current) || fxActive(fxRef.current)))
      if (!need) { if (procRef.current) { await t.stopProcessor(); procRef.current = null } return }
      if (procRef.current) { procRef.current.setMode(mode); procRef.current.setBeauty?.(beautyRef.current); procRef.current.setFx?.(fxRef.current); return }
      const onPower = (lv, err) => { if (err === 'nofx') setFxError(true); else setPower(lv) }
      const p = makeBeautyProcessor(mode, strengthRef.current, beautyRef.current, onPower, fxRef.current) || makeFilterProcessor(mode, strengthRef.current)
      await t.setProcessor(p)
      procRef.current = p
    } catch (e) { logDiag('live.filter', e); showToast('الفلاتر مش شغالة على الموبايل ده') }
  }
  const pickFilter = (id) => { setFilter(id); saveFilter(id); applyFilter(id) }
  const setBeauty = (b) => {
    beautyRef.current = b; setBeautyState(b); saveBeauty(b)
    if (procRef.current?.setBeauty) procRef.current.setBeauty(b)
    else applyFilter(filter)
  }
  const setFx = (f) => {
    fxRef.current = f; setFxState(f); saveFx(f); setFxError(false)
    if (procRef.current?.setFx) procRef.current.setFx(f)
    else applyFilter(filter)
  }
  const pickBgImage = async (file) => {
    const img = await createImageBitmap(file)
    if (!procRef.current?.setBgImage) await applyFilter(filter)
    procRef.current?.setBgImage?.(img)
  }
  useEffect(() => {
    if (!fx.game) return
    const t = setInterval(() => setGameScore(procRef.current?.score?.() || 0), 500)
    return () => clearInterval(t)
  }, [fx.game])
  // 🔁 فلتر تلقائي: بيتبدّل كل 6 ثواني
  useEffect(() => {
    if (!autoCycle) return
    let i = Math.max(0, AUTO_CYCLE.indexOf(filter))
    const t = setInterval(() => { i = (i + 1) % AUTO_CYCLE.length; const m = AUTO_CYCLE[i]; setFilter(m); applyFilter(m) }, 6000)
    return () => clearInterval(t)
  }, [autoCycle]) // eslint-disable-line react-hooks/exhaustive-deps
  const words = useFilter()
  const gq = useGiftQueue()
  useEffect(() => gq.clear, [id]) // الغرفة اتغيرت/اتقفلت: الهدايا القديمة تتشال
  // 🎁 الهدية بتظهر على وش المضيف نفسه (جوه الفيديو، فكل المتفرجين بيشوفوها) — كل ما الهدية أغلى المؤثر أكبر
  const giftFace = (g) => {
    const p = procRef.current
    if (!st.host || !p?.flash || fxRef.current.giftFx === false) return
    const price = (giftOf(g.gift)?.price || 1) * Math.max(1, Number(g.n) || 1)
    if (price >= 3000) p.flash('wings', 8000, 'confetti')
    else if (price >= 500) p.flash('crown', 6000, 'coins')
    else if (price >= 50) p.flash('hearts', 4000, 'stars')
    else p.flash('', 0, 'hearts')
  }
  useGiftFeed(id, (g) => { giftFace(g); if (!(LIVE_PRO && clean)) gq.push(g) })
  const goalParty = () => { if (st.host) procRef.current?.flash?.('crown', 9000, 'confetti'); showToast(label('🎉 الهدف اتحقق! شكرًا للداعمين', '🎉 Goal reached! Thank you')) }
  // 🗳 المتفرجين بيختاروا الفلتر: المضيف بيبدأ تصويت 20 ثانية، وكل متفرج بيدوس على اختيار، والأكتر بيكسب
  const [vote, setVote] = useState(null) // { opts, until, tally?, mine?, win? }
  const voteRef = useRef(null)
  const startVote = () => {
    const pool = FILTERS.filter((f) => f.id !== 'none' && f.id !== filter && (LIVE_PRO || !f.pro) && (GL || !f.gl))
    const opts = pool.sort(() => Math.random() - 0.5).slice(0, 3).map((f) => f.id)
    const v = { opts, until: Date.now() + 20000, tally: {}, voters: {} }
    voteRef.current = v; setVote({ ...v })
    send({ t: 'vote', opts, until: v.until })
  }
  const castVote = (o) => {
    if (!vote || vote.mine || !hostIdRef.current) return
    roomRef.current?.localParticipant.publishData(new TextEncoder().encode(JSON.stringify({ t: 'v', o })), { reliable: true, destinationIdentities: [hostIdRef.current] }).catch(() => {})
    setVote((x) => ({ ...x, mine: o }))
  }
  useEffect(() => {
    if (!vote || vote.win) return
    const t = setTimeout(() => {
      if (!st.host) { setVote(null); return }
      const v = voteRef.current; if (!v) return
      const win = v.opts.reduce((a, b) => ((v.tally[b] || 0) > (v.tally[a] || 0) ? b : a), v.opts[0])
      send({ t: 'vote-end', win }); pickFilter(win)
      setVote({ ...v, win }); voteRef.current = null
      setTimeout(() => setVote((x) => (x?.win ? null : x)), 4000)
    }, Math.max(0, vote.until - Date.now()) + (st.host ? 0 : 6000)) // المتفرج بيستنى النتيجة من المضيف
    return () => clearTimeout(t)
  }, [vote?.until, vote?.win]) // eslint-disable-line react-hooks/exhaustive-deps

  // الصوت ×٢ (WebAudio بيسمح بأكتر من ١٠٠٪)
  const boost = (track) => { try { track.setVolume(LIVE_VOLUME) } catch { /* لو المتصفح مش بيدعمها: الصوت العادي */ } }
  const addComment = (c) => setComments((x) => [...x.slice(-7), { id: Math.random(), ...c }])
  const heart = () => {
    const hid = Math.random().toString(36).slice(2)
    setHearts((h) => [...h.slice(-15), { id: hid, x: 10 + Math.random() * 60, e: ['❤️', '💛', '💜', '🧡'][Math.floor(Math.random() * 4)] }])
    setTimeout(() => setHearts((h) => h.filter((x) => x.id !== hid)), 2400)
  }

  const finished = rec === null || (rec?.id === id && rec.status === 'ended')
  const retryLive = useRef(null)
  useEffect(() => { retryLive.current = null }, [id])
  // الاتصال (مرة واحدة لكل لايف)
  useEffect(() => {
    if (finished) return
    let retryTimer
    let dead = false
    let room = null
    ;(async () => {
      try {
        tm.current = { t0: performance.now() }
        const [{ Room, RoomEvent, Track, VideoPresets }, j] = await Promise.all([
          import('livekit-client').then((m) => { tm.current.lib = performance.now(); return m }),
          (attempt ? joinLive(id) : takeJoin(id)).then((r) => { tm.current.token = performance.now(); return r }),
        ])
        if (dead) return
        // webAudioMix: الصوت بيعدّي على WebAudio علشان نقدر نعلّيه أكتر من ١٠٠٪ (على الموبايل كان واطي)
        // الفيديو: ٥٤٠ بحد أقصى ٧٠٠ كيلوبت و٢٤ فريم، ومعاه نسختين أصغر (١٨٠ و ٣٦٠) للي النت عندهم ضعيف
        // — المتفرج بياخد النسخة اللي تناسب النت بتاعه لوحده (adaptiveStream) فمايقطّعش
        const manualQ = !j.host && qualityRef.current !== 'auto'
        room = new Room({ adaptiveStream: !manualQ, dynacast: true, webAudioMix: true, videoCaptureDefaults: { resolution: VideoPresets.h540.resolution },
          publishDefaults: { simulcast: true, videoSimulcastLayers: [VideoPresets.h180, VideoPresets.h360], videoEncoding: { maxBitrate: 700_000, maxFramerate: 24 }, degradationPreference: 'maintain-framerate', dtx: true, red: true },
          audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
        roomRef.current = room
        hostIdRef.current = j.hostId || ''
        const count = () => setSt((s) => ({ ...s, viewers: Math.max(0, room.remoteParticipants.size - (j.host ? 0 : 1)), canPlay: room.canPlaybackAudio }))
        room
          .on(RoomEvent.TrackSubscribed, (track, pub, participant) => {
            if (LIVE_PRO && pub.source === Track.Source.ScreenShare) {
              if (participant.identity === hostIdRef.current) showScreen(track)
              return
            }
            if (track.kind === Track.Kind.Video) {
              // فيديو صاحب اللايف = الشاشة الكبيرة، وأي حد تاني = ضيف (مربع صغير)
              if (participant?.identity && participant.identity !== hostIdRef.current) setGuestVideos((m) => ({ ...m, [participant.identity]: track }))
              else if (videoRef.current) {
                track.attach(videoRef.current)
                if (manualQ) pub.setVideoQuality?.(qualityRef.current === 'high' ? 2 : 0)
              }
            }
            if (track.kind === Track.Kind.Audio) { audioBox.current?.appendChild(track.attach()); if (pub.trackName !== 'kemet_live_music') boost(track) }
          })
          .on(RoomEvent.TrackUnsubscribed, (track, pub, participant) => {
            if (LIVE_PRO && pub.source === Track.Source.ScreenShare) {
              hideScreen(track)
              return
            }
            if (track.kind === Track.Kind.Video && participant?.identity && participant.identity !== hostIdRef.current) {
              setGuestVideos((m) => { const n = { ...m }; delete n[participant.identity]; return n })
              return
            }
            track.detach().forEach((el) => { if (el !== videoRef.current) el.remove() })
          })
          .on(RoomEvent.LocalTrackUnpublished, (pub) => {
            if (LIVE_PRO && pub.source === Track.Source.ScreenShare) hideScreen(pub.videoTrack)
          })
          .on(RoomEvent.ParticipantConnected, count)
          .on(RoomEvent.ParticipantDisconnected, count)
          .on(RoomEvent.AudioPlaybackStatusChanged, count)
          .on(RoomEvent.DataReceived, (payload, p) => {
            try {
              const d = JSON.parse(new TextDecoder().decode(payload))
              if (!LIVE_PRO && d.t === 'c' && typeof d.text === 'string') addComment({ name: p?.name || '', text: d.text.slice(0, 150) })
              if (d.t === 'h') heart()
              if (d.t === 'vote' && Array.isArray(d.opts) && p?.identity === hostIdRef.current) setVote({ opts: d.opts.slice(0, 3).map(String), until: Math.min(Number(d.until) || 0, Date.now() + 30000) })
              if (d.t === 'vote-end' && p?.identity === hostIdRef.current) { setVote((x) => (x ? { ...x, win: String(d.win) } : x)); setTimeout(() => setVote(null), 4000) }
              if (d.t === 'v' && voteRef.current && p?.identity && !voteRef.current.voters[p.identity] && voteRef.current.opts.includes(d.o)) {
                voteRef.current.voters[p.identity] = 1; voteRef.current.tally[d.o] = (voteRef.current.tally[d.o] || 0) + 1; setVote({ ...voteRef.current })
              }
            } catch {}
          })
          .on(RoomEvent.ConnectionQualityChanged, (quality, participant) => {
            if (!dead && participant?.identity === room.localParticipant.identity) setConnection(quality)
          })
          .on(RoomEvent.Reconnecting, () => { if (!dead) setSt((s) => ({ ...s, status: 'reconnecting' })) })
          .on(RoomEvent.Reconnected, () => {
            if (dead) return
            setSt((s) => ({ ...s, status: 'on' }))
            count()
          })
          .on(RoomEvent.Disconnected, () => {
            if (dead) return
            if (LIVE_PRO) hideScreen()
            setSt((s) => ({ ...s, status: 'off' }))
          })
        await room.connect(j.url, j.token, attempt ? { websocketTimeout: 25000, peerConnectionTimeout: 25000 } : {})
        tm.current.connect = performance.now()
        if (dead) { room.disconnect(); return }
        if (j.host) {
          await room.localParticipant.setCameraEnabled(true, { facingMode: facing.current })
          if (micWanted.current) { await room.localParticipant.setMicrophoneEnabled(true); applyVoice(room) }
          room.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack?.attach(videoRef.current)
          applyFilter(currentCameraFilter(), room)
          readCam()
        }
        setSt((s) => ({ ...s, status: 'on', host: j.host, mic: j.host ? room.localParticipant.isMicrophoneEnabled : s.mic }))
        count()
      } catch (e) {
        if (dead) return
        await room?.disconnect().catch(() => {})
        if (dead) return
        if (e?.status === 400 && ['اللايف خلص', 'اللايف مش موجود'].includes(e?.response?.message)) {
          setSt((s) => ({ ...s, status: 'ended' }))
          return
        }
        if (retryLive.current !== id && navigator.onLine && /could not establish (pc|signal) connection|negotiation timed out/i.test(e?.message)) {
          retryLive.current = id
          setSt(s => ({ ...s, status: 'reconnecting' }))
          retryTimer = setTimeout(() => setAttempt(n => n + 1), 1800)
          return
        }
        logDiag('live.join', e, { name: e?.name || '', status: e?.status, live: id })
        if (!dead && /doesn't seem to be supported/i.test(String(e?.message || ''))) setMicFix('nortc')
        if (!dead && e?.name && micErrKind(e) !== 'other') setMicFix(micErrKind(e))
        if (!dead) setSt((s) => ({ ...s, status: 'error', err: e?.response?.message || (e?.name === 'NotAllowedError' ? 'اسمح للشات يستخدم الكاميرا والمايك من إعدادات الموبايل' : 'مقدرناش نوصل للايف') }))
      }
    })()
    return () => {
      dead = true
      clearTimeout(retryTimer)
      if (LIVE_PRO) hideScreen()
      if (roomRef.current === room) roomRef.current = null
      room?.disconnect()
      procRef.current = null
    }
  }, [id, attempt, finished])

  // ⚔️ وقت التحدي: بنتفرج على لايف المنافس كمان (فيديو وصوت)
  useEffect(() => {
    if (!peerId) return
    let dead = false
    let room = null
    ;(async () => {
      try {
        const [{ Room, RoomEvent, Track }, j] = await Promise.all([import('livekit-client'), joinLive(peerId)])
        if (dead) return
        room = new Room({ adaptiveStream: true, webAudioMix: true })
        room
          .on(RoomEvent.TrackSubscribed, (track, pub) => {
            if (LIVE_PRO && pub.source === Track.Source.ScreenShare) return
            if (track.kind === Track.Kind.Video && peerRef.current) track.attach(peerRef.current)
            if (track.kind === Track.Kind.Audio) { const el = track.attach(); el.muted = peerMutedRef.current; peerAudios.current.add(el); audioBox.current?.appendChild(el); boost(track) }
          })
          .on(RoomEvent.TrackUnsubscribed, (track) => track.detach().forEach((el) => { peerAudios.current.delete(el); if (el !== peerRef.current) el.remove() }))
        await room.connect(j.url, j.token, { autoSubscribe: true })
        if (dead) room.disconnect()
      } catch (e) { logDiag('live.peer', e) }
    })()
    return () => { dead = true; room?.disconnect() }
  }, [peerId])

  const send = (obj) => roomRef.current?.localParticipant.publishData(new TextEncoder().encode(JSON.stringify(obj)), { reliable: true }).catch(() => {})
  const say = async () => {
    const t = draft.trim()
    if (!t) return
    if (hasBadWord(t, words)) return showToast('التعليق فيه كلمة ممنوعة')
    if (LIVE_PRO) {
      if (commentBusy || (rec?.commentSettings?.closed && !st.host && !admin)) return
      setCommentBusy(true)
      try {
        await liveComment(id, { action: 'send', text: t })
        setDraft((value) => value.trim() === t ? '' : value)
      } catch (error) {
        showToast(error?.response?.message || label('التعليق ما اتبعتش', 'Comment could not be sent'))
      } finally { setCommentBusy(false) }
      return
    }
    send({ t: 'c', text: t.slice(0, 150) }); addComment({ name: 'انت', text: t.slice(0, 150), mine: true }); setDraft('')
  }
  const like = () => {
    send({ t: 'h' }); heart()
    // وقت التحدي: القلب نقطة للمضيف بتاع اللايف ده
    if (pk.cur?.status === 'live' && rec?.host) pkRose(pk.cur.id, rec.host)
  }
  // اتطلعت ضيف: الكاميرا والمايك يشتغلوا (الإذن من السيرفر ممكن يتأخر ثانية، فبنحاول كذا مرة)
  // ونزلت (أو المضيف نزّلك): الكاميرا والمايك يقفلوا
  useEffect(() => {
    const room = roomRef.current
    if (!room || st.status !== 'on' || st.host) return
    let dead = false
    ;(async () => {
      const { Track } = await import('livekit-client')
      if (iGuest) {
        for (let i = 0; i < 6 && !dead; i++) {
          try {
            if (guestMode !== 'audio') await room.localParticipant.setCameraEnabled(true, { facingMode: 'user' })
            if (dead) return
            await room.localParticipant.setMicrophoneEnabled(true)
            if (dead) return
            setMyCam(room.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack || null)
            setSt((s) => ({ ...s, mic: true }))
            applyFilter(currentCameraFilter(), room)
            showToast('🎉 انت طالع لايف دلوقتي')
            return
          } catch (e) {
            if (micErrKind(e) !== 'other') { logDiag('live.guestmic', e, { name: e?.name || '' }); setMicFix(micErrKind(e)); liveGuestAct(id, 'leave').catch(() => {}); return }
            await new Promise((r) => setTimeout(r, 1200))
          }
        }
      } else if (myCam || room.localParticipant.isMicrophoneEnabled) {
        procRef.current = null
        await room.localParticipant.setCameraEnabled(false).catch(() => {})
        await room.localParticipant.setMicrophoneEnabled(false).catch(() => {})
        setMyCam(null)
      }
    })()
    return () => { dead = true }
  }, [guestMode, st.status]) // eslint-disable-line react-hooks/exhaustive-deps

  const toggleMic = () => { const on = !st.mic; roomRef.current?.localParticipant.setMicrophoneEnabled(on).then(() => { micWanted.current = on; setSt((s) => ({ ...s, mic: on })); if (on && st.host) applyVoice() }).catch((e) => { logDiag('live.mic', e, { name: e?.name || '' }); setMicFix(micErrKind(e)) }) }
  const flip = async () => {
    const { Track } = await import('livekit-client')
    facing.current = facing.current === 'user' ? 'environment' : 'user'
    const t = roomRef.current?.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack
    t?.restartTrack({ facingMode: facing.current }).then(readCam).catch(() => showToast('مقدرناش نقلب الكاميرا'))
  }
  const toggleScreenShare = async () => {
    const room = roomRef.current
    if (!st.host || !room || room.state !== 'connected' || sharePending.current) return
    sharePending.current = true
    setSharingBusy(true)
    try {
      const wasSharing = room.localParticipant.isScreenShareEnabled
      const publication = await room.localParticipant.setScreenShareEnabled(!wasSharing, { audio: false })
      if (roomRef.current !== room) {
        if (!wasSharing && publication) await room.localParticipant.setScreenShareEnabled(false)
        return
      }
      if (wasSharing) hideScreen()
      else showScreen(publication?.videoTrack)
    } catch (error) {
      if (roomRef.current === room && error?.name !== 'NotAllowedError') showToast(label('تعذّرت مشاركة الشاشة', 'Could not share your screen'))
    } finally {
      sharePending.current = false
      setSharingBusy(false)
    }
  }
  const pictureInPicture = async () => {
    const video = screenShared ? screenRef.current : videoRef.current
    if (!video?.videoWidth) {
      showToast(label('استنى لحد ما الفيديو يظهر', 'Wait for the video to load'))
      return
    }
    try {
      if (document.pictureInPictureElement === video) await document.exitPictureInPicture()
      else await video.requestPictureInPicture()
    } catch {
      showToast(label('النافذة العائمة مش متاحة دلوقتي', 'Picture-in-picture is unavailable'))
    }
  }
  const shareLive = async () => {
    const url = new URL(import.meta.env.BASE_URL, window.location.origin)
    url.hash = `/live/${encodeURIComponent(id)}`
    try {
      if (navigator.share) await navigator.share({ title: rec?.title || 'Chat Kemet Live', url: url.href })
      else {
        await navigator.clipboard.writeText(url.href)
        showToast(label('لينك اللايف اتنسخ', 'Live link copied'))
      }
    } catch (error) {
      if (error?.name !== 'AbortError') showToast(label('تعذّرت مشاركة الرابط', 'Could not share the link'))
    }
  }
  // أول صورة ظهرت: بنشيل شاشة الانتظار، ولو الاتصال أخد أكتر من 5 ثواني بنسجّل توقيت كل خطوة في «سجل الأخطاء» علشان نعرف الوقت بيروح فين
  const firstFrame = () => {
    if (frame) return
    setFrame(true)
    const t = tm.current; if (!t.t0) return
    const now = performance.now(), ms = (x) => (x ? Math.round(x - t.t0) : -1)
    if (now - t.t0 > 5000) logDiag('live.slow', `first frame ${Math.round(now - t.t0)}ms`, { lib: ms(t.lib), token: ms(t.token), connect: ms(t.connect), frame: Math.round(now - t.t0), host: !!st.host, net: navigator.connection?.effectiveType || '' })
    t.t0 = 0
  }
  const [ending, setEnding] = useState(false)
  const stop = async () => {
    if (ending) return
    setEnding(true)
    try {
      await endLive(id)
      if (LIVE_PRO && rec?.host === user.uid) setSt((s) => ({ ...s, status: 'ended' }))
      else navigate('/live')
    } catch {
      showToast(label('اللايف ما اتقفلش. جرّب تاني.', 'The stream is still open. Try again.'))
    } finally { setEnding(false) }
  }

  const ended = st.status === 'ended' || rec?.status === 'ended' || rec === null
  return (
    <main className={`screen live-screen${LIVE_PRO ? " live-pro-watch" : ""}${LIVE_PRO && clean ? " live-pro-clean" : ""}`} dir={LIVE_PRO ? (english ? "ltr" : "rtl") : undefined}>
      <div className={peerId ? 'live-split' : 'live-one'}>
        {/* اللي بدأ التحدي (الأحمر) يمين، والتاني (الأزرق) شمال — زي الشريط */}
        <div className={`live-half ${iAmB ? 'live-second' : ''}`}>
          <video ref={videoRef} className={`live-video ${st.host && facing.current === 'user' ? 'live-mirror' : ''}`} poster={POSTER} autoPlay playsInline muted={st.host} onPlaying={firstFrame} onLoadedData={firstFrame} />
          {LIVE_PRO && <video ref={screenRef} className="live-video live-pro-shared-screen" hidden={!screenShared} poster={POSTER} autoPlay playsInline muted={st.host} />}
          {LIVE_PRO && screenShared && <span className="live-pro-screen-label" role="status">{label('مشاركة شاشة', 'Screen sharing')}</span>}
          {peerId && <span className={`live-tag ${iAmB ? 'live-tag-b' : ''}`}>{rec?.hostName}</span>}
        </div>
        {peerId && <div className="live-half"><video ref={peerRef} className="live-video" poster={POSTER} autoPlay playsInline muted={peerMuted} /><span className={`live-tag ${iAmB ? '' : 'live-tag-b'}`}>{peerName}</span>
          <button type="button" className="live-peer-mute" aria-pressed={peerMuted} aria-label={peerMuted ? 'شغّل صوت المنافس' : 'اكتم صوت المنافس'} onClick={() => setPeerMuted((x) => !x)}>{peerMuted ? '🔇' : '🔊'}</button></div>}
      </div>
      {!peerId && guests.length > 0 && (
        <div className="live-guests">
          {guests.map((g) => (
            <GuestTile key={g.uid} name={g.uid === user.uid ? 'انت' : g.name} mirror={g.uid === user.uid}
              track={g.uid === user.uid ? myCam : guestVideos[g.uid]}
              onTap={() => {
                if ((st.host || admin) && g.uid !== user.uid) { if (window.confirm(`تنزّل ${g.name} من اللايف؟`)) gAct('kick', g.uid, `⬇️ نزل ${g.name}`) }
                else if (g.uid === user.uid) { if (window.confirm('تنزل من اللايف؟')) gAct('leave', '', '⬇️ نزلت من اللايف') }
              }} />
          ))}
        </div>
      )}
      <div ref={audioBox} hidden />
      <div className="live-shade" />

      <header className="live-top">
        <button type="button" className="live-x" aria-label={rec?.host === user.uid && !ended ? label('إنهاء البث', 'End stream') : label('خروج', 'Leave')} disabled={ending}
          onClick={() => {
            if (rec?.host === user.uid && !ended) {
              if (window.confirm(label('تنهي البث لكل المشاهدين؟', 'End the stream for all viewers?'))) void stop()
            } else navigate('/live')
          }}>✕</button>
        {LIVE_PRO && hostAvatar && <img className="live-pro-host-avatar" src={hostAvatar} alt="" />}
        <div className="live-host"><b>{rec?.hostName || '...'}</b><small>{rec?.title}</small></div>
        <span className="live-badge">{LIVE_PRO ? 'LIVE' : '🔴 لايف'}</span>
        {LIVE_PRO && !ended && <button type="button" className="live-pro-clean-toggle" aria-pressed={clean} onClick={() => { if (!clean) gq.clear(); setClean(!clean) }}>{clean ? label('إظهار التفاعل', 'Show activity') : label('مشاهدة صافية', 'Clean view')}</button>}
        {LIVE_PRO && !st.host && !ended && st.status === 'on' && document.pictureInPictureEnabled && typeof HTMLVideoElement.prototype.requestPictureInPicture === 'function' && <button type="button" className="live-x" aria-label={label('نافذة عائمة', 'Picture-in-picture')} onClick={pictureInPicture}>▣</button>}
        {!st.host && !iGuest && !ended && st.status === 'on' && <button type="button" className="live-x live-q" aria-label={label('جودة الفيديو', 'Video quality')} onClick={cycleQuality}>{{ auto: 'A', high: 'HD', saver: 'SD' }[quality]}</button>}
        {LIVE_PRO && !ended && rec?.host && rec.host !== user.uid && <LiveFollow key={rec.host} uid={rec.host} label={label} showToast={showToast} />}
        {LIVE_PRO && !ended && (navigator.share || navigator.clipboard?.writeText) && <button type="button" className="live-x" aria-label={label('شارك رابط البث', 'Share live link')} onClick={shareLive}>↗</button>}
        {LIVE_PRO && !ended && rec?.host && <button type="button" className="live-x" aria-label={label('نادي المعجبين', 'Fan club')} onClick={() => setSheet('fan-club')}>✦</button>}
        {LIVE_PRO && !ended && (st.host || admin) && <button type="button" className="live-x" aria-label={label('إعدادات التعليقات', 'Chat settings')} onClick={() => { setModerating(null); setSheet('comment-tools') }}>⋯</button>}
        {LIVE_PRO && !ended && rec?.host && <button type="button" className="live-x" aria-label={label('مستويات اللايف', 'Live levels')} onClick={() => setSheet('live-levels')}>◇</button>}
        <EmoMuteBtn className="live-x" />
        <span className="live-views">👁 {ar(Math.max(st.viewers, rec?.viewers || 0))}</span>
        {!st.host && rec?.host && rec.host !== user.uid && <button type="button" className="live-x live-flag" aria-label="بلّغ عن اللايف" onClick={() => {
          if (!window.confirm('تبلّغ عن اللايف ده؟ (لو 3 بلّغوا بيتقفل)')) return
          reportLive(id).then((r) => showToast(r.ended ? '⛔ اللايف اتقفل بسبب البلاغات' : '🚩 وصل البلاغ، شكرًا')).catch((e) => showToast(e?.response?.message || 'حصلت مشكلة'))
        }}>🚩</button>}
      </header>

      {LIVE_PRO && !clean && !ended && rec?.supportGoal && <LiveGoal id={id} goal={rec.supportGoal} label={label} onReached={goalParty} />}
      <div className="live-pk">
        <PkBar pk={pk.cur} me={user.uid} royal={admin || st.host} showToast={showToast} act={livePkAct} onSupport={st.host ? undefined : (side) => {
          // في اللايف: الدعم لمضيف اللايف ده بس (الهدية بتروح لصاحب اللايف)
          const g = getQuickGift()
          const sideUid = side === 'A' ? pk.cur.a : pk.cur.b
          if (sideUid !== rec?.host) { showToast('👈 ادعمه من اللايف بتاعه'); return false }
          if (g.id === 'rose') { like(); return true }
          return sendGift(id, rec.host, g.id).then(() => true).catch((e) => { showToast(e?.response?.message || 'رصيدك مش مكفي 🪙'); return false })
        }} />
        {!pk.cur && <PkResult pk={pk.last} onRematch={st.host && pkCfg.liveOn && pk.last?.liveA ? () => {
          const L = pk.last
          livePkAct({ action: 'invite', live: id, to: L.liveA === id ? L.liveB : L.liveA, mins: L.mins }).then(() => showToast('🔁 بعتنا طلب جولة تانية، مستنيين يقبل')).catch((e) => showToast(e?.response?.message || 'حصلت مشكلة'))
        } : undefined} />}
      </div>
      {!frame && !ended && st.status !== 'error' && (st.status === 'connecting' || st.status === 'on') && (
        <div className="live-wait" role="status">
          {hostAvatar && <img className="live-wait-bg" src={hostAvatar} alt="" />}
          <span className="live-wait-ring">{hostAvatar ? <img src={hostAvatar} alt="" /> : <i>{(rec?.hostName || '؟').charAt(0)}</i>}</span>
          <b>{st.status === 'on' ? label('الصورة جاية…', 'Video starting…') : label('بيتصل باللايف…', 'Connecting…')}</b>
        </div>
      )}
      {LIVE_PRO && st.status === 'reconnecting' && !ended && <p className="live-msg" role="status">{label('بنرجّع الاتصال…', 'Reconnecting…')}</p>}
      {st.status === 'error' && <p className="live-msg">{st.err}</p>}
      {LIVE_PRO && !ended && ['off', 'error'].includes(st.status) && <button type="button" className="live-pro-retry" onClick={() => { setConnection(''); setSt((s) => ({ ...s, status: 'connecting', err: '' })); setAttempt((n) => n + 1) }}>{label('إعادة الاتصال', 'Reconnect')}</button>}
      {LIVE_PRO && st.host && !ended && ['poor', 'lost'].includes(connection) && <p className="live-pro-quality" role="status">{label('الاتصال ضعيف', 'Weak connection')}</p>}
      {ended && (
        <div className="live-end">
          <b>اللايف خلص 👋</b>
          {LIVE_PRO && rec?.host === user.uid && <LiveSummary id={id} label={label} />}
          <button type="button" className="btn-primary" onClick={() => navigate('/live')}>شوف لايفات تانية</button>
        </div>
      )}
      {micFix && <MicFix kind={micFix} onRetry={() => location.reload()} onClose={() => setMicFix(null)} />}
      {!st.canPlay && !st.host && !ended && <button type="button" className="v-unlock live-unlock" onClick={() => roomRef.current?.startAudio().then(() => setSt((s) => ({ ...s, canPlay: true })))}>🔊 دوس علشان تسمع</button>}

      {vote && !ended && (
        <div className="live-vote" role="status">
          <b>{vote.win ? label('🗳 الفلتر الكسبان', '🗳 Winning filter') : st.host ? label('🗳 المتفرجين بيختاروا فلترك…', '🗳 Viewers are voting…') : label('🗳 اختار فلتر المضيف', '🗳 Pick the host filter')}</b>
          <div>
            {vote.opts.map((o) => {
              const f = FILTERS.find((x) => x.id === o)
              return <button key={o} type="button" disabled={st.host || !!vote.mine || !!vote.win} className={vote.win === o || vote.mine === o ? 'on' : ''} onClick={() => castVote(o)}>
                <i>{f?.e || '✨'}</i>{f?.name || o}{st.host && <small>{vote.tally?.[o] || 0}</small>}</button>
            })}
          </div>
        </div>
      )}
      <div className="live-hearts" aria-hidden="true">{hearts.map((h) => <span key={h.id} style={{ left: `${h.x}%` }}>{h.e}</span>)}</div>
      {LIVE_PRO ? !ended && !clean && <LiveChatFeed key={id} id={id} own={user.uid} pinned={rec?.commentSettings?.pinned}
        onModerate={st.host || admin ? (row) => { setModerating(row); setSheet('comment-tools') } : undefined} />
        : <div className="live-comments">{comments.map((c) => <p key={c.id} className={c.mine ? 'mine' : ''}><b>{c.name}</b> {c.text}</p>)}</div>}

      {st.host && filtersOpen && !ended && GL && (
        <BeautyPanel beauty={beauty} setBeauty={setBeauty} fx={fx} setFx={setFx} onBgImage={pickBgImage} fxError={fxError} score={gameScore}
          voice={voice} setVoice={setVoice} onVote={vote ? undefined : startVote} cam={cam} zoom={zoom} setZoom={setZoom} torch={torch} setTorch={setTorch}
          filter={filter} strength={filterStrength} power={power} autoCycle={autoCycle} setAutoCycle={setAutoCycle}
          onLoad={(p) => { if (p.beauty) setBeauty(p.beauty); if (p.fx) setFx({ ...FX_DEFAULT, ...p.fx }); if (p.filter) pickFilter(p.filter); if (typeof p.strength === 'number') changeFilterStrength(p.strength) }} />
      )}
      {st.host && filtersOpen && !ended && (
        <div className="live-filters" role="listbox" aria-label="فلاتر الوش">
          {FILTERS.filter((f) => (LIVE_PRO || !f.pro) && (GL || !f.gl)).map((f) => (
            <button key={f.id} type="button" role="option" aria-selected={filter === f.id} className={`lf ${filter === f.id ? 'on' : ''}`} onClick={() => { setAutoCycle(false); pickFilter(f.id) }}>
              <span className={`lf-ic lf-${f.id}`}>{f.e}</span><small>{f.name}</small>
            </button>
          ))}
        </div>
      )}
      {LIVE_PRO && st.host && filtersOpen && !ended && filter !== 'none' && <div className="live-pro-filter-settings">
        <label>{label('شدة الفلتر', 'Filter intensity')} · {filterStrength}%
          <input type="range" min="0" max="100" value={filterStrength} onChange={(e) => changeFilterStrength(Number(e.target.value))} />
        </label>
        <button type="button" aria-pressed={compareNatural} onClick={compareFilter}>{compareNatural ? label('رجّع الفلتر للبث', 'Restore filter in stream') : label('اعرض البث طبيعي للمقارنة', 'Broadcast natural view to compare')}</button>
        <button type="button" onClick={() => { setCompareNatural(false); setFilterStrength(100); saveFilterStrength(100); updateFilterStrength(100, false) }}>{label('إعادة ضبط الشدة', 'Reset intensity')}</button>
      </div>}
      {!ended && (
        <footer className="live-bar">
          <form className="live-inp" onSubmit={(e) => { e.preventDefault(); say() }}>
            <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={150} disabled={LIVE_PRO && !!rec?.commentSettings?.closed && !st.host && !admin} placeholder={LIVE_PRO && rec?.commentSettings?.closed && !st.host && !admin ? label('التعليقات متوقفة', 'Comments disabled') : label('اكتب تعليق…', 'Write a comment…')} />
            <button type="submit" className={`v-send ${draft.trim() ? 'on' : ''}`} aria-label="ابعت" disabled={!draft.trim() || (LIVE_PRO && (commentBusy || (!!rec?.commentSettings?.closed && !st.host && !admin)))} onMouseDown={(e) => e.preventDefault()}>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M20 12H5m0 0 6-6m-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          </form>
          {st.host ? (
            <>
              <button type="button" className="live-btn" aria-label="المايك" onClick={toggleMic}>{st.mic ? '🎤' : '🔇'}</button>
              <button type="button" className={`live-btn ${filtersOpen ? 'live-btn-on' : ''}`} aria-label="فلاتر الوش" onClick={() => setFiltersOpen((x) => !x)}>✨</button>
              <button type="button" className="live-btn" aria-label="اقلب الكاميرا" onClick={flip}>🔄</button>
              <button type="button" className="live-btn live-btn-badge" aria-label="طلبات الطلوع" onClick={() => setSheet('guests')}>🙋{askList.length > 0 && <i>{ar(askList.length)}</i>}</button>
              {LIVE_PRO && typeof AudioContext === 'function' && <button type="button" className="live-btn" aria-label={label('موسيقى البث', 'Stream music')} disabled={st.status !== 'on'} onClick={() => setSheet('music')}>♫</button>}
              {LIVE_PRO && typeof navigator.mediaDevices?.getDisplayMedia === 'function' && <button type="button" className="live-btn" aria-pressed={screenShared} aria-label={screenShared ? label('إيقاف مشاركة الشاشة', 'Stop screen sharing') : label('مشاركة الشاشة', 'Share screen')} disabled={sharingBusy || st.status !== 'on'} onClick={toggleScreenShare}>▤</button>}
              {LIVE_PRO && <button type="button" className="live-btn" aria-label={label('هدف الدعم', 'Support goal')} onClick={() => setSheet('goal')}>◎</button>}
              {!pk.cur && pkCfg.liveOn && <button type="button" className="live-btn" aria-label="تحدي" onClick={() => setSheet('pk')}>⚔️</button>}
              <button type="button" className="live-btn live-stop" disabled={ending} onClick={() => (sureEnd ? stop() : setSureEnd(true))}>{sureEnd ? 'متأكد؟' : '⏹'}</button>
            </>
          ) : (
            <>
              {iGuest ? <>
                <button type="button" className="live-btn" aria-label="المايك" onClick={toggleMic}>{st.mic ? '🎤' : '🔇'}</button>
                <button type="button" className="live-btn live-stop" aria-label="انزل من اللايف" onClick={() => gAct('leave', '', '⬇️ نزلت من اللايف')}>⬇️</button>
              </> : !pk.cur && (
                <button type="button" className={`live-btn ${iAsked ? 'live-btn-on' : ''}`} aria-label={iAsked ? 'إلغاء طلب الطلوع' : 'اطلع لايف مع المضيف'}
                  onClick={() => (iAsked ? gAct('cancel', '', 'اتلغى طلبك') : LIVE_PRO ? setSheet('request-guest') : gAct('ask', '', '🙋 طلبك وصل للمضيف، استنى يوافق'))}>{iAsked ? '⏳' : '🙋'}</button>
              )}
              <button type="button" className="live-btn" aria-label="قلب" onClick={like}>❤️</button>
              <button type="button" className="live-btn" aria-label="هدية" onClick={() => setSheet('gift')}>🎁</button>
              <button type="button" className="live-btn" aria-label="بلّغ" onClick={() => setSheet('report')}>🚩</button>
            </>
          )}
          {admin && !st.host && <button type="button" className="live-btn live-stop" disabled={ending} onClick={() => (sureEnd ? stop() : setSureEnd(true))}>{sureEnd ? 'اقفله؟' : '⛔'}</button>}
        </footer>
      )}

      {LIVE_PRO && sheet === 'goal' && st.host && !ended && <LiveGoalEditor id={id} active={rec?.supportGoal} label={label} onClose={() => setSheet(null)} />}
      {LIVE_PRO && sheet === 'comment-tools' && !ended && (st.host || admin) && <LiveChatModeration id={id} row={moderating} settings={rec?.commentSettings} label={label} onClose={() => setSheet(null)} showToast={showToast} />}
      {LIVE_PRO && st.host && !ended && typeof AudioContext === 'function' && <LiveMusic key={`${id}:${attempt}`} room={roomRef.current} open={sheet === 'music'} label={label} onClose={() => setSheet(null)} />}
      {LIVE_PRO && sheet === 'request-guest' && !iGuest && !iAsked && <Sheet onClose={() => setSheet(null)}>
        <h2 className="sheet-title">{label('تطلب الانضمام بإيه؟', 'How do you want to join?')}</h2>
        <button type="button" className="btn-primary" onClick={() => { setSheet(null); gAct('ask', '', label('طلب المايك وصل للمضيف', 'Microphone request sent'), 'audio') }}>{label('مايك فقط', 'Microphone only')}</button>
        <button type="button" className="btn-primary" onClick={() => { setSheet(null); gAct('ask', '', label('طلب الكاميرا وصل للمضيف', 'Camera request sent'), 'video') }}>{label('مايك وكاميرا', 'Microphone and camera')}</button>
      </Sheet>}
      {LIVE_PRO && sheet === 'live-levels' && rec?.host && <LiveLevels key={rec.host} host={rec.host} label={label} onClose={() => setSheet(null)} />}
      {LIVE_PRO && sheet === 'fan-club' && rec?.host && <LiveFanClub key={rec.host} host={rec.host} own={rec.host === user.uid} label={label} onClose={() => setSheet(null)} />}
      {sheet === 'gift' && rec && (
        <GiftPanel room={id} fixedTo={{ uid: rec.host, name: rec.hostName }} anon onClose={() => setSheet(null)} showToast={showToast} />
      )}
      {sheet === 'pk' && (
        <Sheet onClose={() => setSheet(null)}>
          <span className="grabber" aria-hidden="true" />
          <h2 className="sheet-title">⚔️ تحدي لايف</h2>
          <p className="sheet-sub">اختار مضيف عنده لايف دلوقتي. لو قبل، الشاشة هتتقسم نصين والجمهورين يدعموكم بالهدايا والقلوب. آخر دقيقة الهدايا بالضعف 🔥، والخسران عليه عقاب 🎭</p>
          <button type="button" className="card my-room-cta" onClick={() => { livePkAct({ action: 'random', live: id, mins: pkCfg.liveMins.includes(5) ? 5 : pkCfg.liveMins[0] }).then(() => showToast('🎲 لقينالك منافس! مستنيين يقبل')).catch((e) => showToast(e?.response?.message || 'حصلت مشكلة')); setSheet(null) }}>🎲 دوّرلي على منافس (5 دقايق)</button>
          {(lives || []).filter((l) => l.id !== id).length === 0 && <p className="empty">مفيش لايف تاني شغال دلوقتي</p>}
          {(lives || []).filter((l) => l.id !== id).map((l) => (
            <div key={l.id} className="card admin-card">
              <div className="row-line"><b className="row-title">{l.hostName}</b><span className="row-time">👁 {ar(l.viewers || 0)}</span></div>
              <div className="mod-tools">
                {pkCfg.liveMins.map((m) => (
                  <button key={m} type="button" className="pill-btn pill-gold" onClick={() => { livePkAct({ action: 'invite', live: id, to: l.id, mins: m }).then(() => showToast(`⚔️ بعتنا التحدي لـ ${l.hostName}`)).catch((e) => showToast(e?.response?.message || 'حصلت مشكلة')); setSheet(null) }}>⚔️ {ar(m)} دقايق</button>
                ))}
              </div>
            </div>
          ))}
        </Sheet>
      )}
      {sheet === 'guests' && st.host && (
        <Sheet onClose={() => setSheet(null)}>
          <span className="grabber" aria-hidden="true" />
          <h2 className="sheet-title">🙋 الطلوع معاك في اللايف</h2>
          <p className="sheet-sub">تقدر تطلّع لحد 3 ضيوف معاك. بيظهروا في مربعات صغيرة جنبك، وصوتهم بيتسمع للكل. دوس على مربع أي ضيف علشان تنزّله.</p>
          {guests.length > 0 && <p className="vp-h">طالعين معاك ({ar(guests.length)}/3)</p>}
          {guests.map((g) => (
            <div key={g.uid} className="card admin-card"><div className="mod-tools"><b className="row-title" style={{ flex: 1 }}>{g.name}</b>
              <button type="button" className="pill-btn pill-danger" onClick={() => gAct('kick', g.uid, `⬇️ نزل ${g.name}`)}>نزّله</button></div></div>
          ))}
          <p className="vp-h">الطلبات ({ar(askList.length)})</p>
          {askList.length === 0 && <p className="empty">مفيش طلبات دلوقتي — المتفرجين يدوسوا 🙋 علشان يطلبوا</p>}
          {askList.map((a) => (
            <div key={a.uid} className="card admin-card"><div className="mod-tools"><b className="row-title" style={{ flex: 1 }}>{a.name}{LIVE_PRO && (a.mode === 'audio' ? ' 🎤' : ' 🎥')}</b>
              <button type="button" className="pill-btn pill-gold" disabled={guests.length >= 3} onClick={() => gAct('accept', a.uid, `🎉 ${a.name} طلع معاك`)}>✅ طلّعه</button>
              <button type="button" className="pill-btn" onClick={() => gAct('reject', a.uid)}>رفض</button></div></div>
          ))}
        </Sheet>
      )}
      {sheet === 'report' && rec && (
        <Sheet onClose={() => setSheet(null)}>
          <span className="grabber" aria-hidden="true" />
          <h2 className="sheet-title">🚩 بلّغ عن اللايف</h2>
          {REPORTS.map((r) => (
            <button key={r} type="button" className="menu-item" onClick={() => reportUser({ other: rec.host, otherName: rec.hostName, reason: `🔴 لايف: ${r}`, chatId: '' })
              .then(() => { showToast('شكرًا، الأدمن هيراجع اللايف'); setSheet(null) }).catch(() => showToast('حصلت مشكلة'))}>{r}</button>
          ))}
        </Sheet>
      )}
      <GiftFX cur={LIVE_PRO && clean ? null : gq.cur} onStart={gq.started} />
      {toast}
    </main>
  )
}
