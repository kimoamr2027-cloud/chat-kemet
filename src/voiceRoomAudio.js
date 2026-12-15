import { useRef, useState } from 'react'
import { Track } from 'livekit-client'

// 🎚 الكلام أعلى من الأغنية: أول ما حد يتكلم الأغنية توطى للنسبة دي، وترجع لما يسكت
const DUCK = 0.3

const sharedSource = 'screen_share_audio'
export const supportsRoomAudioShare = () => typeof navigator !== 'undefined'
  && typeof navigator.mediaDevices?.getDisplayMedia === 'function'
  && !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
  && !(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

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

  return { sharing, startingShare, remoteSharing, fileShare, fileVolume, setFileVolume, shareFile, toggleFilePause, voiceVolume, roomMuted, setRoomMuted, mutedMembers, toggleMemberMute, share, stopShare, applyVolume, setVolume, syncRemote, setDucked }
}
