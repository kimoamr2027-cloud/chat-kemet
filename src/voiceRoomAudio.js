import { useRef, useState } from 'react'

const sharedSource = 'screen_share_audio'
export const supportsRoomAudioShare = () => typeof navigator !== 'undefined'
  && typeof navigator.mediaDevices?.getDisplayMedia === 'function'
  && !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
  && !(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

export function useVoiceRoomAudio(roomRef) {
  const capture = useRef(null)
  const [sharing, setSharing] = useState(false)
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
    const native = roomRef.current
    if (native?.nativeSharing && native.state === 'connected') native.stopNativeMusic()
    const active = capture.current
    if (!active) return
    capture.current = null
    active.stream?.getTracks().forEach((track) => track.stop())
    if (active.audio && active.room.localParticipant.audioTrackPublications.size) {
      active.room.localParticipant.unpublishTrack(active.audio).catch(() => {})
    }
    setSharing(false)
    setStartingShare(false)
  }

  async function share() {
    const room = roomRef.current
    if (!room || (!room.native && !supportsRoomAudioShare()) || room.state !== 'connected' || !room.localParticipant.permissions?.canPublish) {
      throw new Error('لازم تكون على كرسي متاح ومتصل بالروم')
    }
    if (room.native) {
      setStartingShare(true)
      try { await room.startNativeMusic() } finally { setStartingShare(false) }
      return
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

  function applyVolume(track, publication, uid) {
    const volume = publication.source === sharedSource ? volumes.current.music : volumes.current.voice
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
    roomRef.current?.setNativeMemberMute?.(uid, next.has(uid))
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
    applyNativeSettings()
    if (kind === 'voice') setVoiceVolume(value)
    refreshVolumes()
  }

  function setRoomMuted(muted) {
    roomMutedRef.current = muted
    setRoomMutedState(muted)
    applyNativeSettings()
    refreshVolumes()
  }

  function refreshVolumes() {
    roomRef.current?.remoteParticipants.forEach((participant) => participant.audioTrackPublications.forEach((publication) => {
      if (publication.audioTrack) applyVolume(publication.audioTrack, publication, participant.identity)
    }))
  }

  function applyNativeSettings() {
    const room = roomRef.current
    if (!room?.native) return
    room.setNativeVolume('voice', roomMutedRef.current ? 0 : volumes.current.voice)
    room.setNativeVolume('music', roomMutedRef.current ? 0 : volumes.current.music)
  }

  return {
    applyNativeSettings,
    native: !!roomRef.current?.native,
    playbackInput: roomRef.current?.nativePlaybackInput,
    sharing: roomRef.current?.native ? !!roomRef.current.nativeSharing : sharing,
    startingShare, remoteSharing, voiceVolume, roomMuted, setRoomMuted, mutedMembers, toggleMemberMute, share, stopShare, applyVolume, setVolume, syncRemote }
}
