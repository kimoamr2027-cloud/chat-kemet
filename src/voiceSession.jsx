// جلسة الغرفة الصوتية: الصوت (LiveKit) شغال من هنا للتطبيق كله
// علشان اللي قاعد على الكرسي يفضل المايك مفتوح وهو بيتنقّل في الشات (الألعاب، الخاص، البروفايل...)
// وبيخرج من الصوت بس لما يدوس «خروج» أو يدخل غرفة دردشة تانية
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from './auth.jsx'
import { joinVoice, voiceSay, voiceAct, useVoiceRoom, seatOf, REACTS, THROWS, songUrl, musicAct } from './voice.js'
import { tierOf, SUPPORT_TIERS } from './pk.js'
import { useAvatar } from './dm.js'
import { logDiag } from './diag.js'
import { isRoomSound, playRoomSound, prepareRoomSound, ROOM_SOUND_DELAY, setVoiceActive } from './sound.js'
import { useVoiceRoomAudio } from './voiceRoomAudio.js'
import { remoteTalkMeter } from './echoGate.js'
import { useNativeVoice, nativeApp, nativeCapture, nativeCaptureReady, nativeMediaBusy, onNative, nativeFloatInfo, nativeHeadphones } from './native.js'
import { emojiOf } from './emojis.jsx'

export const MIC_MODES = ['voice', 'music'] // «متوازن» اتشال: إلغاء الصدى على الموبايل بيشيل الأغنية برضه
// مستوى الأغنية اللي بيتبعت للغرفة في وضع الموسيقى (بعد الليميتر)
export const MUSIC_LEVELS = { low: 0.3, mid: 0.5, high: 0.8 }
// وضع الموسيقى: صوتك للغرفة بيوطى للنسبة دي لما حد تاني يتكلم، وأصوات الناس عندك بتوطى للنسبة التانية
// وضع الموسيقى لوحده (من غير زرار) — مقفول لحد ما نتأكد إنه مايقلبش المايك
const AUTO_MUSIC_MODE = false
const DUCK_OUT = 0.03 // 🔁 لما حد تاني يتكلم: اللي طالع منك يتقفل تقريباً (علشان صوته مايرجعلوش صدى)
const VOICES_IN_MUSIC = 0.55

// معالج صوت LiveKit: ضاغط بيقصّ القمم العالية + مستوى ثابت
function musicLevelProcessor(level) {
  let nodes = []
  const proc = {
    name: 'kemet-music-level',
    processedTrack: undefined,
    async init({ track, audioContext }) {
      const src = audioContext.createMediaStreamSource(new MediaStream([track]))
      const comp = audioContext.createDynamicsCompressor()
      comp.threshold.value = -26
      comp.knee.value = 10
      comp.ratio.value = 8
      comp.attack.value = 0.004
      comp.release.value = 0.25
      const gain = audioContext.createGain()
      gain.gain.value = level()
      // 🔇 لما حد تاني يتكلم: اللي طالع منك (الأغنية + صوته اللي المايك لقطه من سماعتك) يوطى
      const duck = audioContext.createGain()
      const dest = audioContext.createMediaStreamDestination()
      src.connect(comp).connect(gain).connect(duck).connect(dest)
      nodes = [src, comp, gain, duck]
      proc.gain = gain
      proc.duck = duck
      proc.ctx = audioContext
      if (proc.ducked) duck.gain.value = DUCK_OUT
      proc.processedTrack = dest.stream.getAudioTracks()[0]
    },
    async restart(opts) { await proc.destroy(); await proc.init(opts) },
    async destroy() {
      nodes.forEach((n) => { try { n.disconnect() } catch { /* خلاص */ } })
      nodes = []
      proc.processedTrack?.stop()
    },
    setLevel(v) { if (proc.gain) proc.gain.gain.value = v },
    setDuck(on) {
      if (proc.ducked === on) return
      proc.ducked = on
      if (proc.duck) proc.duck.gain.setTargetAtTime(on ? DUCK_OUT : 1, proc.ctx.currentTime, on ? 0.015 : 0.3)
    },
  }
  return proc
}

// الاتصال بالصوت (LiveKit) — بيتحمّل بس لما تدخل الغرفة
export function useLiveVoice(roomId, me, onSys) {
  const roomRef = useRef(null)
  const roomAudio = useVoiceRoomAudio(roomRef)
  const audioRef = useRef(roomAudio)
  audioRef.current = roomAudio
  const lastRoomSound = useRef(-Infinity)
  const lastSentRoomSound = useRef(-Infinity)
  const hearRoomSound = (id, uid) => {
    const settings = audioRef.current
    const now = performance.now()
    if (settings.roomMuted || settings.mutedMembers.has(uid) || now - lastRoomSound.current < ROOM_SOUND_DELAY) return
    lastRoomSound.current = now
    const active = roomRef.current
    void playRoomSound(id, () => roomRef.current === active &&
      !audioRef.current.roomMuted && !audioRef.current.mutedMembers.has(uid))
  }
  const audioBox = useRef(null)
  const [key, setKey] = useState(0)
  // 🔒 الرقم السري اللي العضو كتبه للغرفة المقفولة
  const pinRef = useRef('')
  // فرق ساعة الموبايل عن السيرفر (علشان الأغنية تشتغل عند الكل في نفس الثانية)
  const skewRef = useRef(0)
  // 🎤 العضو عايز المايك مفتوح ولا لأ (هو فتحه أو اتفتح لوحده لما قعد على الكرسي)
  // علشان لو الاتصال وقع (الشاشة قفلت، النت فصل) ورجع، المايك يرجع مفتوح لوحده زي ما كان
  const wantMic = useRef(false)
  const micOp = useRef(null)
  // 🎤 نوع المايك (العضو بيختاره، وبيتحفظ على جهازه):
  // voice = كلام (إلغاء صدى + كتم ضوضاء + تعلية تلقائية) — الافتراضي
  // balanced = متوازن: إلغاء الصدى شغال (علشان صوت الغرفة مايرجعش) بس من غير كتم ضوضاء/تعلية علشان الأغاني اللي شغالة على الموبايل متتقطعش
  // music = موسيقى: كل المعالجة مقفولة وجودة أعلى (أحسن مع سماعة أذن)
  // الأغاني بقت بتتشغّل من زرار «شغّل أغنية من موبايلك» (ملف بيتبث لوحده)، فالمايك دايمًا «كلام»:
  // إلغاء الصدى شغّال، ومفيش صدى. اللي كان مختار «موسيقى» قبل كده بيرجع «كلام».
  const readMode = () => { try { const m = localStorage.getItem('kemet.micMode'); if (m === 'music') localStorage.setItem('kemet.micMode', 'voice'); return m === 'voice' ? m : 'voice' } catch { return 'voice' } }
  const [micMode, setMicModeState] = useState(readMode)
  const micModeRef = useRef(micMode)
  const lastSpeechMode = useRef(micMode === 'music' ? 'voice' : micMode)
  const voiceDefaults = useRef(null)
  // 🔉 مستوى الأغنية في وضع الموسيقى: المايك من غير تعلية تلقائية بيلقط سماعة الموبايل عالية قوي
  // فبنعدّي الصوت على «ليميتر» (ضاغط) + مستوى يختاره العضو قبل ما يتبعت للغرفة
  const readLevel = () => { try { const l = localStorage.getItem('kemet.musicLevel'); return MUSIC_LEVELS[l] ? l : 'mid' } catch { return 'mid' } }
  const [musicLevel, setMusicLevelState] = useState(readLevel)
  const musicLevelRef = useRef(musicLevel)
  const levelCtx = useRef(null)
  const levelProc = useRef(null)
  const duckWant = useRef(false)
  const attachMusicLevel = async (track) => {
    if (!track || track.kind !== 'audio' || micModeRef.current !== 'music' || track.getProcessor?.()) return
    const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext
    if (!Ctx) return
    try {
      if (!levelCtx.current || levelCtx.current.state === 'closed') levelCtx.current = new Ctx()
      await levelCtx.current.resume().catch(() => {})
      track.setAudioContext(levelCtx.current)
      const proc = musicLevelProcessor(() => MUSIC_LEVELS[musicLevelRef.current])
      levelProc.current = proc
      proc.setDuck(duckWant.current)
      await track.setProcessor(proc)
    } catch (e) { logDiag('voice.musiclevel', e, { name: e?.name || '' }) }
  }
  const applyMicMode = (r) => {
    if (!r) return
    const m = micModeRef.current
    if (!voiceDefaults.current) voiceDefaults.current = { ...r.options.publishDefaults }
    const clean = m !== 'voice'
    r.options.audioCaptureDefaults = { ...r.options.audioCaptureDefaults, echoCancellation: m !== 'music', noiseSuppression: !clean, autoGainControl: !clean }
    r.options.publishDefaults = m === 'music'
      ? { ...voiceDefaults.current, audioPreset: { maxBitrate: 96000 }, dtx: false }
      : m === 'balanced' ? { ...voiceDefaults.current, audioPreset: { maxBitrate: 64000 }, dtx: false }
        : { ...voiceDefaults.current }
  }
  const lastRoom = useRef(roomId)
  if (lastRoom.current !== roomId) { lastRoom.current = roomId; pinRef.current = ''; wantMic.current = false }
  const [st, setSt] = useState({ status: 'connecting', speakers: new Set(), people: [], canPlay: true, canPublish: false, mic: false, royal: false, error: '' })
  // 🛡️ أقل صدى في وضع الموسيقى (لو «وطّي الأغنية لما حد يتكلم» شغّال)
  const othersTalking = [...st.speakers].some((id) => id !== me)
  const echoGuard = micMode === 'music' && roomAudio.duckOn
  // 🔁 وضع الموسيقى من غير سماعة: مانع الصدى دايماً شغال (حتى لو «وطّي الأغنية» مقفولة)
  const musicEcho = micMode === 'music'
  const localTalk = useRef(false)
  duckWant.current = musicEcho && (othersTalking || localTalk.current) && (roomAudio.duckOn || nativeHeadphones() !== true)
  useEffect(() => { levelProc.current?.setDuck(duckWant.current) }, [echoGuard, othersTalking, musicEcho])
  // 👂 بنسمع صوت الناس عندنا كل ٣٠ مللي ثانية (أسرع بكتير من إشارة السيرفر) علشان الصدى يتقفل من أول حرف
  useEffect(() => {
    if (!musicEcho) return undefined
    const meter = remoteTalkMeter()
    if (!meter) return undefined
    let last = -1e9
    const t = setInterval(() => {
      const r = roomRef.current
      if (!r) return
      const a = audioRef.current
      const tracks = []
      r.remoteParticipants.forEach((p) => {
        if (a.roomMuted || a.mutedMembers.has(p.identity)) return // مكتوم عندك = مش بيطلع من سماعتك
        p.audioTrackPublications.forEach((pub) => { if (pub.source === 'microphone' && pub.track && !pub.isMuted) tracks.push(pub.track.mediaStreamTrack) })
      })
      const now = performance.now()
      if (meter.level(tracks) > 0.01) last = now
      localTalk.current = now - last < 450
      const want = (othersTalking || localTalk.current) && (audioRef.current.duckOn || nativeHeadphones() !== true)
      if (want !== duckWant.current) { duckWant.current = want; levelProc.current?.setDuck(want) }
    }, 30)
    return () => { clearInterval(t); meter.close(); localTalk.current = false }
  }, [musicEcho, othersTalking]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { roomAudio.setVoiceDuck(echoGuard ? VOICES_IN_MUSIC : 1) }, [echoGuard]) // eslint-disable-line react-hooks/exhaustive-deps
  const [chat, setChat] = useState([])
  useEffect(() => { setChat([]); setFlies([]); setHits({}); setCoupleInvite(null) }, [roomId])
  const [flies, setFlies] = useState([])
  const flyRef = useRef(null) // بيفضل شغّال حتى لو الاتصال بيرجع (علشان الإيموشن يظهر على كرسيك)
  const [coupleInvite, setCoupleInvite] = useState(null)
  useEffect(() => {
    if (!coupleInvite) return
    const timer = setTimeout(() => setCoupleInvite(null), 30000)
    return () => clearTimeout(timer)
  }, [coupleInvite])
  // الورد والطماطم اللي اترمت على كل واحد (بتختفي بعد ثانيتين)
  const [hits, setHits] = useState({})
  const hitRef = useRef(null)
  hitRef.current = (uid, e) => {
    const id = Math.random().toString(36).slice(2)
    setHits((h) => ({ ...h, [uid]: [...(h[uid] || []).slice(-4), { id, e }] }))
    setTimeout(() => setHits((h) => ({ ...h, [uid]: (h[uid] || []).filter((x) => x.id !== id) })), 2200)
  }
  const sysRef = useRef(onSys)
  sysRef.current = onSys
  // 🔁 الصوت بيرجع يتوصّل لوحده (لما ترجع للشات، أو النت يرجع، أو الاتصال يقع) من غير «جرب تاني»
  const stRef = useRef(st)
  stRef.current = st
  const retries = useRef(0)
  const retryTimer = useRef(null)
  const micRecovery = useRef(null)
  // الاتصال رجع أو الصلاحية رجعت: لو كان المايك مفتوح قبلها يرجع يتفتح
  const restoreMic = (r, recoverCapture = false) => {
    if (!r || roomRef.current !== r || !wantMic.current || r.state !== 'connected') return
    const lp = r.localParticipant
    if (!lp.permissions?.canPublish || micRecovery.current === r) return
    const track = lp.getTrackPublication('microphone')?.audioTrack
    const capture = track?.mediaStreamTrack
    const restart = recoverCapture && lp.isMicrophoneEnabled &&
      (capture?.readyState === 'ended' || capture?.muted)
    if (lp.isMicrophoneEnabled && !restart) return
    micRecovery.current = r
    Promise.resolve()
      .then(() => {
        if (roomRef.current !== r || r.state !== 'connected' || !wantMic.current || !lp.permissions?.canPublish) return
        return restart ? track.restartTrack() : lp.setMicrophoneEnabled(true)
      })
      .then(async () => {
        if (roomRef.current === r && r.state === 'connected' && (!wantMic.current || !lp.permissions?.canPublish)) {
          await lp.setMicrophoneEnabled(false)
        }
      })
      .then(() => { if (roomRef.current === r) setSt((s) => ({ ...s, mic: lp.isMicrophoneEnabled })) })
      .catch((e) => {
        if (roomRef.current !== r || r.state !== 'connected') return
        if (e?.name === 'NotAllowedError') {
          wantMic.current = false
          setSt((s) => ({ ...s, mic: false, micDenied: true }))
        }
        logDiag('voice.micrestore', e, { name: e?.name || '', room: roomId })
      })
      .finally(() => { if (micRecovery.current === r) micRecovery.current = null })
  }
  const scheduleRetry = (ms) => {
    clearTimeout(retryTimer.current)
    if (!navigator.onLine || retries.current >= 6) return // بعد 6 مرات ورا بعض بنستنى العضو يرجع للشات أو يدوس «جرب تاني»
    retries.current += 1
    // 📱 جوه التطبيق بنرجع نتوصّل حتى لو انت في برنامج تاني (زي برنامج الأغاني) — الخدمة شغالة في الخلفية
    retryTimer.current = setTimeout(() => { if ((document.visibilityState === 'visible' || nativeApp()) && navigator.onLine) setKey((k) => k + 1) }, ms)
  }
  useEffect(() => {
    if (!roomId) return
    let captureTimer
    const back = () => {
      clearTimeout(captureTimer)
      if (document.visibilityState !== 'visible' || !navigator.onLine) return
      const s = stRef.current.status
      const r = roomRef.current
      if (['locked', 'banned', 'nortc', 'connecting'].includes(s)) return
      if (s === 'error' || s === 'off' || !r || r.state === 'disconnected') { retries.current = 0; clearTimeout(retryTimer.current); setKey((k) => k + 1); return }
      // الاتصال لسه شغال بس الموبايل قفل المايك وهو نايم: نرجّعه
      // نسيب فرصة للنظام يرجّع مسار الصوت بنفسه قبل ما نطلب مايك جديد.
      captureTimer = setTimeout(() => {
        if (document.visibilityState === 'visible') restoreMic(r, true)
      }, 1200)
    }
    document.addEventListener('visibilitychange', back)
    window.addEventListener('online', back)
    window.addEventListener('pageshow', back)
    return () => { document.removeEventListener('visibilitychange', back); window.removeEventListener('online', back); window.removeEventListener('pageshow', back); clearTimeout(retryTimer.current); clearTimeout(captureTimer) }
  }, [roomId])

  useEffect(() => {
    if (!roomId) { setSt((s) => ({ ...s, status: 'off', people: [], speakers: new Set(), mic: false, canPublish: false })); setChat([]); return }
    let dead = false
    let connectingRoom = null
    let joined = false
    // 📵 المتصفح ده قافل الاتصال الصوتي (WebRTC) خالص: مفيش فايدة نحاول، ونقول للعضو السبب الحقيقي
    if (typeof RTCPeerConnection === 'undefined') { logDiag('voice.nortc', 'RTCPeerConnection undefined'); setSt((s) => ({ ...s, status: 'nortc', error: '' })); return }
    setSt((s) => ({ ...s, status: 'connecting', error: '', people: [], speakers: new Set(), canPublish: false, mic: false, micDenied: false, royal: false, staff: false }))
    ;(async () => {
      try {
        const [{ Room, RoomEvent, Track }, j] = await Promise.all([import('livekit-client'), (async () => { const t0 = Date.now(); const r = await joinVoice(roomId, pinRef.current); if (r?.now) skewRef.current = r.now - (t0 + Date.now()) / 2; return r })()])
        if (dead) return
        if (j.room !== roomId) {
          logDiag('voice.roomMismatch', 'Unexpected voice room', { requested: roomId, received: j.room })
          setSt((s) => ({ ...s, status: 'error', error: 'مقدرناش نتأكد من الغرفة، جرب تاني' }))
          return
        }
        // صلاحيات المشرف من السيرفر على طول (حتى لو الصوت لسه بيتصل)
        setSt((s) => ({ ...s, royal: !!j.royal, staff: j.staff ?? !!j.royal }))
        const room = new Room({ adaptiveStream: true, dynacast: true, audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
        connectingRoom = room
        roomRef.current = room
        voiceDefaults.current = null
        applyMicMode(room)
        const refresh = () => {
          if (roomRef.current !== room) return
          const lp = room.localParticipant
          roomAudio.syncRemote()
          setSt((s) => ({
            ...s,
            people: [lp, ...room.remoteParticipants.values()].map((p) => ({ uid: p.identity, name: p.name || '' })),
            canPlay: room.canPlaybackAudio, canPublish: !!lp.permissions?.canPublish, mic: lp.isMicrophoneEnabled,
          }))
        }
        // ✨ تفاعل طاير: إيموجي عادي أو إيموشن كيمت متحرك (رقمه) ومعاه اسم اللي بعته
        // (uid = صاحب التفاعل: بيظهر على الكرسي بتاعه بس)
        const fly = (emoji, name, uid) => {
          const id = Math.random().toString(36).slice(2)
          const stk = typeof emoji === 'number'
          setFlies((f) => [...f.slice(stk ? -6 : -12), { id, uid: uid || '', emoji: stk ? null : emoji, s: stk ? emoji : null, name: name || '', x: 8 + Math.random() * (stk ? 60 : 70) }])
          const len = stk ? Math.min(8000, Math.max(3600, (emojiOf(emoji)?.dur || 0) * 1000 + 500)) : 2600
          setTimeout(() => setFlies((f) => f.filter((x) => x.id !== id)), len)
        }
        room
          .on(RoomEvent.ParticipantConnected, (p) => {
            refresh()
            // الداعم الدهبي والماسي: دخول مميز
            const t = tierOf(p.identity)
            sysRef.current?.(t >= 3 ? `${SUPPORT_TIERS[t].icon} ${SUPPORT_TIERS[t].name} ${p.name || ''} نوّر القاعة ✨` : `👋 ${p.name || 'حد'} دخل القاعة`, { join: p.name || '', uid: p.identity })
          })
          .on(RoomEvent.ParticipantDisconnected, refresh)
          .on(RoomEvent.ActiveSpeakersChanged, (sp) => {
            setSt((s) => ({ ...s, speakers: new Set(sp.map((p) => p.identity)) }))
            // 🎚 حد بيتكلم: الأغنية توطى عندي علشان الكلام يبقى أعلى منها (اللي بيبث الأغنية نفسه مش بيتحسب: صوته بيوطّي الأغنية عنده قبل ما تتبعت)
            roomAudio.setDucked(sp.some((p) => !p.isLocal && ![...p.audioTrackPublications.values()].some((pub) => pub.source === 'screen_share_audio')))
          })
          .on(RoomEvent.TrackSubscribed, (track, publication, participant) => {
            if (track.kind !== Track.Kind.Audio) return
            audioBox.current?.appendChild(track.attach())
            roomAudio.applyVolume(track, publication, participant.identity)
            roomAudio.syncRemote()
          })
          .on(RoomEvent.TrackUnsubscribed, (track) => track.detach().forEach((el) => el.remove()))
          .on(RoomEvent.TrackPublished, refresh)
          .on(RoomEvent.TrackUnpublished, refresh)
          .on(RoomEvent.AudioPlaybackStatusChanged, refresh)
          .on(RoomEvent.LocalTrackPublished, (publication) => {
            refresh()
            if (publication.source === Track.Source.Microphone) attachMusicLevel(publication.track)
          })
          .on(RoomEvent.LocalTrackUnpublished, refresh)
          .on(RoomEvent.TrackMuted, refresh)
          .on(RoomEvent.TrackUnmuted, refresh)
          .on(RoomEvent.ParticipantPermissionsChanged, (_, p) => {
            if (p && p !== room.localParticipant) return
            if (!room.localParticipant.permissions?.canPublish) {
              roomAudio.stopShare()
              room.localParticipant.setMicrophoneEnabled(false).catch(() => {})
            }
            else restoreMic(room)
            refresh()
          })
          .on(RoomEvent.DataReceived, (payload, p) => {
            if (dead || roomRef.current !== room) return
            try {
              const d = JSON.parse(new TextDecoder().decode(payload))
              if (d.t === 'room-sound') {
                if (p?.identity && p.permissions?.canPublish && isRoomSound(d.effect)) hearRoomSound(d.effect, p.identity)
                return
              }
              if (d.t === 'phone-song') {
                if (p?.permissions?.canPublish) roomAudio.onSongData(p, d)
                return
              }
              if (d.t === 'couple-mic' && p?.identity && d.to === me) {
                setCoupleInvite({ roomId, from: p.identity })
              }
              // 🛡 الشات بيتقبل من السيرفر بس (مفيش participant)، علشان محدش يبعت كلام من غير ما يعدي على الفلتر
              if (d.t === 'chat' && !p && d.srv === 1 && typeof d.text === 'string' && typeof d.uid === 'string' && d.uid !== me) setChat((c) => [...c.slice(-40), { id: Math.random(), at: Date.now(), name: String(d.name || '').slice(0, 30), uid: d.uid, text: d.text.slice(0, 200), s: Number.isInteger(d.s) && d.s >= 100 && d.s < 100000 ? d.s : null }])
              if (d.t === 'react' && REACTS.includes(d.e)) fly(d.e, p?.name, p?.identity)
              if (d.t === 'react' && Number.isInteger(d.s) && d.s >= 100 && d.s < 100000) fly(d.s, p?.name, p?.identity)
              if (d.t === 'throw' && THROWS[d.e] && typeof d.to === 'string') {
                hitRef.current?.(d.to, d.e)
                sysRef.current?.(`${d.e} ${p?.name || 'حد'} رمى ${THROWS[d.e]} على ${String(d.toName || '').slice(0, 30)}`)
              }
            } catch {}
          })
          .on(RoomEvent.Reconnecting, () => setSt((s) => ({ ...s, status: 'reconnecting' })))
          .on(RoomEvent.Reconnected, () => { setSt((s) => ({ ...s, status: 'on' })); refresh(); restoreMic(room) })
          .on(RoomEvent.Disconnected, () => {
            if (dead || !joined || roomRef.current !== room) return
            roomAudio.stopShare()
            setSt((s) => ({ ...s, status: 'off' }))
            // الاتصال وقع (الموبايل نام، أو النت فصل): نرجع نتوصّل لوحدنا
            scheduleRetry(1500)
          })
        room.fly = fly
        flyRef.current = fly
        await room.connect(j.url, j.token, retries.current ? { websocketTimeout: 25000, peerConnectionTimeout: 25000 } : {})
        joined = true
        if (dead) { room.disconnect(); return }
        setSt((s) => ({ ...s, status: 'on', royal: !!j.royal, staff: j.staff ?? !!j.royal }))
        retries.current = 0
        refresh()
        restoreMic(room)
      } catch (e) {
        if (dead) return
        if (connectingRoom && roomRef.current === connectingRoom) {
          roomRef.current = null
          roomAudio.syncRemote()
          Promise.resolve(connectingRoom.disconnect()).catch(() => {})
        }
        if (e?.status === 423) { setSt((s) => ({ ...s, status: 'locked', error: pinRef.current ? (e?.response?.message || 'الرقم السري غلط') : '' })); return }
        // ⛔ صاحب الروم مانعه: مفيش إعادة
        if (e?.status === 403 && e?.response?.code === 'banned') { setSt((s) => ({ ...s, status: 'banned', error: e?.response?.message || 'صاحب الروم مانعك من الدخول ⛔' })); return }
        logDiag('voice.join', e, { status: e?.status, room: roomId })
        // المتصفح مش بيدعم الصوت أصلًا: مفيش فايدة نعيد
        const unsupported = /not.*supported|doesn't seem to be supported/i.test(String(e?.message || ''))
        if (unsupported) { setSt((s) => ({ ...s, status: 'nortc', error: '' })); return }
        if (!unsupported && retries.current < 6) {
          // نعيد لوحدنا (ونسيب رسالة «بيرجع يتصل») قبل ما نقول للعضو إن فيه مشكلة
          setSt((s) => ({ ...s, status: 'reconnecting', error: '' }))
          scheduleRetry(Math.min(8000, 1500 * (retries.current + 1)))
          return
        }
        setSt((s) => ({ ...s, status: 'error', error: e?.status === 503 ? 'الصوت لسه بيتجهّز على السيرفر، جرب كمان شوية' : 'مقدرناش نوصل للغرفة الصوتية، اتأكد من النت وجرب تاني' }))
      }
    })()
    return () => {
      dead = true
      const r = roomRef.current
      roomAudio.stopShare()
      roomRef.current = null
      roomAudio.syncRemote()
      if (r) Promise.resolve(r.disconnect()).catch((e) => logDiag('voice.disconnect', e, { room: roomId }))
      if (audioBox.current) audioBox.current.innerHTML = ''
    }
  }, [roomId, key])

  const room = () => roomRef.current
  const changeMicMode = async (mode) => {
    if (!MIC_MODES.includes(mode)) return
    if (micOp.current) await micOp.current.catch(() => {})
    micModeRef.current = mode
    if (mode !== 'music') lastSpeechMode.current = mode
    setMicModeState(mode)
    try { localStorage.setItem('kemet.micMode', mode) } catch { /* مش مهم */ }
    const r = room()
    if (!r) return
    applyMicMode(r)
    const lp = r.localParticipant
    const pub = lp.getTrackPublication('microphone')
    if (!pub?.track) return
    const wasOn = !pub.isMuted
    await lp.unpublishTrack(pub.track, true)
    if (wasOn && wantMic.current && room() === r && lp.permissions?.canPublish) {
      await lp.setMicrophoneEnabled(true)
      setSt((s) => ({ ...s, mic: lp.isMicrophoneEnabled }))
    } else setSt((s) => ({ ...s, mic: false }))
  }
  const send = (obj) => { try { return room()?.localParticipant.publishData(new TextEncoder().encode(JSON.stringify(obj)), { reliable: true }).catch(() => {}) } catch { /* النت فاصل: مانوقفش اللي بعده */ } }
  return {
    st, chat, flies, hits, audioBox, skewRef, roomAudio,
    // 🔊 مستوى صوت اللي بيتكلم دلوقتي (٠ → ١) للحلقات اللي في الشريط العائم
    speakLevel: () => {
      const r = roomRef.current
      if (!r) return 0
      let m = 0
      for (const p of r.activeSpeakers || []) m = Math.max(m, p.audioLevel || 0)
      return Math.min(1, m * 2.2)
    },
    // بيقفل تراك المايك الحالي ويفتحه تاني بالإعدادات الجديدة (لو كان مفتوح)
    micMode,
    musicMode: micMode === 'music',
    musicLevel,
    setMusicLevel: (level) => {
      if (!MUSIC_LEVELS[level]) return
      musicLevelRef.current = level
      setMusicLevelState(level)
      try { localStorage.setItem('kemet.musicLevel', level) } catch { /* مش مهم */ }
      levelProc.current?.setLevel(MUSIC_LEVELS[level])
    },
    // بيقفل تراك المايك الحالي ويفتحه تاني بالإعدادات الجديدة (لو كان مفتوح)
    setMicMode: (mode) => changeMicMode(mode),
    setMusicMode: (on) => changeMicMode(on ? 'music' : lastSpeechMode.current),
    coupleInvite: coupleInvite?.roomId === roomId ? coupleInvite : null,
    dismissCoupleInvite: () => setCoupleInvite(null),
    inviteCouple: async (to) => {
      const active = room()
      if (active?.state !== 'connected' || !active.remoteParticipants.has(to)) throw new Error('شريكك مش متصل بالغرفة دلوقتي')
      await active.localParticipant.publishData(new TextEncoder().encode(JSON.stringify({ t: 'couple-mic', to })), {
        reliable: true,
        destinationIdentities: [to],
      })
    },
    reconnect: () => { clearTimeout(retryTimer.current); retries.current = 0; setKey((k) => k + 1) },
    unlock: (pin) => { pinRef.current = pin; setKey((k) => k + 1) },
    startAudio: () => {
      prepareRoomSound()
      return room()?.startAudio().then(() => setSt((s) => ({ ...s, canPlay: true }))).catch(() => {})
    },
    playEffect: async (effect) => {
      const active = room()
      if (!isRoomSound(effect) || active?.state !== 'connected' || !active.localParticipant.permissions?.canPublish) {
        throw new Error('اقعد على مايك واتأكد إنك متصل بالغرفة')
      }
      const now = performance.now()
      if (now - lastSentRoomSound.current < ROOM_SOUND_DELAY) return false
      lastSentRoomSound.current = now
      prepareRoomSound()
      await active.localParticipant.publishData(new TextEncoder().encode(JSON.stringify({ t: 'room-sound', effect })), { reliable: false })
      if (room() === active) hearRoomSound(effect, me)
      return true
    },
    // 🎤 لمسة واحدة في المرة: لو المايك لسه بيفتح/بيقفل، اللمسات الزيادة بتستنى نفس العملية
    // (كانت اللمسات السريعة بتبعت فتح/قفل/قفل ورا بعض والموبايل يفشل يمسك المايك)
    setMic: (on) => {
      if (micOp.current) return micOp.current
      wantMic.current = !!on
      const r = room()
      if (!r) return Promise.resolve()
      const op = r.localParticipant.setMicrophoneEnabled(on)
        .then(() => setSt((s) => ({ ...s, mic: on, micDenied: false })), (e) => { if (on) wantMic.current = false; throw e })
        .finally(() => { if (micOp.current === op) micOp.current = null })
      micOp.current = op
      return op
    },
    micBusy: () => !!micOp.current,
    // 🛡 الشات بيعدي على السيرفر (الفلتر + الحظر + قفل الشات) وبعدين يتبعت للكل. بيرجّع promise علشان الشاشة تعرض سبب الرفض
    say: (text) => voiceSay(roomId, { text }).then((r) => { setChat((c) => [...c.slice(-40), { id: Math.random(), at: Date.now(), name: 'انت', uid: me, text: r?.text || text, mine: true }]) }),
    // إيموشن كيمت كرسالة في الشات (للي مش قاعد على كرسي) — النسخ القديمة بتشوف ✨
    // الإيموشن بيظهر ويشتغل عندك على طول (من غير مايستنى رد السيرفر)، ولو السيرفر رفضه بيتشال
    saySticker: (sid) => {
      const id = Math.random()
      setChat((c) => [...c.slice(-40), { id, at: Date.now(), name: 'انت', uid: me, text: '', s: sid, mine: true }])
      return voiceSay(roomId, { s: sid }).catch((er) => { setChat((c) => c.filter((x) => x.id !== id)); throw er })
    },
    react: (e) => { (room()?.fly || flyRef.current)?.(e, 'انت', me); send(typeof e === 'number' ? { t: 'react', s: e } : { t: 'react', e }) },
    throwAt: (to, toName, e) => { send({ t: 'throw', e, to, toName }); hitRef.current?.(to, e); sysRef.current?.(`${e} انت رميت ${THROWS[e]} على ${toName}`) },
  }
}


const Ctx = createContext(null)
export const useVoiceSession = () => useContext(Ctx)

export function VoiceProvider({ children }) {
  const { user } = useAuth()
  const [roomId, setRoomId] = useState(null)
  const [sys, setSys] = useState([])
  const lk = useLiveVoice(user ? roomId : null, user?.uid, (text, x) => setSys((s) => [...s.slice(-3), { id: Math.random(), at: Date.now(), text, ...(x || {}) }]))
  // وانت في الغرفة الصوتية: أصوات الشات (الإشعارات والدوسات) بتسكت علشان صوت الغرفة يفضل واضح
  useEffect(() => { setVoiceActive(!!roomId); return () => setVoiceActive(false) }, [roomId])
  const music = useRoomMusic(lk.st.status === 'locked' ? null : roomId, lk)
  const primeMusic = music.prime
  useEffect(() => {
    const onRoomLink = (event) => {
      if (!event.isTrusted || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null
      if (!link || link.origin !== window.location.origin || !/^#\/voice\/[^/]+/.test(link.hash)) return
      primeMusic()
      prepareRoomSound()
    }
    document.addEventListener('click', onRoomLink, true)
    return () => document.removeEventListener('click', onRoomLink, true)
  }, [primeMusic])
  useMicGuard(user ? roomId : null, user?.uid, lk)
  useNativeRoom(user ? roomId : null, user?.uid, lk, () => exit())
  const { pathname } = useLocation()
  const cur = useRef(null)
  cur.current = roomId
  const exit = () => {
    const r = cur.current
    if (r) voiceAct(r, 'leave').catch(() => {})
    lk.roomAudio.setRoomMuted(false)
    setRoomId(null); setSys([])
  }
  const enter = (id) => {
    const r = cur.current
    if (r === id) return
    if (r) voiceAct(r, 'leave').catch(() => {})
    lk.roomAudio.setRoomMuted(false)
    setSys([]); setRoomId(id)
  }
  // دخل غرفة دردشة تانية: يخرج من الصوت
  useEffect(() => { if (cur.current && /^\/rooms\/[^/]+/.test(pathname)) exit() }, [pathname]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Ctx.Provider value={{ roomId, lk, sys, enter, exit, music }}>
      {children}
      <div ref={lk.audioBox} className="v-audio" aria-hidden="true" />
      {roomId && lk.st.status !== 'locked' && !pathname.startsWith('/voice/') && <VoiceMiniBar roomId={roomId} lk={lk} exit={exit} me={user?.uid} />}
    </Ctx.Provider>
  )
}

// 📱 تطبيق أندرويد: إشعار «إنت في غرفة صوتية» + الصوت يفضل شغال في الخلفية + أزرار الإشعار والمكالمات
function useNativeRoom(roomId, me, lk, exit) {
  const v = useVoiceRoom(roomId)
  const ready = !!roomId && !!v && v.id === roomId
  const seated = ready && !!seatOf(v, me)
  useNativeVoice({
    roomId,
    title: ready ? (v.name || v.title || '') : '',
    connected: lk.st.status === 'on' || lk.st.status === 'reconnecting',
    mic: !!lk.st.mic,
    canTalk: seated && !v?.muted?.[me],
    setMic: lk.setMic,
    exit,
  })
  // 🫧 الشريط فوق التطبيقات التانية: اسم الغرفة + من إمتى انت فيها
  const joined = useRef({ id: '', at: 0 })
  const roomName = ready ? (v.name || v.title || '') : ''
  const onAir = lk.st.status === 'on'
  useEffect(() => {
    if (!roomId || !onAir) return
    if (joined.current.id !== roomId) joined.current = { id: roomId, at: Date.now() }
    nativeFloatInfo({ kind: 'room', name: roomName || 'غرفة صوتية', avatar: '', since: joined.current.at })
  }, [roomId, onAir, roomName])
  // 🎵 تطبيق أندرويد: لما تشغّل «انقل صوت موبايلك» أندرويد بيسألك مرة واحدة لحد ما تخرج من الغرفة
  const ra = lk.roomAudio
  const canShare = seated && !!lk.st.canPublish && lk.st.status === 'on'
  const live = useRef({})
  live.current = { canShare, ra, setMusicMode: lk.setMusicMode, musicMode: lk.musicMode }
  useEffect(() => {
    if (!nativeCaptureReady()) return
    if (!canShare && ra.deviceOn) ra.stopDevice()
  }, [canShare, roomId]) // eslint-disable-line react-hooks/exhaustive-deps
  // 🎧 تطبيق بيمنع سحب صوته: بنعرض رسالة بس (من غير مانقفل منع الصدى)
  const autoMusic = useRef(false)
  const endAutoMusic = () => {
    if (!autoMusic.current) return
    autoMusic.current = false
    live.current.ra.setAutoMusic(false)
  }
  // 🎵 وضع الموسيقى لوحده: أول ما تشغّل أغنية من أي برنامج (والمايك هو اللي بينقلها)، ويرجع للكلام لما تقف
  const otherMusic = useRef(false)
  const autoMode = useRef(false)
  const syncAutoMode = () => {
    const c = live.current
    const capturing = c.ra.deviceOn && !autoMusic.current // نقل الصوت من جوه الموبايل شغّال: مش محتاجين المايك
    const want = otherMusic.current && c.canShare && !capturing && !c.ra.autoBlocked() && !(c.ra.player && !c.ra.player.paused)
    if (want && !autoMode.current && !c.musicMode) {
      autoMode.current = true
      c.ra.setMusicAuto(true)
      c.setMusicMode(true).catch(() => {})
    } else if (!want && autoMode.current) {
      autoMode.current = false
      c.ra.setMusicAuto(false)
      if (c.musicMode) c.setMusicMode(false).catch(() => {})
    }
  }
  // العضو قفل وضع الموسيقى بإيده وهو تلقائي: نسيبه لحد ما الأغنية تقف
  useEffect(() => { if (!lk.musicMode && autoMode.current) { autoMode.current = false; ra.setMusicAuto(false); ra.blockAuto(true) } }, [lk.musicMode]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!canShare) endAutoMusic(); syncAutoMode() }, [canShare, ra.deviceOn, !!(ra.player && !ra.player.paused)]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!nativeApp()) return undefined
    const off = onNative(({ action, state }) => {
      if (action !== 'othermusic') return
      // ⛔ متوقف مؤقتًا: تبديل الوضع لوحده كان بيقفل المايك ويفتحه كل شوية (وصل لفصل الصوت)
      if (!AUTO_MUSIC_MODE) return
      otherMusic.current = state === 'on'
      if (!otherMusic.current) live.current.ra.blockAuto(false)
      syncAutoMode()
    })
    try { window.KemetAndroid.otherMusic?.() } catch { /* نسخة قديمة */ }
    return off
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!nativeCaptureReady()) return undefined
    return onNative(({ action, state }) => {
      if (action !== 'capture') return
      const c = live.current
      if (state === 'on') {
        if (!c.canShare) { nativeCapture(false); return }
        c.ra.shareDevice().then((ok) => { if (ok === false) nativeCapture(false) })
          .catch((e) => { logDiag('native.capture', e); nativeCapture(false) })
      } else if (state === 'stopped') { endAutoMusic(); c.ra.stopDevice() }
      else if (state === 'blocked') {
        if (!c.canShare || autoMusic.current || (c.ra.player && !c.ra.player.paused)) return
        // 🛡️ مابنقفلش منع الصدى: بنقول بس إن التطبيق ده مابيسمحش بنقل صوته
        autoMusic.current = true
        c.ra.setAutoMusic(true)
        syncAutoMode()
      } else if (state === 'clear') { endAutoMusic(); syncAutoMode() }
      else if (state === 'error') logDiag('native.capture', new Error('capture error'))
    })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
}

// 🔇 اتنزّلت من الكرسي أو اتكتمت: المايك يتقفل (وانت جوه الغرفة أو برّاها)
// بنستنى بيانات الغرفة توصل الأول: قبلها مانعرفش انت قاعد ولا لأ، فمانقفلش المايك على الفاضي
function useMicGuard(roomId, me, lk) {
  const v = useVoiceRoom(roomId)
  const ready = !!roomId && !!v && v.id === roomId
  const leftSeat = ready && !seatOf(v, me)
  const off = ready && (leftSeat || !!v.muted?.[me])
  const setMic = useRef(lk.setMic)
  const stopShare = useRef(lk.roomAudio.stopShare)
  setMic.current = lk.setMic
  stopShare.current = lk.roomAudio.stopShare
  useEffect(() => { if (off) setMic.current(false).catch(() => {}) }, [off])
  useEffect(() => { if (leftSeat) stopShare.current() }, [leftSeat])
}

// 🎵 الأغنية الشغالة في الغرفة: كل موبايل بيشغّلها من نفس الثانية (حسب ساعة السيرفر)
// عيّنة صامتة قصيرة لتفعيل نفس عنصر الصوت من ضغطة دخول الغرفة.
const ROOM_AUDIO_PRIMER = 'data:audio/wav;base64,UklGRjgAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YRQAAACAgICAgICAgICAgICAgICAgICAgA=='
function useRoomMusic(roomId, lk) {
  const v = useVoiceRoom(roomId, true)
  const m = roomId ? v?.music : null
  const audio = useRef(null)
  const prime = useCallback(() => {
    const player = audio.current
    if (!player || player.dataset.song || player.getAttribute('src') === ROOM_AUDIO_PRIMER) return
    player.src = ROOM_AUDIO_PRIMER
    player.play().catch(() => {
      if (player.getAttribute('src') === ROOM_AUDIO_PRIMER) player.removeAttribute('src')
    })
  }, [])
  const { roomMuted } = lk.roomAudio
  useEffect(() => {
    if (audio.current) audio.current.muted = roomMuted
  }, [roomMuted])
  const [blocked, setBlocked] = useState(false)
  const [mediaError, setMediaError] = useState('')
  const retryPlayback = useRef(null)
  const [muted, setMutedS] = useState(() => { try { return localStorage.getItem('kemet-music-muted') === '1' } catch { return false } })
  const [vol, setVolS] = useState(() => { try { return Number(localStorage.getItem('kemet-music-vol') || 0.6) } catch { return 0.6 } })
  const setMuted = (x) => { setMutedS(x); try { localStorage.setItem('kemet-music-muted', x ? '1' : '0') } catch { /* مش مهم */ } }
  const setVol = (x) => { setVolS(x); if (audio.current) audio.current.volume = x; try { localStorage.setItem('kemet-music-vol', String(x)) } catch { /* مش مهم */ } }
  useEffect(() => { lk.roomAudio.setVolume('music', muted ? 0 : vol) }, [muted, vol]) // eslint-disable-line react-hooks/exhaustive-deps
  const royal = lk.st.royal || lk.st.staff
  const royalRef = useRef(royal)
  royalRef.current = royal
  useEffect(() => {
    let a = audio.current
    if (!a) {
      a = new Audio(); a.preload = 'auto'; a.muted = roomMuted; audio.current = a
      // التطبيق لازم يعرف إن الصوت ده مننا (مش أغنية من تطبيق تاني)
      const busy = () => nativeMediaBusy('room-music', !a.paused && !!a.dataset.song)
      a.addEventListener('playing', busy)
      a.addEventListener('pause', busy)
      a.addEventListener('ended', busy)
    }
    a.volume = vol
    setBlocked(false)
    setMediaError('')
    if (!m || !m.playing || muted) {
      a.pause()
      if (!m) { a.removeAttribute('src'); delete a.dataset.song }
      return
    }
    let active = true
    let pendingPlay = false
    let needsGesture = false
    let failed = false
    let timer = null
    let nextTimer = null
    const reportFailure = () => {
      if (!active || a.error?.code === 1) return
      failed = true
      setBlocked(false)
      setMediaError(a.error?.code === 3 || a.error?.code === 4
        ? 'صيغة الأغنية مش شغالة على جهازك'
        : 'مقدرناش نحمّل الأغنية')
    }
    const play = () => {
      if (pendingPlay || failed || needsGesture || !a.paused) return
      pendingPlay = true
      a.play().then(() => {
        if (active) setBlocked(false)
      }).catch((error) => {
        if (!active || error?.name === 'AbortError') return
        if (error?.name === 'NotAllowedError') {
          needsGesture = true
          setBlocked(true)
        } else reportFailure()
      }).finally(() => { pendingPlay = false })
    }
    const ended = () => {
      if (nextTimer !== null || !royalRef.current) return
      nextTimer = setTimeout(() => musicAct(roomId, 'next', { from: m.song }).catch(() => {}), Math.random() * 1500)
    }
    const sync = () => {
      if (failed) return
      const pos = (Date.now() + (lk.skewRef.current || 0) - m.at) / 1000
      if (pos < 0) { a.pause(); clearTimeout(timer); timer = setTimeout(sync, -pos * 1000); return }
      const dur = a.duration || m.dur || 0
      if (dur && pos > dur + 1) { a.pause(); ended(); return }
      if (Math.abs((a.currentTime || 0) - pos) > 1.5) { try { a.currentTime = pos } catch { /* الملف لسه بيحمّل */ } }
      play()
    }
    a.onloadedmetadata = sync
    a.onended = ended
    a.onerror = reportFailure
    if (a.dataset.song !== m.song) { a.src = songUrl(m); a.dataset.song = m.song }
    else if (a.error) reportFailure()
    retryPlayback.current = () => {
      if (failed) {
        failed = false
        setMediaError('')
        a.load()
      }
      needsGesture = false
      sync()
    }
    sync()
    const iv = setInterval(sync, 4000)
    return () => {
      active = false
      retryPlayback.current = null
      clearInterval(iv)
      clearTimeout(timer)
      clearTimeout(nextTimer)
      a.onended = null
      a.onloadedmetadata = null
      a.onerror = null
    }
  }, [roomId, m?.song, m?.at, m?.playing, muted]) // eslint-disable-line react-hooks/exhaustive-deps
  // خرج من الغرفة خالص
  useEffect(() => () => { audio.current?.pause() }, [])
  return {
    now: m, muted, setMuted, vol, setVol, blocked, mediaError, prime,
    unlock: () => retryPlayback.current?.(),
  }
}

// 🫧 الغرفة الصوتية وانت برّاها: دايرة صغيرة بصورة الغرفة (بتتسحب، والمايك والخروج عليها)
const BUBBLE_KEY = 'kemet-vbubble'
function VoiceMiniBar({ roomId, lk, exit, me }) {
  const navigate = useNavigate()
  const v = useVoiceRoom(roomId)
  const ownerAvatar = useAvatar(v?.owner || null)
  const seated = !!seatOf(v, me)
  const { st } = lk
  const cover = v?.cover || ownerAvatar || ''
  const state = st.status === 'error' ? 'err' : st.status !== 'on' ? 'wait' : seated && st.mic ? 'mic' : seated ? 'seat' : 'listen'
  const label = state === 'err' ? 'الصوت مش متصل — دوس ترجع' : state === 'wait' ? 'بيتصل...' : state === 'mic' ? 'المايك مفتوح — بيسمعوك' : state === 'seat' ? 'المايك مقفول' : 'بتسمع'
  // المكان: محفوظ (يمين/شمال + الارتفاع)
  const [pos, setPos] = useState(() => { try { return JSON.parse(localStorage.getItem(BUBBLE_KEY)) || { side: 'left', y: 0.68 } } catch { return { side: 'left', y: 0.68 } } })
  const [drag, setDrag] = useState(null) // { x, y } أثناء السحب
  const moved = useRef(false)
  const start = useRef(null)
  // الاسم والحالة بيظهروا شوية جنب الفقاعة لما تظهر أو المايك يتغير
  const [tip, setTip] = useState(true)
  useEffect(() => { setTip(true); const t = setTimeout(() => setTip(false), 3500); return () => clearTimeout(t) }, [state, roomId])
  const clampY = (y) => Math.min(window.innerHeight - 170, Math.max(80, y))
  const onDown = (e) => { start.current = { x: e.clientX, y: e.clientY }; moved.current = false; e.currentTarget.setPointerCapture?.(e.pointerId) }
  const onMove = (e) => {
    if (!start.current) return
    if (!moved.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) < 8) return
    moved.current = true
    setDrag({ x: e.clientX, y: clampY(e.clientY) })
  }
  const onUp = (e) => {
    if (!start.current) return
    start.current = null
    if (!moved.current) return
    const np = { side: e.clientX < window.innerWidth / 2 ? 'left' : 'right', y: clampY(e.clientY) / window.innerHeight }
    setPos(np); setDrag(null)
    try { localStorage.setItem(BUBBLE_KEY, JSON.stringify(np)) } catch { /* مش مهم */ }
  }
  const S = 66
  const style = drag
    ? { left: drag.x - S / 2, top: drag.y - S / 2, transition: 'none' }
    : { [pos.side]: 12, top: clampY(pos.y * window.innerHeight) - S / 2 }
  return (
    <div className={`vbub vbub-s-${state} ${drag ? 'drag' : ''} vbub-${pos.side}`} style={style} role="region" aria-label={`الغرفة الصوتية: ${v?.name || ''} — ${label}`}>
      <button type="button" className="vbub-face" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        onClick={() => { if (!moved.current) navigate(`/voice/${roomId}`) }} aria-label="ارجع للغرفة">
        {cover ? <img src={cover} alt="" draggable="false" /> : <span>{v?.owner ? '🎉' : '👑'}</span>}
      </button>
      {seated && st.canPublish && st.status === 'on' && (
        <button type="button" className={`vbub-mic ${st.mic ? 'on' : ''}`} aria-label={st.mic ? 'اقفل المايك' : 'افتح المايك'} onClick={() => lk.setMic(!st.mic).catch(() => {})}>{st.mic ? '🎤' : '🔇'}</button>
      )}
      <button type="button" className="vbub-x" aria-label="خروج من الغرفة الصوتية" onClick={exit}>✕</button>
      {tip && !drag && <span className="vbub-tip"><b>{v?.name || 'الملوك القدماء'}</b>{label}</span>}
    </div>
  )
}
