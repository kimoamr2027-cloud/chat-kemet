// 📞 شاشة المكالمة: جاية (رد/رفض) — بترن — شغالة (كتم/إنهاء + الوقت + جودة الصوت)
// LiveKit بيتحمّل هنا بس ساعة المكالمة، فمابيأثرش على سرعة فتح التطبيق
import { useEffect, useRef, useState } from 'react'
import { Avatar } from './ui.jsx'
import { useUser } from '../dm.js'
import { colorIndex } from '../rooms.js'
import { ar } from '../utils.js'
import { useNativeVoice, nativeSpeaker, nativeSpeakerReady, nativeOutputsReady, nativeOutputs, nativeOutput, nativeFloatInfo, onNative } from '../native.js'
import { useVoiceSession } from '../voiceSession.jsx'
import { useCall, setCall, getCall, answerCall, endCall, remindLater, prepCall } from '../calls.js'
import FloatBar from './FloatBar.jsx'
import './call.css'

const OVER = { ended: 'المكالمة خلصت', declined: 'رفض المكالمة', missed: 'مردّش', canceled: 'المكالمة اتلغت', failed: 'المكالمة ماوصلتش', busy: 'مشغول' }
const mmss = (s) => ar(`${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`)

const Phone = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z" /></svg>
)
const Speaker = ({ on }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 9h4l5-4v14l-5-4H4z" />{on ? <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /> : <path d="M16.5 10l4 4M20.5 10l-4 4" />}
  </svg>
)
const Chat = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="M4 12a8 7 0 1 1 4 6l-4 2 1-4a7 7 0 0 1-1-4z" /></svg>
)
const Bell = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20a2 2 0 0 0 4 0" /></svg>
)

// 👉 اسحب للرد: الأخضر بيتسحب لحد آخر الشريط (يمنع الرد بالغلط وهو في الجيب)، والأحمر دوسة = رفض
function Slide({ onAnswer, onDecline, busy }) {
  const track = useRef(null)
  const [x, setX] = useState(0)
  const drag = useRef(null)
  const max = () => Math.max(40, (track.current?.clientWidth || 300) - 76)
  const down = (e) => {
    if (busy) return
    drag.current = { sx: e.clientX }
    const move = (ev) => { if (drag.current) setX(Math.min(max(), Math.max(0, drag.current.sx - ev.clientX))) }
    const up = (ev) => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up)
      const d = drag.current ? drag.current.sx - ev.clientX : 0
      drag.current = null
      if (d >= max() * 0.7) { setX(max()); onAnswer() } else setX(0)
    }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up)
  }
  const p = x / max()
  return (
    <div className="cs-slide-wrap">
      <div className="cs-slide" ref={track}>
        <button type="button" className="cs-knob cs-knob-grn" aria-label="رد (اسحب لليسار)" disabled={busy}
          style={{ transform: `translateX(${-x}px)`, transition: drag.current ? 'none' : undefined }}
          onPointerDown={down} onClick={(e) => { if (e.detail === 0) onAnswer() }}><Phone /></button>
        <div className="cs-hint" style={{ opacity: 1 - p }}>اسحب للرد<span className="cs-chev" aria-hidden="true">{[0, 1, 2, 3, 4].map((i) => <svg key={i} viewBox="0 0 10 16" style={{ animationDelay: `${(4 - i) * 0.12}s` }}><path d="M8 2 2 8l6 6" /></svg>)}</span></div>
        <button type="button" className="cs-knob cs-knob-red" aria-label="رفض" onClick={onDecline}><Phone /></button>
      </div>
      <div className="cs-slide-lb"><span>رد</span><span>رفض</span></div>
    </div>
  )
}

const Mic = ({ off }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" />{off && <path d="M4 4l16 16" />}
  </svg>
)

// جاية = رنة كيمت (public/sounds) + هزّاز، طالعة = «توت» هادية بالكود
function useTone(kind) {
  useEffect(() => {
    if (!kind) return undefined
    let ctx
    try { ctx = new (window.AudioContext || window.webkitAudioContext)() } catch { return undefined }
    const beep = (f, at, len, vol) => {
      const o = ctx.createOscillator(); const g = ctx.createGain()
      o.frequency.value = f; o.connect(g); g.connect(ctx.destination)
      const t = ctx.currentTime + at
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.02)
      g.gain.setValueAtTime(vol, t + len - 0.05); g.gain.linearRampToValueAtTime(0, t + len)
      o.start(t); o.stop(t + len + 0.02)
    }
    const once = () => {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {})
      if (kind === 'in') { beep(784, 0, 0.35, 0.16); beep(988, 0.4, 0.35, 0.16); beep(784, 0.9, 0.35, 0.16); beep(988, 1.3, 0.35, 0.16); navigator.vibrate?.([400, 200, 400]) }
      else beep(425, 0, 1, 0.07)
    }
    let t
    let ring
    let dead = false
    const start = () => { once(); t = setInterval(once, kind === 'in' ? 3000 : 4000) }
    if (kind === 'in') {
      // رنة كيمت الأصلية، ولو المتصفح منع التشغيل نرجع للنغمة القديمة
      ring = new Audio(`${import.meta.env.BASE_URL}sounds/kemet-ring.mp3`)
      ring.loop = true
      const buzz = () => navigator.vibrate?.([400, 200, 400, 1200])
      ring.play().then(() => { if (!dead) { buzz(); t = setInterval(buzz, 2200) } }).catch(() => { ring = null; if (!dead) start() })
    } else start()
    return () => { dead = true; clearInterval(t); if (ring) { ring.pause(); ring.src = '' } navigator.vibrate?.(0); ctx.close().catch(() => {}) }
  }, [kind])
}

// محرك الصوت (livekit-client) بيتحمّل مرة واحدة ويفضل جاهز
let lkP = null
const loadLk = () => (lkP ||= import('livekit-client').catch((e) => { lkP = null; throw e }))

export default function CallScreen() {
  const c = useCall()
  const person = useUser(c?.other)
  const voice = useVoiceSession()
  const roomRef = useRef(null)
  const box = useRef(null)
  const [muted, setMuted] = useState(false)
  const mutedRef = useRef(false)
  mutedRef.current = muted
  const [q, setQ] = useState('')
  const [note, setNote] = useState('')
  const [now, setNow] = useState(Date.now())
  const [busyBtn, setBusyBtn] = useState(false)
  const [linked, setLinked] = useState(false)
  const [talk, setTalk] = useState(false) // التاني بيتكلم دلوقتي
  const [net, setNet] = useState('ok')
  const lvl = useRef(0)
  const getLevel = useRef(() => (typeof lvl.current === 'function' ? lvl.current() : 0)).current
  const [spk, setSpk] = useState(false) // المكالمة بتبدأ على سماعة الودن زي التليفون
  const canSpk = nativeSpeakerReady()
  const over = c && OVER[c.status]
  const id = c?.id

  // خلصت: رسالة صغيرة وبعدين الشاشة تقفل
  useEffect(() => {
    if (!over) return undefined
    const t = setTimeout(() => { if (getCall()?.id === id) setCall(null) }, 1600)
    return () => clearTimeout(t)
  }, [over, id])

  // ⚡ بنحمّل محرك الصوت من أول ما المكالمة تبدأ ترن (بدل ما نستنى «رد»)
  const ringingNow = c?.status === 'ringing' || c?.status === 'dialing'
  useEffect(() => { if (ringingNow) loadLk().catch(() => {}) }, [ringingNow])
  // 🔊 لحد ما صوت التاني يوصل فعلاً بنكتب «بنوصّل الصوت» بدل العداد
  const [heard, setHeard] = useState(false)

  // ⚡ المتصل بيه: بيتصل بالسيرفر في السر وهو بيرن (من غير ما يسمع حاجة ولا المايك يفتح)
  // السيرفر مابيدّيلوش سماع ولا كلام غير لما يرد فعلاً — و«رد» بيبقى بس تشغيل الصوت والمايك
  const preWant = c?.dir === 'in' && c?.status === 'ringing' && !c?.token && !c?.noPre && !!id
  useEffect(() => {
    if (!preWant) return
    prepCall(id).then((r) => {
      if (r?.token) setCall((x) => (x && x.id === id && x.status === 'ringing' && !x.token ? { ...x, url: r.url, token: r.token, pre: true } : x))
    }).catch(() => { /* السيرفر القديم: بنتصل بعد «رد» زي الأول */ })
  }, [preWant]) // eslint-disable-line react-hooks/exhaustive-deps
  const liveRef = useRef(null) // تشغيل المايك (بعد الرد)
  const micRef = useRef(null)  // فتح المايك بدري (أول ما يدوس رد)

  // الصوت: أول ما يبقى معانا تصريح (المتصل على طول، والمتصل بيه وهو بيرن أو بعد ما يرد)
  const token = c?.token
  useEffect(() => {
    if (!token || !c?.url) return undefined
    let dead = false
    let room
    const pre = !!c.pre
    const exitVoice = () => { if (voice?.roomId) voice.exit() } // مايبقاش في غرفة صوتية ومكالمة في نفس الوقت
    if (!pre) exitVoice()
    ;(async () => {
      // ⚡ المايك بيفتح في نفس الوقت اللي بنتصل فيه بالسيرفر (مش بعده)
      let micP = null, published = false
      try {
        const lk = await loadLk()
        const { Room, RoomEvent, Track } = lk
        if (dead) return
        const startMic = () => (micP ||= lk.createLocalAudioTrack({ echoCancellation: true, noiseSuppression: true, autoGainControl: true }).catch(() => null))
        micRef.current = startMic
        if (!pre) startMic()
        room = new Room({ adaptiveStream: false, dynacast: false, audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
        roomRef.current = room
        room.on(RoomEvent.TrackSubscribed, (track) => {
          if (track.kind !== Track.Kind.Audio || !box.current) return
          const el = track.attach(); el.autoplay = true; box.current.appendChild(el)
          setHeard(true)
          el.play?.().catch(() => setNote('دوس على الشاشة علشان تسمع'))
        })
        room.on(RoomEvent.TrackUnsubscribed, (track) => track.detach().forEach((el) => el.remove()))
        room.on(RoomEvent.ConnectionQualityChanged, (quality, p) => { if (p?.isLocal) setQ(quality) })
        room.on(RoomEvent.ActiveSpeakersChanged, (sp) => setTalk(sp.some((p) => !p.isLocal)))
        room.on(RoomEvent.Reconnecting, () => setQ('lost'))
        room.on(RoomEvent.Reconnected, () => setQ('good'))
        room.on(RoomEvent.ParticipantDisconnected, () => { if (getCall()?.status === 'accepted') finish('ended') })
        room.on(RoomEvent.Disconnected, () => { if (!dead && getCall()?.status === 'accepted') finish('ended') })
        // المايك بيتنشر: المتصل على طول، والمتصل بيه بعد الرد ولما السيرفر يدّيله إذن الكلام
        const goLive = async () => {
          if (dead || published || !room) return
          if (pre && getCall()?.status !== 'accepted') return
          if (pre && !room.localParticipant.permissions?.canPublish) return
          published = true
          if (pre) exitVoice()
          const mic = await startMic()
          if (dead) { mic?.stop(); return }
          try {
            if (mic) await room.localParticipant.publishTrack(mic, { source: Track.Source.Microphone, dtx: true, red: true })
            else await room.localParticipant.setMicrophoneEnabled(true)
            if (mutedRef.current) await room.localParticipant.setMicrophoneEnabled(false)
          } catch { setNote('المايك مقفول — اسمح للمايك من إعدادات المتصفح') }
        }
        liveRef.current = goLive
        room.on(RoomEvent.ParticipantPermissionsChanged, (_prev, p) => { if (!p || p.isLocal !== false) goLive() })
        await room.connect(c.url, token)
        if (dead) { room.disconnect(); return }
        // مستوى صوت التاني (للحلقات اللي في الشريط العائم)
        lvl.current = () => { let m = 0; room.remoteParticipants.forEach((p) => { m = Math.max(m, p.audioLevel || 0) }); return Math.min(1, m * 2.2) }
        setLinked(true)
        await goLive()
      } catch {
        micP?.then((m) => m?.stop())
        if (dead) return
        // الاتصال السري فشل وهو لسه بيرن: مش مشكلة، هنتصل عادي بعد «رد»
        if (pre && getCall()?.status === 'ringing') setCall((x) => (x && x.id === id ? { ...x, token: null, url: null, pre: false, noPre: true } : x))
        else finish('failed')
      }
    })()
    return () => {
      dead = true
      if (room) Promise.resolve(room.disconnect()).catch(() => {})
      if (box.current) box.current.innerHTML = ''
      roomRef.current = null
      liveRef.current = null
      micRef.current = null
      setLinked(false)
      setHeard(false)
    }
  }, [token]) // eslint-disable-line react-hooks/exhaustive-deps

  // 🔊 السبيكر/سماعة الودن (تطبيق أندرويد): بنعيدها بعد ثانية لأن المتصفح ممكن يغيّرها أول ما المايك يشتغل
  const talking = linked && c?.status === 'accepted' && canSpk
  useEffect(() => {
    if (!talking) return undefined
    nativeSpeaker(spk ? 'on' : 'off')
    const t = setTimeout(() => nativeSpeaker(spk ? 'on' : 'off'), 1200)
    return () => clearTimeout(t)
  }, [talking, spk])
  useEffect(() => {
    if (!talking) return undefined
    return () => nativeSpeaker('reset') // المكالمة خلصت: الصوت يرجع زي ما كان (للغرف)
  }, [talking])

  // الوقت + المهلة: بترن ٤٥ ثانية بالكتير
  const status = c?.status
  useEffect(() => {
    if (status === 'accepted') { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }
    if (status !== 'ringing') return undefined
    const left = (c.ringMs || 45000) - (Date.now() - (c.created || Date.now()))
    const t = setTimeout(() => {
      if (getCall()?.id !== id || getCall()?.status !== 'ringing') return
      if (c.dir === 'out') finish('missed')
      else setCall(null)
    }, Math.max(1000, left))
    return () => clearTimeout(t)
  }, [status, id]) // eslint-disable-line react-hooks/exhaustive-deps

  function finish(st) {
    const cur = getCall()
    if (!cur || OVER[cur.status]) return
    if (cur.id) endCall(cur.id)
    setCall({ ...cur, status: st })
  }

  const accept = async () => {
    setBusyBtn(true)
    micRef.current?.() // ⚡ المايك يبدأ يفتح مع الرد
    try {
      const r = await answerCall(id, true)
      // لو كنا متصلين في السر وهو بيرن: نفس الاتصال بيكمّل (من غير ما نتصل تاني)
      setCall((x) => (x && x.id === id ? { ...x, status: 'accepted', ...(x.pre && x.token ? {} : { url: r.url, token: r.token, pre: false }), answeredAt: Date.now() } : x))
    } catch { setCall((x) => (x && x.id === id ? { ...x, status: 'missed' } : x)) }
    setBusyBtn(false)
  }
  useEffect(() => { if (status === 'accepted') liveRef.current?.() }, [status])
  // «رد» من إشعار الموبايل
  const auto = !!(c?.autoAnswer && c.dir === 'in' && status === 'ringing')
  useEffect(() => { if (auto) accept() }, [auto]) // eslint-disable-line react-hooks/exhaustive-deps
  const decline = () => { answerCall(id, false).catch(() => {}); setCall(null) }
  // 💬 رسالة: نرفض ونفتح الشات معاه — ⏰ تذكير: نرفض ونفكّرك بعد ١٠ دقايق
  const sendMsg = () => { const o = c.other; decline(); window.location.hash = `#/dm/${o}` }
  const remind = () => { remindLater(c.other, c.otherName || person?.name || ''); decline() }
  const toggleMute = () => {
    const r = roomRef.current
    const next = !muted
    setMuted(next)
    r?.localParticipant.setMicrophoneEnabled(!next).catch(() => {})
  }

  // تطبيق أندرويد: الصوت يفضل شغال لو قفلت الشاشة أو خرجت من التطبيق، وأزرار في الإشعار
  useNativeVoice({
    roomId: status === 'accepted' || (status === 'ringing' && c?.dir === 'out') ? `call-${id}` : null,
    title: `📞 مكالمة مع ${c?.otherName || ''}`,
    connected: linked,
    mic: !muted, canTalk: true,
    setMic: (on) => { if (on === muted) toggleMute(); return Promise.resolve() },
    exit: () => finish('ended'),
  })

  useTone(status === 'ringing' ? c.dir : null)

  // 🫧 تصغير: المكالمة نفسها مابتتقفلش ولا بتتوصل من الأول، الشاشة بس بتبقى شريط صغير
  const live = status === 'accepted' || (status === 'ringing' && c?.dir === 'out') || status === 'dialing'
  const min = !!(c?.min && live)
  const setMin = (m) => setCall((x) => (x && x.id === id ? { ...x, min: m } : x))
  // رجعت لصفحة تانية (زرار الرجوع أو لينك) وانت في المكالمة: تتصغر لوحدها
  useEffect(() => {
    if (!live) return undefined
    const onNav = () => setCall((x) => (x && x.id === id && !x.min ? { ...x, min: true } : x))
    window.addEventListener('hashchange', onNav)
    return () => window.removeEventListener('hashchange', onNav)
  }, [live, id])
  useEffect(() => { setNet(q === 'lost' ? 'lost' : q === 'poor' ? 'poor' : 'ok') }, [q])
  // 🎧 فيه أكتر من سماعة (بلوتوث/سلك)؟ ساعتها زرار «الصوت» بدل السبيكر
  const [outsN, setOutsN] = useState(0)
  useEffect(() => {
    if (status !== 'accepted' || !nativeOutputsReady()) return undefined
    const count = () => setOutsN(nativeOutputs().filter((o) => o.kind !== 'earpiece' && o.kind !== 'speaker').length)
    count()
    return onNative(({ action }) => { if (action === 'outputs') count() })
  }, [status])
  // 🫧 الشريط فوق التطبيقات التانية (تطبيق أندرويد): الاسم والصورة ووقت بداية المكالمة
  const fName = c?.otherName || person?.name || ''
  const fAv = person?.avatar || ''
  useEffect(() => {
    if (status !== 'accepted' || !c?.answeredAt) return
    nativeFloatInfo({ kind: 'call', name: fName, avatar: fAv, since: c.answeredAt })
  }, [status, c?.answeredAt, fName, fAv])

  if (!c) return null
  const name = c.otherName || person?.name || ''
  const incoming = c.dir === 'in' && status === 'ringing'
  const sub = over ? OVER[status]
    : status === 'dialing' ? 'بنتصل...'
      : status === 'ringing' ? (c.dir === 'in' ? '📞 مكالمة صوتية من شات كيمت…' : 'بيرن...')
        : ''
  const secs = c.answeredAt ? Math.max(0, Math.floor((now - c.answeredAt) / 1000)) : 0
  const audio = <div ref={box} className="call-audio" aria-hidden="true" />
  // عنصر الصوت لازم يفضل هو هو في الشكلين (شريط/شاشة) — لو اتشال الصوت بيقف
  if (min && !over) {
    return (
      <>
        {audio}
        <FloatBar kind="call" faces={[{ uid: c.other, name, speaking: talk }]} title={name}
          sub={status === 'accepted' && !heard ? '🔊 بنوصّل الصوت...' : status === 'accepted' ? (q === 'lost' ? '📶 النت قطع — بنحاول نوصّل...' : q === 'poor' ? `📶 النت ضعيف · ${mmss(secs)}` : mmss(secs)) : sub}
          mic={status === 'accepted' ? { on: !muted, can: true, set: (on) => { if (on === muted) toggleMute() } } : null}
          end={{ label: status === 'accepted' ? 'إنهاء' : 'إلغاء', run: () => finish(status === 'accepted' ? 'ended' : 'canceled') }}
          open={() => setMin(false)} net={net} level={getLevel}
          speaker={canSpk && status === 'accepted' ? { on: spk, set: setSpk } : null}
          outputs={status === 'accepted' && outsN > 0 ? { list: nativeOutputs, pick: (o) => { nativeOutput(o.id); setSpk(o.kind === 'speaker') } } : null} />
      </>
    )
  }
  return (
    <>
    {audio}
    <div className={`call-screen ${status === 'ringing' || status === 'dialing' ? 'call-ringing' : ''}`} role="dialog" aria-label={`مكالمة مع ${name}`}
      onClick={() => { if (note === 'دوس على الشاشة علشان تسمع') { box.current?.querySelectorAll('audio').forEach((a) => a.play().catch(() => {})); setNote('') } }}>
      {live && !over && (
        <button type="button" className="call-min" aria-label="صغّر المكالمة" onClick={(e) => { e.stopPropagation(); setMin(true) }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7" /></svg>
        </button>
      )}
      <div className="cs-card">
        <div className="cs-top"><Phone />{incoming ? 'مكالمة واردة...' : status === 'accepted' && !over ? 'مكالمة صوتية' : over ? 'المكالمة' : 'مكالمة صادرة...'}</div>
        <div className="call-av"><Avatar text={name.charAt(0) || '؟'} c={colorIndex(c.other)} size={132} round src={person?.avatar} uid={c.other} /></div>
        <div className="call-name">{name}</div>
        {status === 'accepted' && !over ? (
          <>
            <div className="call-time">{heard ? mmss(secs) : "🔊 بنوصّل الصوت..."}</div>
            <div className={`call-q ${q === 'poor' || q === 'lost' ? 'bad' : ''}`}>
              {q === 'lost' ? '● بنحاول نوصّل الصوت...' : q === 'poor' ? '● النت ضعيف' : '● الصوت واضح'}
            </div>
          </>
        ) : <div className="call-sub">{incoming ? 'مكالمة صوتية • شات كيمت' : sub}</div>}
        {note && <div className="call-sub">{note}</div>}
        {incoming && !over && (
          <div className="cs-pills">
            <button type="button" className="cs-pill" onClick={sendMsg}><Chat />رسالة</button>
            <button type="button" className="cs-pill" onClick={remind}><Bell />تذكير</button>
          </div>
        )}
        <svg className="cs-wave" viewBox="0 0 240 16" preserveAspectRatio="none" aria-hidden="true"><path d="M0 8 C30 8 40 8 60 8 S90 2 100 8 S115 14 125 8 S140 1 150 8 S170 8 240 8" /></svg>
      </div>

      {!over && (incoming ? (
        <Slide onAnswer={accept} onDecline={decline} busy={busyBtn} />
      ) : (
        <div className="call-acts">
          {status === 'accepted' && (
            <button type="button" className="call-b" aria-pressed={muted} onClick={toggleMute}>
              <span className={`call-c ${muted ? 'call-on' : 'call-dk'}`}><Mic off={muted} /></span>{muted ? 'مكتوم' : 'كتم'}
            </button>
          )}
          <button type="button" className="call-b" onClick={() => finish(status === 'accepted' ? 'ended' : 'canceled')}>
            <span className="call-c call-red"><Phone /></span>إنهاء
          </button>
          {status === 'accepted' && canSpk && (
            <button type="button" className="call-b" aria-pressed={spk} onClick={() => setSpk((v) => !v)}>
              <span className={`call-c ${spk ? 'call-on' : 'call-dk'}`}><Speaker on={spk} /></span>{spk ? 'السبيكر شغال' : 'السبيكر'}
            </button>
          )}
        </div>
      ))}
    </div>
    </>
  )
}
