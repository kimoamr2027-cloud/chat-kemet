import { useRef, useState } from 'react'

const sharedSource = 'screen_share_audio'
export const supportsRoomAudioShare = () => typeof navigator !== 'undefined'
  && typeof navigator.mediaDevices?.getDisplayMedia === 'function'
  && !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
  && !(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

export function useVoiceRoomAudio(roomRef) {
  const capture = useRef(null)
  const [sharing, setSharing] = useState(false)
  const [remoteSharing, setRemoteSharing] = useState(false)
  const [voiceVolume, setVoiceVolume] = useState(1)
  const volumes = useRef({ voice: 1, music: 0.6 })

  function stopShare() {
    const active = capture.current
    if (!active) return
    capture.current = null
    active.stream?.getTracks().forEach((track) => track.stop())
    if (active.audio && active.room.localParticipant.audioTrackPublications.size) {
      active.room.localParticipant.unpublishTrack(active.audio).catch(() => {})
    }
    setSharing(false)
  }

  async function share() {
    const room = roomRef.current
    if (!supportsRoomAudioShare() || !room || room.state !== 'connected' || !room.localParticipant.permissions?.canPublish) {
      throw new Error('لازم تكون على كرسي متاح ومتصل بالروم')
    }
    if (capture.current) return
    const active = { room }
    capture.current = active
    try {
      active.stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        selfBrowserSurface: 'exclude',
      })
      if (capture.current !== active || roomRef.current !== room || room.state !== 'connected'
          || !room.localParticipant.permissions?.canPublish) {
        active.stream.getTracks().forEach((track) => track.stop())
        if (capture.current === active) stopShare()
        return
      }
      const [audio] = active.stream.getAudioTracks()
      if (!audio) throw new Error('اختار تبويب فيه صوت وفعّل مشاركة صوت التبويب')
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
      setSharing(true)
    } catch (error) {
      if (capture.current === active) stopShare()
      throw error
    }
  }

  function applyVolume(track, publication) {
    track.setVolume(publication.source === sharedSource ? volumes.current.music : volumes.current.voice)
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
    roomRef.current?.remoteParticipants.forEach((participant) => participant.audioTrackPublications.forEach((publication) => {
      if (publication.audioTrack) applyVolume(publication.audioTrack, publication)
    }))
  }

  return { sharing, remoteSharing, voiceVolume, share, stopShare, applyVolume, setVolume, syncRemote }
}
