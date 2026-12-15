import { useRef, useState } from 'react'
import { Track } from 'livekit-client'
import { nativeCapture } from './native.js'

// 🎚 الكلام أعلى من الأغنية: أول ما حد يتكلم الأغنية توطى للنسبة دي، وترجع لما يسكت
const DUCK = 0.3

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
  const capture = useRef(null)
  const [sharing, setSharing] = useState(false)
  const [fileShare, setFileShare] = useState(null)
  const [fileVolume, setFileVolumeState] = useState(0.5)
  const fileVolumeRef = useRef(0.5)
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

  function stopShare() {
    const active = capture.current
    if (!active) return
    capture.current = null
    clearInterval(active.duckTimer)
    if (active.device) {
      if (window.__kemetPcm === active.onPcm) window.__kemetPcm = null
      try { active.node?.disconnect() } catch { /* خلاص */ }
      active.context?.close().catch(() => {})
      nativeCapture(false)
    }
    if (active.player) {
      active.player.pause()
      active.player.removeAttribute('src')
      active.player.load()
      URL.revokeObjectURL(active.url)
      active.context?.close().catch(() => {})
    }
    active.stream?.getTracks().forEach((track) => track.stop())
    if (active.audio && active.room.localParticipant.audioTrackPublications.size) {
      active.room.localParticipant.unpublishTrack(active.audio).catch(() => {})
    }
    setSharing(false)
    setStartingShare(false)
    setFileShare(null)
  }

  async function share() {
    const room = roomRef.current
    if (!supportsRoomAudioShare() || !room || room.state !== 'connected' || !room.localParticipant.permissions?.canPublish) {
      throw new Error('لازم تكون على كرسي متاح ومتصل بالروم')
    }
    if (capture.current) return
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
      throw error
    }
  }

  async function shareFile(file) {
    const room = roomRef.current
    if (!supportsRoomAudioFile() || !room || room.state !== 'connected' || !room.localParticipant.permissions?.canPublish) {
      throw new Error('لازم تكون على كرسي متاح ومتصل بالروم')
    }
    if (!file?.size || (!file.type.startsWith('audio/') && !/\.(mp3|wav|m4a|aac|ogg|opus)$/i.test(file.name))) {
      throw new Error('اختار ملف صوت صالح')
    }
    if (capture.current) return
    const active = { room, player: new Audio(), url: URL.createObjectURL(file) }
    capture.current = active
    setStartingShare(true)
    const available = () => capture.current === active && roomRef.current === room && room.state === 'connected' && room.localParticipant.permissions?.canPublish
    try {
      active.context = new (audioContextType())()
      const source = active.context.createMediaElementSource(active.player)
      const destination = active.context.createMediaStreamDestination()
      active.stream = destination.stream
      active.audio = active.stream.getAudioTracks()[0]
      if (!active.audio) throw new Error('المتصفح مش قادر يبث الملف')
      active.sendGain = active.context.createGain()
      active.sendGain.gain.value = fileVolume
      active.monitor = active.context.createGain()
      active.monitor.gain.value = roomMutedRef.current ? 0 : volumes.current.music
      source.connect(active.sendGain).connect(destination)
      source.connect(active.monitor).connect(active.context.destination)
      duckWhileTalking(active)
      active.player.addEventListener('ended', () => {
        if (capture.current === active) stopShare()
      }, { once: true })
      active.player.src = active.url
      await Promise.all([active.context.resume(), active.player.play()])
      if (!available()) {
        if (capture.current === active) stopShare()
        return
      }
      await room.localParticipant.publishTrack(active.audio, { source: sharedSource, name: 'kemet-room-music', dtx: false })
      if (!available() || active.audio.readyState === 'ended') {
        await room.localParticipant.unpublishTrack(active.audio).catch(() => {})
        if (capture.current === active) stopShare()
        return
      }
      setFileShare({ title: file.name, paused: false })
      setStartingShare(false)
      setSharing(true)
    } catch (error) {
      if (capture.current !== active) return
      stopShare()
      if (error?.name === 'NotSupportedError') throw new Error('المتصفح مش بيدعم تشغيل الملف ده')
      throw error
    }
  }

  // 🎵 أغاني الموبايل من أي تطبيق (تطبيق أندرويد): الصوت جاي من جوه الموبايل، فمفيش صدى
  async function shareDevice() {
    const room = roomRef.current
    if (!room || room.state !== 'connected' || !room.localParticipant.permissions?.canPublish) {
      throw new Error('لازم تكون على كرسي متاح ومتصل بالروم')
    }
    if (capture.current) return false
    const active = { room, device: true }
    capture.current = active
    setStartingShare(true)
    const available = () => capture.current === active && roomRef.current === room && room.state === 'connected' && room.localParticipant.permissions?.canPublish
    try {
      active.context = new (audioContextType())({ sampleRate: 48000 })
      const url = URL.createObjectURL(new Blob([PCM_WORKLET], { type: 'application/javascript' }))
      try { await active.context.audioWorklet.addModule(url) } finally { URL.revokeObjectURL(url) }
      active.node = new AudioWorkletNode(active.context, 'kemet-pcm', { numberOfInputs: 0, outputChannelCount: [1] })
      const destination = active.context.createMediaStreamDestination()
      active.stream = destination.stream
      active.audio = active.stream.getAudioTracks()[0]
      active.sendGain = active.context.createGain()
      active.sendGain.gain.value = fileVolumeRef.current
      active.node.connect(active.sendGain).connect(destination)
      active.onPcm = (b64) => {
        if (capture.current !== active) return
        const bin = atob(b64)
        const n = bin.length >> 1
        const f = new Float32Array(n)
        for (let i = 0; i < n; i++) {
          const v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8)
          f[i] = (v >= 32768 ? v - 65536 : v) / 32768
        }
        active.node.port.postMessage(f, [f.buffer])
      }
      window.__kemetPcm = active.onPcm
      await active.context.resume()
      duckWhileTalking(active)
      if (!available()) { if (capture.current === active) stopShare(); return false }
      await room.localParticipant.publishTrack(active.audio, { source: sharedSource, name: 'kemet-room-music', dtx: false })
      if (!available()) {
        await room.localParticipant.unpublishTrack(active.audio).catch(() => {})
        if (capture.current === active) stopShare()
        return false
      }
      setFileShare({ title: '🎵 أغاني موبايلك شغّالة للغرفة', paused: false, device: true })
      setStartingShare(false)
      setSharing(true)
      return true
    } catch (error) {
      if (capture.current === active) stopShare()
      throw error
    }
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
      let talking = false
      if (micSource) {
        analyser.getFloatTimeDomainData(buf)
        let sum = 0
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i]
        talking = Math.sqrt(sum / buf.length) > 0.02
      }
      const now = Date.now()
      if (talking) lastTalk = now
      const down = now - lastTalk < 700
      const target = fileVolumeRef.current * (down ? DUCK : 1)
      active.sendGain.gain.setTargetAtTime(target, active.context.currentTime, down ? 0.05 : 0.25)
    }, 100)
  }

  async function toggleFilePause() {
    const active = capture.current
    if (!active?.player || !fileShare) return
    if (active.player.paused) {
      await Promise.all([active.context.resume(), active.player.play()])
    } else active.player.pause()
    if (capture.current === active) setFileShare({ ...fileShare, paused: active.player.paused })
  }

  function setFileVolume(value) {
    setFileVolumeState(value)
    fileVolumeRef.current = value
    if (capture.current?.sendGain) capture.current.sendGain.gain.value = value
  }

  function applyVolume(track, publication, uid) {
    const volume = publication.source === sharedSource ? volumes.current.music * (ducked.current ? DUCK : 1) : volumes.current.voice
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
    setRemoteSharing(participants.some((participant) => [...participant.audioTrackPublications.values()]
      .some((publication) => publication.source === sharedSource && !publication.isMuted)))
  }

  function setVolume(kind, value) {
    volumes.current[kind] = value
    if (kind === 'voice') setVoiceVolume(value)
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
    if (capture.current?.monitor) capture.current.monitor.gain.value = roomMutedRef.current ? 0 : volumes.current.music
    roomRef.current?.remoteParticipants.forEach((participant) => participant.audioTrackPublications.forEach((publication) => {
      if (publication.audioTrack) applyVolume(publication.audioTrack, publication, participant.identity)
    }))
  }

  return { sharing, startingShare, remoteSharing, fileShare, fileVolume, setFileVolume, shareFile, toggleFilePause, voiceVolume, roomMuted, setRoomMuted, mutedMembers, toggleMemberMute, share, stopShare, applyVolume, setVolume, syncRemote, setDucked, shareDevice }
}
