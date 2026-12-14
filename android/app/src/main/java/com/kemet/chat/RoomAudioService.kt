package com.kemet.chat

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.SystemClock
import androidx.annotation.RequiresApi
import io.livekit.android.LiveKit
import io.livekit.android.audio.MixerAudioBufferCallback
import io.livekit.android.audio.ScreenAudioCapturer
import io.livekit.android.events.RoomEvent
import io.livekit.android.events.collect
import io.livekit.android.room.Room
import io.livekit.android.room.participant.Participant
import io.livekit.android.room.track.LocalAudioTrack
import io.livekit.android.room.track.RemoteAudioTrack
import io.livekit.android.room.track.Track
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import org.json.JSONArray
import org.json.JSONObject
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.abs

class RoomAudioService : Service() {
    companion object {
        var reply: ((JSONObject) -> Unit)? = null
        fun answer(request: JSONObject, error: String? = null) {
            reply?.invoke(JSONObject().put("request", request.optInt("request"))
                .put("error", error ?: JSONObject.NULL))
        }
    }

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val commands = Mutex()
    private var room: Room? = null
    private var eventJob: Job? = null
    private var session = ""
    private var mic = false
    private var voiceVolume = 1.0
    private var musicVolume = 0.6
    private var projection: MediaProjection? = null
    private var capture: ScreenAudioCapturer? = null
    private var captureTrack: LocalAudioTrack? = null
    private var projectionCallback: MediaProjection.Callback? = null
    private var playbackMonitor: Job? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == "stop") {
            emit("state", JSONObject().put("state", "disconnected").put("stopped", true))
            closeRoom()
            stopSelf()
            return START_NOT_STICKY
        }
        val request = intent?.getStringExtra("request")?.let(::JSONObject) ?: return START_NOT_STICKY
        if (request.optString("action") == "connect") foreground()
        @Suppress("DEPRECATION")
        val approval = intent.getParcelableExtra<Intent>("projection")
        scope.launch {
            commands.withLock {
                try {
                    handle(request, approval)
                    answer(request)
                    if (room == null && request.optString("action") == "disconnect") stopSelfResult(startId)
                } catch (error: Exception) {
                    if (request.optString("action") == "connect") {
                        closeRoom()
                        stopSelfResult(startId)
                    }
                    if (request.optString("action") == "music") clearMusic()
                    answer(request, if (error is IllegalArgumentException) error.message else "الصوت مش متاح دلوقتي")
                }
            }
        }
        return START_NOT_STICKY
    }

    private suspend fun handle(request: JSONObject, approval: Intent?) {
        val id = request.getString("session")
        val action = request.getString("action")
        if (action == "connect") {
            closeRoom()
            session = id
            val active = LiveKit.create(applicationContext)
            room = active
            eventJob = scope.launch {
                active.events.collect { event ->
                    if (room !== active) return@collect
                    when (event) {
                        is RoomEvent.ParticipantConnected -> emit("joined", participant(event.participant))
                        is RoomEvent.DataReceived -> emit("data", JSONObject()
                            .put("payload", event.data.toString(Charsets.UTF_8))
                            .put("sender", event.participant?.let(::participant)
                                ?: JSONObject().put("identity", event.participantIdentity)))
                        is RoomEvent.TrackSubscribed -> applyVolumes(active)
                        is RoomEvent.ParticipantPermissionsChanged -> if (
                            event.participant === active.localParticipant && event.newPermissions?.canPublish != true
                        ) scope.launch {
                            commands.withLock { if (room === active) setMic(active, false) }
                        }
                        is RoomEvent.Disconnected -> {
                            mic = false
                            clearMusic()
                        }
                        else -> Unit
                    }
                    snapshot()
                }
            }
            active.connect(request.getString("url"), request.getString("token"))
            snapshot()
            return
        }
        if (session != id) return
        if (action == "disconnect") {
            closeRoom()
            return
        }
        val active = requireNotNull(room) { "اتصل بالروم الأول" }
        when (action) {
            "mic" -> setMic(active, request.getBoolean("enabled"))
            "data" -> {
                val destinations = request.optJSONArray("destinations")
                val identities = destinations?.let { list ->
                    List(list.length()) { Participant.Identity(list.getString(it)) }
                }
                active.localParticipant.publishData(request.getString("payload").toByteArray(),
                    identities = identities).getOrThrow()
            }
            "muteMember" -> {
                val uid = request.getString("uid")
                if (request.getBoolean("muted")) mutedMembers.add(uid) else mutedMembers.remove(uid)
                applyVolumes(active)
            }
            "volume" -> {
                val value = request.getDouble("value").coerceIn(0.0, 1.0)
                if (request.getString("kind") == "music") musicVolume = value else voiceVolume = value
                applyVolumes(active)
            }
            "music" -> {
                require(Build.VERSION.SDK_INT >= 29 && approval != null && mic &&
                    active.localParticipant.permissions?.canPublish == true) { "افتح المايك على كرسي متاح الأول" }
                startMusic(active, approval)
            }
            "stopMusic" -> clearMusic()
        }
        snapshot()
    }

    private suspend fun setMic(active: Room, enabled: Boolean) {
        if (enabled) {
            require(active.localParticipant.permissions?.canPublish == true) { "لازم تكون على كرسي متاح" }
            foreground(microphone = true, sharing = projection != null)
            require(active.localParticipant.setMicrophoneEnabled(true)) { "مقدرناش نفتح المايك" }
            mic = true
        } else {
            mic = false
            clearMusic()
            active.localParticipant.setMicrophoneEnabled(false)
            foreground()
        }
        snapshot()
    }

    @RequiresApi(29)
    private fun startMusic(active: Room, approval: Intent) {
        clearMusic()
        val track = active.localParticipant.getTrackPublication(Track.Source.MICROPHONE)?.track as? LocalAudioTrack
        requireNotNull(track) { "افتح المايك الأول" }
        foreground(microphone = true, sharing = true)
        val manager = getSystemService(MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        val stream = requireNotNull(manager.getMediaProjection(android.app.Activity.RESULT_OK, approval))
        projection = stream
        val callback = object : MediaProjection.Callback() {
            override fun onStop() {
                if (projection === stream) {
                    clearMusic()
                    snapshot()
                }
            }
        }
        projectionCallback = callback
        stream.registerCallback(callback, Handler(Looper.getMainLooper()))
        val mixer = ScreenAudioCapturer(stream) { filter ->
            filter.addMatchingUsage(AudioAttributes.USAGE_MEDIA)
            filter.addMatchingUsage(AudioAttributes.USAGE_GAME)
            filter.addMatchingUsage(AudioAttributes.USAGE_UNKNOWN)
            filter.excludeUid(applicationInfo.uid)
        }
        mixer.gain = 0.5f
        capture = mixer
        captureTrack = track
        val meteredCapture = MeteredPlaybackCapture(mixer)
        track.setAudioBufferCallback(meteredCapture)
        playbackMonitor = scope.launch {
            var previousState = ""
            while (projection === stream) {
                val lastSignal = meteredCapture.lastSignal
                val state = when {
                    !meteredCapture.hasPlaybackBuffer -> "noFrames"
                    lastSignal == 0L -> "waiting"
                    SystemClock.elapsedRealtime() - lastSignal < 1200 -> "receiving"
                    else -> "silent"
                }
                if (state != previousState) {
                    emit("playbackInput", JSONObject().put("status", state))
                    previousState = state
                }
                delay(350)
            }
        }
    }

    private fun clearMusic() {
        playbackMonitor?.cancel()
        playbackMonitor = null
        captureTrack?.setAudioBufferCallback(null)
        captureTrack = null
        if (Build.VERSION.SDK_INT >= 29) capture?.releaseAudioResources()
        capture = null
        val previous = projection
        projection = null
        projectionCallback?.let { previous?.unregisterCallback(it) }
        projectionCallback = null
        previous?.stop()
        if (previous != null) foreground(microphone = mic)
    }

    private fun participant(p: Participant) = JSONObject()
        .put("identity", p.identity?.value ?: "").put("name", p.name ?: "")

    private fun snapshot() {
        val active = room ?: return
        val people = JSONArray()
        active.remoteParticipants.values.forEach { p ->
            val publications = JSONArray()
            p.audioTrackPublications.forEach { (publication, _) ->
                if (publication.source == Track.Source.SCREEN_SHARE_AUDIO) {
                    publications.put(JSONObject().put("source", "screen_share_audio")
                        .put("isMuted", publication.muted))
                }
            }
            people.put(participant(p).put("audio", publications))
        }
        emit("state", JSONObject()
            .put("state", active.state.name.lowercase())
            .put("local", participant(active.localParticipant))
            .put("canPublish", active.localParticipant.permissions?.canPublish == true)
            .put("mic", mic)
            .put("sharing", projection != null)
            .put("people", people)
            .put("speakers", JSONArray(active.activeSpeakers.mapNotNull { it.identity?.value })))
    }

    private fun emit(event: String, body: JSONObject) {
        reply?.invoke(body.put("event", event).put("session", session))
    }

    private val mutedMembers = mutableSetOf<String>()

    private fun applyVolumes(active: Room) {
        active.remoteParticipants.values.forEach { p ->
            p.audioTrackPublications.forEach { (publication, track) ->
                val volume = if (p.identity?.value?.let(mutedMembers::contains) == true) 0.0
                    else if (publication.source == Track.Source.SCREEN_SHARE_AUDIO) musicVolume else voiceVolume
                (track as? RemoteAudioTrack)?.setVolume(volume)
            }
        }
    }

    private fun foreground(microphone: Boolean = false, sharing: Boolean = false) {
        val manager = getSystemService(NOTIFICATION_SERVICE) as NotificationManager
        val channel = "room_audio_test"
        val builder = if (Build.VERSION.SDK_INT >= 26) {
            manager.createNotificationChannel(NotificationChannel(channel, "صوت الغرف", NotificationManager.IMPORTANCE_LOW))
            Notification.Builder(this, channel)
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(this)
        }
        val open = PendingIntent.getActivity(this, 0, Intent(this, RoomBroadcastActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE)
        val stop = PendingIntent.getService(this, 1, Intent(this, RoomAudioService::class.java)
            .setAction("stop"), PendingIntent.FLAG_IMMUTABLE)
        val notification = builder.setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setContentTitle("Chat Kemet · صوت الروم")
            .setContentText(if (sharing) "صوت التطبيق والمايك شغّالين" else if (microphone) "المايك مفتوح في الروم" else "متصل بالروم")
            .setContentIntent(open).setOngoing(true).setOnlyAlertOnce(true)
            .addAction(Notification.Action.Builder(null, "وقف الصوت", stop).build()).build()
        if (Build.VERSION.SDK_INT >= 29) {
            var type = ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
            if (Build.VERSION.SDK_INT >= 30 && microphone) type = type or ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
            if (sharing) type = type or ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
            startForeground(7, notification, type)
        } else {
            startForeground(7, notification)
        }
    }

    private fun closeRoom() {
        mic = false
        clearMusic()
        eventJob?.cancel()
        eventJob = null
        val active = room
        room = null
        active?.disconnect()
        active?.release()
    }

    override fun onDestroy() {
        if (room != null) emit("state", JSONObject().put("state", "disconnected"))
        scope.cancel()
        closeRoom()
        super.onDestroy()
    }
}

// Read only the playback buffer. The microphone buffer and the mixer output
// must never count as evidence that another app supplied audio.
private class MeteredPlaybackCapture(
    private val capturer: ScreenAudioCapturer,
) : MixerAudioBufferCallback() {
    @Volatile
    var hasPlaybackBuffer = false
        private set

    @Volatile
    var lastSignal = 0L
        private set

    @RequiresApi(29)
    override fun onBufferRequest(
        originalBuffer: ByteBuffer,
        audioFormat: Int,
        channelCount: Int,
        sampleRate: Int,
        bytesRead: Int,
        captureTimeNs: Long,
    ): BufferResponse? {
        val response = capturer.onBufferRequest(
            originalBuffer, audioFormat, channelCount, sampleRate, bytesRead, captureTimeNs,
        ) ?: return null
        val playback = response.byteBuffer ?: return response
        hasPlaybackBuffer = true
        if (audioFormat == AudioFormat.ENCODING_PCM_16BIT || audioFormat == AudioFormat.ENCODING_DEFAULT) {
            val samples = playback.duplicate().order(ByteOrder.nativeOrder())
            val size = minOf(bytesRead, samples.limit())
            for (offset in 0 until size - 1 step 2) {
                if (abs(samples.getShort(offset).toInt()) > 32) {
                    lastSignal = SystemClock.elapsedRealtime()
                    break
                }
            }
        }
        return response
    }
}
