import { useRef, useState } from 'react'
import { Track } from 'livekit-client'
import { nativeCapture, nativeMediaBusy, nativeHeadphones } from './native.js'
import { songGateProcessor, SONG_GATE, rmsOf } from './echoGate.js'
import { duckPref, rememberSong, saveDuckPref } from './songPrefs.js'

// 🎚 الكلام أعلى من الأغنية: أول ما حد يتكلم الأغنية توطى للنسبة دي، وترجع لما يسكت
const DUCK = 0.3
// 🔊 صوت الأغنية للغرفة: ١٠٠٪ = الصوت العادي، و٢٠٠٪ = أعلى ٤ مرات (للموبايلات اللي صوت الأغنية فيها واطي)
const BASE_GAIN = 0.6
export const songGain = (v) => (v <= 1 ? BASE_GAIN * v : BASE_GAIN * v * v)

const sharedSource = 'screen_share_audio'
export const supportsRoomAudioShare = () => typeof navigator !== 'undefined'
  && typeof navigator.mediaDevices?.getDisplayMedia === 'function'
  && !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
  && !(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

// بيستقبل صوت أغاني الموبايل من التطبيق حتت صغيرة ويشغّلها بالراحة (بيستنى ١٥٠ مللي ثانية علشان مايتقطعش)
const PCM_WORKLET = `
class KemetPcm extends AudioWorkletProcessor {
  constructor() {
    super()
    this.buf = new Float32Array(48000 * 2)
    this.r = 0; this.w = 0; this.n = 0; this.ready = false
    this.port.onmessage = (e) => {
      const d = e.data
      for (let i = 0; i < d.length; i++) {
        if (this.n === this.buf.length) { this.r = (this.r + 1) % this.buf.length; this.n-- }
        this.buf[this.w] = d[i]; this.w = (this.w + 1) % this.buf.length; this.n++
      }
    }
  }
  process(inputs, outputs) {
    const out = outputs[0][0]
    if (!this.ready && this.n >= 7200) this.ready = true
    for (let i = 0; i < out.length; i++) {
      if (this.ready && this.n > 0) { out[i] = this.buf[this.r]; this.r = (this.r + 1) % this.buf.length; this.n-- }
      else { out[i] = 0; this.ready = false }
    }
    return true
  }
}
registerProcessor('kemet-pcm', KemetPcm)
`

const audioContextType = () => globalThis.AudioContext || globalThis.webkitAudioContext

export function supportsRoomAudioFile() {
  if (typeof navigator === 'undefined') return false
  // شغال على الكمبيوتر والموبايل (أندرويد وآيفون) طالما المتصفح فيه WebAudio
  const context = audioContextType()
  return !!(context?.prototype.createMediaElementSource && context.prototype.createMediaStreamDestination && globalThis.URL?.createObjectURL)
}

export function useVoiceRoomAudio(roomRef) {
  const capture = useRef(null) // مشاركة صوت تبويب/جهاز الكمبيوتر
  const bus = useRef(null) // 🎵 قناة أغاني موبايلك للغرفة: المشغّل + أغاني التطبيقات التانية بيتخلطوا في صوت واحد
  const busStarting = useRef(null)
  const dev = useRef(null)
  const ply = useRef(null)
  const [sharing, setSharing] = useState(false)
  const [deviceOn, setDeviceOn] = useState(false)
  const [autoMusic, setAutoMusic] = useState(false) // تطبيق بيمنع سحب صوته من جوه الموبايل
  const [musicAuto, setMusicAuto] = useState(false) // «وضع الموسيقى» اشتغل لوحده علشان فيه أغنية شغالة
  const autoBlockedRef = useRef(false)
  const blockAuto = (on) => { autoBlockedRef.current = !!on }
  const autoBlocked = () => autoBlockedRef.current
  const [player, setPlayer] = useState(null)
  const [roomSongs, setRoomSongs] = useState(() => new Map())
  const [fileVolume, setFileVolumeState] = useState(1) // من 0 لـ 2 (0٪ → 200٪)
  const fileVolumeRef = useRef(1)
  const [duckOn, setDuckOnState] = useState(duckPref)
  const duckOnRef = useRef(duckOn)
  const [modes, setModes] = useState({ shuffle: false, repeat: 'off' }) // عشوائي/تكرار حتى قبل ما الأغاني تبدأ
  const modesRef = useRef(modes)
  const ducked = useRef(false)
  const [startingShare, setStartingShare] = useState(false)
  const [remoteSharing, setRemoteSharing] = useState(false)
  const [mutedMembers, setMutedMembers] = useState(() => new Set())
  const mutedMembersRef = useRef(mutedMembers)
  const [voiceVolume, setVoiceVolume] = useState(1)
  const [roomMuted, setRoomMutedState] = useState(false)
  const roomMutedRef = useRef(false)
  const elementMuteBeforeRoomMute = useRef(new WeakMap())
  const volumes = useRef({ voice: 1, music: 0.6 })
  const voiceDuck = useRef(1) // وضع الموسيقى: أصوات الناس عندك أوطى شوية علشان المايك مايلقطهاش

  const busy = () => !!(capture.current || bus.current || busStarting.current)
  const syncSharing = () => setSharing(!!(capture.current || bus.current))

  function stopDisplay() {
    const active = capture.current
    if (!active) return
    capture.current = null
    active.stream?.getTracks().forEach((track) => track.stop())
    if (active.audio && active.room.localParticipant.audioTrackPublications.size) {
      active.room.localParticipant.unpublishTrack(active.audio).catch(() => {})
    }
  }

  function closeBus() {
    const b = bus.current
    bus.current = null
    busStarting.current = null
    if (!b) return
    clearInterval(b.duckTimer)
    clearInterval(b.announceTimer)
    dropGate(b.room)
    announce(b, { off: true })
    if (b.published) b.room.localParticipant.unpublishTrack(b.audio).catch(() => {})
    b.audio?.stop()
    b.context?.close().catch(() => {})
  }

  function stopDevice() {
    const d = dev.current
    dev.current = null
    if (d) {
      if (window.__kemetPcm === d.onPcm) window.__kemetPcm = null
      try { d.node?.disconnect() } catch { /* خلاص */ }
      nativeCapture(false)
    }
    setDeviceOn(false)
    if (!ply.current) closeBus()
    syncSharing()
  }

  function stopPlayer() {
    const p = ply.current
    ply.current = null
    if (p) {
      p.dead = true
      p.el.pause()
      p.el.removeAttribute('src')
      p.el.load()
      if (p.url) URL.revokeObjectURL(p.url)
      try { p.source.disconnect() } catch { /* خلاص */ }
      nativeMediaBusy('phone-player', false)
    }
    setPlayer(null)
    if (!dev.current) closeBus()
    else announceNow()
    syncSharing()
  }

  function stopShare() {
    stopDisplay()
    const hadDevice = !!dev.current
    stopPlayer()
    if (hadDevice) stopDevice()
    closeBus()
    setStartingShare(false)
    syncSharing()
  }

  async function share() {
    const room = roomRef.current
    if (!supportsRoomAudioShare() || !room || room.state !== 'connected' || !room.localParticipant.permissions?.canPublish) {
      throw new Error('لازم تكون على كرسي متاح ومتصل بالروم')
    }
    if (busy()) return
    const active = { room }
    capture.current = active
    setStartingShare(true)
    try {
      active.stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        selfBrowserSurface: 'exclude',
        systemAudio: 'include',
      })
      if (capture.current !== active || roomRef.current !== room || room.state !== 'connected'
          || !room.localParticipant.permissions?.canPublish) {
        active.stream.getTracks().forEach((track) => track.stop())
        if (capture.current === active) stopShare()
        return
      }
      const [audio] = active.stream.getAudioTracks()
      if (!audio) throw new Error('المصدر مفيهوش صوت. اختار تبويب الأغاني وفعّل مشاركة الصوت، أو اختار صوت النظام لو متاح')
      active.audio = audio
      active.stream.getTracks().forEach((track) => track.addEventListener('ended', () => {
        if (capture.current === active) stopShare()
      }, { once: true }))
      await room.localParticipant.publishTrack(audio, { source: sharedSource, name: 'kemet-room-music', dtx: false })
      if (capture.current !== active || audio.readyState === 'ended') {
        await room.localParticipant.unpublishTrack(audio).catch(() => {})
        if (capture.current === active) stopShare()
        return
      }
      setStartingShare(false)
      setSharing(true)
    } catch (error) {
      if (capture.current === active) stopShare()
      setStartingShare(false)
      throw error
    }
  }

  // بنفتح قناة الأغاني مرة واحدة (صوت واحد بيتبعت للغرفة) وأي مصدر بيتوصّل بيها
  async function openBus() {
    if (bus.current) return bus.current
    if (busStarting.current) return busStarting.current
    const room = roomRef.current
    if (!room || room.state !== 'connected' || !room.localParticipant.permissions?.canPublish) {
      throw new Error('لازم تكون على كرسي متاح ومتصل بالروم')
    }
    if (capture.current) throw new Error('وقّف مشاركة صوت الكمبيوتر الأول')
    const b = { room }
    const starting = (async () => {
      b.context = new (audioContextType())({ sampleRate: 48000 })
      const destination = b.context.createMediaStreamDestination()
      b.audio = destination.stream.getAudioTracks()[0]
      if (!b.audio) throw new Error('المتصفح مش قادر يبث الأغاني')
      b.sendGain = b.context.createGain()
      b.sendGain.gain.value = songGain(fileVolumeRef.current)
      // 🧱 حماية: لما الصوت يتعلّى فوق ١٠٠٪ مايتشوّهش (بيتقفل على السقف بالراحة)
      b.limiter = b.context.createDynamicsCompressor()
      b.limiter.threshold.value = -3
      b.limiter.knee.value = 0
      b.limiter.ratio.value = 20
      b.limiter.attack.value = 0.003
      b.limiter.release.value = 0.15
      b.meter = b.context.createAnalyser()
      b.meter.fftSize = 1024
      b.meterBuf = new Float32Array(b.meter.fftSize)
      // 🔁 مستوى الأغنية زي ما بتطلع من السماعة (قبل التوطية) — لبوابة المايك
      b.ref = b.context.createAnalyser()
      b.ref.fftSize = 512
      b.refBuf = new Float32Array(b.ref.fftSize)
      b.sendGain.connect(b.limiter)
      b.limiter.connect(destination)
      b.limiter.connect(b.meter)
      await b.context.resume().catch(() => {})
      duckWhileTalking(b)
      // 🎼 جودة أعلى للأغاني (٩٦ كيلوبت) بدل جودة الكلام
      await room.localParticipant.publishTrack(b.audio, { source: sharedSource, name: 'kemet-room-music', dtx: false, red: false, audioPreset: { maxBitrate: 96000 } })
      b.published = true
      if (busStarting.current !== starting || roomRef.current !== room || room.state !== 'connected') {
        throw new Error('الاتصال اتغيّر')
      }
      bus.current = b
      busStarting.current = null
      b.announceTimer = setInterval(() => announce(b), 15000)
      syncSharing()
      return b
    })()
    busStarting.current = starting
    try { return await starting } catch (error) {
      if (busStarting.current === starting) busStarting.current = null
      clearInterval(b.duckTimer)
      if (b.published) room.localParticipant.unpublishTrack(b.audio).catch(() => {})
      b.audio?.stop()
      b.context?.close().catch(() => {})
      throw error
    }
  }

  // 📣 الكل يشوف اسم الأغنية اللي بتتشغّل (شريط الأغنية في الغرفة)
  function songInfo() {
    const p = ply.current
    if (p) {
      const item = p.queue[p.order[p.pos]]
      return { title: item?.title || 'أغنية', artist: item?.artist || '', paused: p.el.paused }
    }
    return { off: true } // أغاني البرامج التانية: مش عارفين اسمها، والقناة ممكن تبقى ساكتة
  }
  function announce(b, info = songInfo()) {
    try {
      b.room.localParticipant.publishData(new TextEncoder().encode(JSON.stringify({ t: 'phone-song', ...info })), { reliable: true }).catch(() => {})
    } catch { /* مش مهم */ }
  }
  function announceNow() { if (bus.current) announce(bus.current) }

  // حد في الغرفة بعت اسم الأغنية اللي شغّالة عنده
  function onSongData(participant, d) {
    if (!participant?.identity) return
    setRoomSongs((prev) => {
      const next = new Map(prev)
      if (d.off) next.delete(participant.identity)
      else {
        next.set(participant.identity, {
          uid: participant.identity,
          name: String(participant.name || '').slice(0, 40),
          title: typeof d.title === 'string' ? d.title.slice(0, 120) : '',
          artist: typeof d.artist === 'string' ? d.artist.slice(0, 80) : '',
          paused: !!d.paused,
          device: !!d.device,
        })
      }
      return next
    })
  }

  // 🎵 أغاني الموبايل من أي تطبيق (تطبيق أندرويد): الصوت جاي من جوه الموبايل، فمفيش صدى
  async function shareDevice() {
    if (dev.current) return true
    if (capture.current) return false
    setStartingShare(true)
    try {
      const b = await openBus()
      if (dev.current) return true
      const url = URL.createObjectURL(new Blob([PCM_WORKLET], { type: 'application/javascript' }))
      try { await b.context.audioWorklet.addModule(url) } finally { URL.revokeObjectURL(url) }
      if (bus.current !== b) return false
      const d = { node: new AudioWorkletNode(b.context, 'kemet-pcm', { numberOfInputs: 0, outputChannelCount: [1] }) }
      d.node.connect(b.sendGain)
      d.node.connect(b.ref)
      d.onPcm = (b64) => {
        if (dev.current !== d) return
        const bin = atob(b64)
        const n = bin.length >> 1
        const f = new Float32Array(n)
        for (let i = 0; i < n; i++) {
          const v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8)
          f[i] = (v >= 32768 ? v - 65536 : v) / 32768
        }
        d.node.port.postMessage(f, [f.buffer])
      }
      window.__kemetPcm = d.onPcm
      dev.current = d
      setDeviceOn(true)
      return true
    } catch (error) {
      if (!ply.current && !dev.current) closeBus()
      throw error
    } finally {
      setStartingShare(false)
      syncSharing()
    }
  }

  // ===== 🎶 مشغّل أغاني موبايلك: قايمة تشغيل (التالي، السابق، تكرار، عشوائي) =====
  const publishPlayer = (p) => {
    if (ply.current !== p) return
    const item = p.queue[p.order[p.pos]]
    setPlayer({
      queue: p.queue.map(({ id, title, artist, dur }) => ({ id, title, artist, dur })),
      order: [...p.order],
      pos: p.pos,
      index: p.order[p.pos],
      title: item?.title || 'أغنية',
      artist: item?.artist || '',
      paused: p.el.paused,
      loading: !!p.loading,
      time: p.el.currentTime || 0,
      dur: Number.isFinite(p.el.duration) ? p.el.duration : (item?.dur || 0),
      repeat: p.repeat,
      shuffle: p.shuffle,
    })
  }

  const shuffled = (count, first) => {
    const rest = [...Array(count).keys()].filter((i) => i !== first)
    for (let i = rest.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [rest[i], rest[j]] = [rest[j], rest[i]]
    }
    return first == null ? rest : [first, ...rest]
  }

  async function loadAt(p, pos) {
    p.pos = pos
    const item = p.queue[p.order[pos]]
    p.loading = true
    const token = (p.token = (p.token || 0) + 1)
    publishPlayer(p)
    let url
    try {
      if (item.file) url = URL.createObjectURL(item.file)
      else {
        const res = await fetch(item.src)
        if (!res.ok) throw new Error('song')
        url = URL.createObjectURL(await res.blob())
      }
    } catch {
      if (p.dead || p.token !== token) return
      p.loading = false
      p.failures = (p.failures || 0) + 1
      if (p.failures >= p.queue.length) { stopPlayer(); throw new Error('مقدرناش نفتح الأغاني دي') }
      return next(true)
    }
    if (p.dead || p.token !== token) { URL.revokeObjectURL(url); return }
    if (p.url) URL.revokeObjectURL(p.url)
    p.url = url
    p.el.src = url
    try {
      await Promise.all([bus.current?.context.resume(), p.el.play()])
      p.failures = 0
    } catch (error) {
      if (p.dead || p.token !== token) return
      if (error?.name === 'NotAllowedError') { p.loading = false; publishPlayer(p); throw error }
      p.failures = (p.failures || 0) + 1
      if (p.failures >= p.queue.length) { stopPlayer(); throw new Error('المتصفح مش بيدعم تشغيل الأغاني دي') }
      p.loading = false
      return next(true)
    }
    p.loading = false
    rememberSong(item)
    publishPlayer(p)
    announceNow()
  }

  // items: [{title, artist, dur, file}] أو [{title, artist, dur, src}]
  async function playSongs(items, startAt = 0) {
    const list = (items || []).filter((x) => x && (x.file || x.src))
    if (!list.length) throw new Error('اختار أغنية واحدة على الأقل')
    for (const x of list) {
      if (x.file && !x.file.type?.startsWith('audio/') && !/\.(mp3|wav|m4a|aac|ogg|opus|flac)$/i.test(x.file.name || '')) {
        throw new Error('اختار ملفات صوت بس')
      }
    }
    if (!supportsRoomAudioFile()) throw new Error('المتصفح ده مش بيقدر يشغّل أغاني للغرفة')
    setStartingShare(true)
    try {
      const b = await openBus()
      let p = ply.current
      if (!p) {
        const el = new Audio()
        el.preload = 'auto'
        p = { el, repeat: modesRef.current.repeat, shuffle: modesRef.current.shuffle }
        p.source = b.context.createMediaElementSource(el)
        p.monitor = b.context.createGain()
        p.monitor.gain.value = roomMutedRef.current ? 0 : volumes.current.music
        p.source.connect(b.sendGain)
        p.source.connect(b.ref)
        p.source.connect(p.monitor).connect(b.context.destination)
        el.addEventListener('ended', () => { if (ply.current === p) next(true).catch(() => {}) })
        el.addEventListener('play', () => { if (ply.current === p) { nativeMediaBusy('phone-player', true); publishPlayer(p); announceNow() } })
        el.addEventListener('pause', () => { if (ply.current === p) { nativeMediaBusy('phone-player', false); publishPlayer(p); announceNow() } })
        let last = 0
        el.addEventListener('timeupdate', () => {
          const now = Date.now()
          if (ply.current === p && now - last > 900) { last = now; publishPlayer(p) }
        })
        el.addEventListener('loadedmetadata', () => publishPlayer(p))
        ply.current = p
      }
      p.queue = list.map(({ id, title, artist, dur, file, src }) => ({
        id,
        title: String(title || file?.name?.replace(/\.[^.]+$/, '') || 'أغنية').slice(0, 120),
        artist: String(artist || '').slice(0, 80),
        dur: Number(dur) || 0,
        file,
        src,
      }))
      const first = Math.max(0, Math.min(startAt, p.queue.length - 1))
      p.order = p.shuffle ? shuffled(p.queue.length, first) : [...p.queue.keys()]
      p.failures = 0
      await loadAt(p, p.shuffle ? 0 : first)
    } finally {
      setStartingShare(false)
      syncSharing()
    }
  }

  // نضيف أغاني لآخر القايمة من غير مانوقف اللي شغّالة
  function addSongs(items) {
    const p = ply.current
    if (!p) return playSongs(items)
    const added = (items || []).filter((x) => x && (x.file || x.src)).map(({ id, title, artist, dur, file, src }) => ({
      id, title: String(title || file?.name?.replace(/\.[^.]+$/, '') || 'أغنية').slice(0, 120), artist: String(artist || '').slice(0, 80), dur: Number(dur) || 0, file, src,
    }))
    const base = p.queue.length
    p.queue = [...p.queue, ...added]
    p.order = [...p.order, ...added.map((_, i) => base + i)]
    publishPlayer(p)
    return Promise.resolve()
  }

  async function next(auto = false) {
    const p = ply.current
    if (!p) return
    if (auto && p.repeat === 'one' && !p.failures) {
      p.el.currentTime = 0
      return p.el.play().catch(() => {})
    }
    let pos = p.pos + 1
    if (pos >= p.order.length) {
      if (auto && p.repeat === 'off') { stopPlayer(); return }
      if (p.shuffle) p.order = shuffled(p.queue.length)
      pos = 0
    }
    return loadAt(p, pos)
  }

  async function prev() {
    const p = ply.current
    if (!p) return
    if (p.el.currentTime > 3 || p.order.length < 2) { p.el.currentTime = 0; return }
    return loadAt(p, (p.pos - 1 + p.order.length) % p.order.length)
  }

  async function playAt(index) {
    const p = ply.current
    if (!p || !p.queue[index]) return
    const pos = p.order.indexOf(index)
    return loadAt(p, pos < 0 ? 0 : pos)
  }

  async function toggleFilePause() {
    const p = ply.current
    if (!p) return
    if (p.el.paused) await Promise.all([bus.current?.context.resume(), p.el.play()])
    else p.el.pause()
    publishPlayer(p)
  }

  function seek(seconds) {
    const p = ply.current
    if (!p || !Number.isFinite(seconds)) return
    try { p.el.currentTime = Math.max(0, seconds) } catch { /* لسه بيحمّل */ }
    publishPlayer(p)
  }

  const saveModes = (next) => { modesRef.current = next; setModes(next) }
  function cycleRepeat() {
    const r = modesRef.current.repeat
    const repeat = r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'
    saveModes({ ...modesRef.current, repeat })
    const p = ply.current
    if (!p) return
    p.repeat = repeat
    publishPlayer(p)
  }

  function toggleShuffle() {
    const shuffle = !modesRef.current.shuffle
    saveModes({ ...modesRef.current, shuffle })
    const p = ply.current
    if (!p) return
    p.shuffle = shuffle
    const current = p.order[p.pos]
    p.order = p.shuffle ? shuffled(p.queue.length, current) : [...p.queue.keys()]
    p.pos = p.order.indexOf(current)
    publishPlayer(p)
  }

  // 🔇 وطّي الأغنية لما حد يتكلم (بيتحفظ على الموبايل)
  function setDuckOn(on) {
    duckOnRef.current = !!on
    setDuckOnState(!!on)
    saveDuckPref(on)
  }

  // 📶 مستوى صوت الأغنية اللي رايحة للغرفة دلوقتي (٠ → ١) — علشان نشوف إن الصوت واصل فعلًا
  function musicLevel() {
    const b = bus.current
    if (!b?.meter) return 0
    b.meter.getFloatTimeDomainData(b.meterBuf)
    let sum = 0
    for (let i = 0; i < b.meterBuf.length; i++) sum += b.meterBuf[i] * b.meterBuf[i]
    return Math.min(1, Math.sqrt(sum / b.meterBuf.length) * 4)
  }

  // الأغنية الواحدة القديمة (زرار «شغّل أغنية من موبايلك» في المتصفح)
  const shareFile = (file) => playSongs([{ file }])

  // 🚪 وانت بتشغّل أغنية: المايك مابيبعتش غير كلامك (مش الأغنية اللي بيلقطها من سماعة الموبايل)
  // مش بتشتغل مع السماعة، ولا في «وضع الموسيقى» (هناك المايك هو اللي بيلقط الأغنية)
  function syncGate(active, lt) {
    if (!lt || lt.kind !== 'audio') return null
    const cur = lt.getProcessor?.()
    const music = lt.mediaStreamTrack?.getSettings?.().echoCancellation === false
    const want = !music && nativeHeadphones() !== true && !!active.ref
    if (cur?.name === SONG_GATE) {
      if (!want && !lt.__gateBusy) { lt.__gateBusy = true; lt.stopProcessor().catch(() => {}).finally(() => { lt.__gateBusy = false }) }
      return want ? cur : null
    }
    if (want && !cur && !lt.__gateBusy && lt.setProcessor) {
      lt.__gateBusy = true
      lt.setProcessor(songGateProcessor(() => rmsOf(active.ref, active.refBuf))).catch(() => {}).finally(() => { lt.__gateBusy = false })
    }
    return null
  }
  function dropGate(room) {
    const lt = room?.localParticipant?.getTrackPublication?.(Track.Source.Microphone)?.track
    if (lt?.getProcessor?.()?.name === SONG_GATE) lt.stopProcessor().catch(() => {})
  }

  // صاحب الأغنية بيتكلم: نوطّي الأغنية قبل ما تتبعت (بنسمع مستوى المايك بتاعه كل ١٠٠ مللي ثانية)
  function duckWhileTalking(active) {
    const analyser = active.context.createAnalyser()
    analyser.fftSize = 512
    const buf = new Float32Array(analyser.fftSize)
    let micTrack = null
    let micSource = null
    let lastTalk = 0
    active.duckTimer = setInterval(() => {
      const pub = active.room.localParticipant.getTrackPublication?.(Track.Source.Microphone)
      const t = pub && !pub.isMuted ? pub.track?.mediaStreamTrack : null
      if (t !== micTrack) {
        try { micSource?.disconnect() } catch { /* مش مهم */ }
        micSource = null
        micTrack = t
        if (t && t.readyState === 'live') {
          try { micSource = active.context.createMediaStreamSource(new MediaStream([t])); micSource.connect(analyser) } catch { micSource = null }
        }
      }
      const gate = syncGate(active, pub?.track)
      let talking = false
      if (gate) talking = gate.talking() // البوابة عارفة الفرق بين كلامك والأغنية اللي المايك لقطها
      else if (micSource) talking = rmsOf(analyser, buf) > 0.02
      const now = Date.now()
      if (talking) lastTalk = now
      const down = duckOnRef.current && now - lastTalk < 700
      const target = songGain(fileVolumeRef.current) * (down ? DUCK : 1)
      active.sendGain.gain.setTargetAtTime(target, active.context.currentTime, down ? 0.05 : 0.25)
    }, 100)
  }

  function setFileVolume(value) {
    const v = Math.max(0, Math.min(2, Number(value) || 0))
    setFileVolumeState(v)
    fileVolumeRef.current = v
    if (bus.current?.sendGain) bus.current.sendGain.gain.value = songGain(v)
  }

  function applyVolume(track, publication, uid) {
    const volume = publication.source === sharedSource ? volumes.current.music * (ducked.current ? DUCK : 1) : volumes.current.voice * voiceDuck.current
    track.setVolume(roomMutedRef.current || mutedMembersRef.current.has(uid) ? 0 : volume)
    const previousMute = elementMuteBeforeRoomMute.current
    for (const element of track.attachedElements || []) {
      if (roomMutedRef.current) {
        if (!previousMute.has(element)) previousMute.set(element, element.muted)
        element.muted = true
      } else if (previousMute.has(element)) {
        element.muted = previousMute.get(element)
        previousMute.delete(element)
      }
    }
  }

  function toggleMemberMute(uid) {
    const next = new Set(mutedMembersRef.current)
    if (next.has(uid)) next.delete(uid)
    else next.add(uid)
    mutedMembersRef.current = next
    setMutedMembers(next)
    roomRef.current?.remoteParticipants.get(uid)?.audioTrackPublications.forEach((publication) => {
      if (publication.audioTrack) applyVolume(publication.audioTrack, publication, uid)
    })
  }

  function syncRemote() {
    const room = roomRef.current
    const participants = room ? [...room.remoteParticipants.values()] : []
    const sharingIds = new Set(participants.filter((participant) => [...participant.audioTrackPublications.values()]
      .some((publication) => publication.source === sharedSource && !publication.isMuted)).map((participant) => participant.identity))
    setRemoteSharing(sharingIds.size > 0)
    setRoomSongs((prev) => {
      if (![...prev.keys()].some((uid) => !sharingIds.has(uid))) return prev
      return new Map([...prev].filter(([uid]) => sharingIds.has(uid)))
    })
  }

  function setVolume(kind, value) {
    volumes.current[kind] = value
    if (kind === 'voice') setVoiceVolume(value)
    refreshVolumes()
  }

  function setVoiceDuck(f) {
    if (voiceDuck.current === f) return
    voiceDuck.current = f
    refreshVolumes()
  }

  function setDucked(on) {
    if (ducked.current === on) return
    ducked.current = on
    refreshVolumes()
  }

  function setRoomMuted(muted) {
    roomMutedRef.current = muted
    setRoomMutedState(muted)
    refreshVolumes()
  }

  function refreshVolumes() {
    if (ply.current?.monitor) ply.current.monitor.gain.value = roomMutedRef.current ? 0 : volumes.current.music
    roomRef.current?.remoteParticipants.forEach((participant) => participant.audioTrackPublications.forEach((publication) => {
      if (publication.audioTrack) applyVolume(publication.audioTrack, publication, participant.identity)
    }))
  }

  // الاسم القديم: فيه أغنية من موبايلك شغالة للغرفة
  const fileShare = player || deviceOn ? { title: player?.title || '🎵 أغاني موبايلك شغّالة للغرفة', paused: !!player?.paused, device: deviceOn && !player } : null

  return { sharing, startingShare, remoteSharing, fileShare, fileVolume, setFileVolume, shareFile, toggleFilePause, voiceVolume, roomMuted, setRoomMuted, mutedMembers, toggleMemberMute, share, stopShare, applyVolume, setVolume, syncRemote, setDucked, shareDevice,
    deviceOn, stopDevice, autoMusic, setAutoMusic, player, playSongs, addSongs, next, prev, playAt, seek, cycleRepeat, toggleShuffle, stopPlayer, roomSongs, onSongData,
    modes, duckOn, setDuckOn, musicLevel, musicAuto, setMusicAuto, blockAuto, autoBlocked, setVoiceDuck }
}
