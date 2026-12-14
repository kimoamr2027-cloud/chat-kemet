// The bridge exists only inside the Android test APK. Web rooms use LiveKit directly.
export const hasAndroidRoomAudio = () => typeof window.KemetAndroidAudio?.postMessage === 'function'

let requestNumber = 0
const pending = new Map()
const rooms = new Map()

function receive({ data }) {
  const message = JSON.parse(data)
  if (message.request) {
    const request = pending.get(message.request)
    if (!request) return
    pending.delete(message.request)
    clearTimeout(request.timer)
    if (message.error) request.reject(new Error(message.error))
    else request.resolve()
    return
  }
  rooms.get(message.session)?.receive(message)
}

export function createAndroidRoom(RoomEvent) {
  const bridge = window.KemetAndroidAudio
  bridge.onmessage = receive
  const session = crypto.randomUUID()
  const handlers = new Map()
  const participant = {
    permissions: {},
    audioTrackPublications: new Map(),
    getTrackPublication: () => undefined,
    setMicrophoneEnabled: (enabled) => send('mic', { enabled }),
    publishData: (data, options) => send('data', {
      payload: new TextDecoder().decode(data),
      destinations: options?.destinationIdentities,
    }),
  }
  const send = (action, values) => new Promise((resolve, reject) => {
    const request = ++requestNumber
    const timer = setTimeout(() => {
      pending.delete(request)
      reject(new Error('العملية الصوتية أخدت وقت طويل'))
    }, 90000)
    pending.set(request, { resolve, reject, timer })
    bridge.postMessage(JSON.stringify({ request, session, action, ...values }))
  })
  const emit = (event, ...args) => handlers.get(event)?.(...args)
  const room = {
    native: true,
    state: 'connecting',
    canPlaybackAudio: true,
    localParticipant: participant,
    remoteParticipants: new Map(),
    on(event, handler) {
      handlers.set(event, handler)
      return room
    },
    connect: (url, token) => send('connect', { url, token }),
    disconnect: () => {
      rooms.delete(session)
      return send('disconnect').catch(() => {})
    },
    startAudio: () => Promise.resolve(),
    startNativeMusic: () => send('music'),
    stopNativeMusic: () => send('stopMusic').catch(() => {}),
    setNativeMemberMute: (uid, muted) => send('muteMember', { uid, muted }).catch(() => {}),
    setNativeVolume: (kind, value) => send('volume', { kind, value }).catch(() => {}),
    receive(message) {
      if (message.event === 'playbackInput') {
        room.nativePlaybackInput = message.status
        emit(RoomEvent.TrackPublished)
        return
      }
      if (message.event === 'data') {
        emit(RoomEvent.DataReceived, new TextEncoder().encode(message.payload), message.sender)
        return
      }
      if (message.event === 'joined') {
        emit(RoomEvent.ParticipantConnected, message)
        return
      }
      if (message.event !== 'state') return
      const oldState = room.state
      const oldPermission = participant.permissions.canPublish
      room.state = message.state
      room.nativeStopped = !!message.stopped
      room.nativeSharing = !!message.sharing
      if (!room.nativeSharing) room.nativePlaybackInput = null
      Object.assign(participant, message.local, {
        isMicrophoneEnabled: !!message.mic,
        permissions: { canPublish: !!message.canPublish },
      })
      room.remoteParticipants = new Map((message.people || []).map((p) => [
        p.identity, { ...p, audioTrackPublications: new Map(p.audio.map((track, index) => [index, track])) },
      ]))
      emit(RoomEvent.ActiveSpeakersChanged, (message.speakers || []).map((identity) => ({ identity })))
      if (oldPermission !== participant.permissions.canPublish) {
        emit(RoomEvent.ParticipantPermissionsChanged, {}, participant)
      } else {
        emit(RoomEvent.TrackPublished)
      }
      if (oldState !== room.state && room.state === 'reconnecting') emit(RoomEvent.Reconnecting)
      if (oldState === 'reconnecting' && room.state === 'connected') emit(RoomEvent.Reconnected)
      if (oldState !== room.state && room.state === 'disconnected') emit(RoomEvent.Disconnected)
    },
  }
  rooms.set(session, room)
  return room
}
