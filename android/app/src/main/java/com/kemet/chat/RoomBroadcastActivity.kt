package com.kemet.chat

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.media.projection.MediaProjectionConfig
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Bundle
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject

private const val HOST = "chatkemet.pages.dev"
private const val ORIGIN = "https://chatkemet.pages.dev"
private const val WEB_PATH = "/__kemet_room_broadcast__/"

class RoomBroadcastActivity : Activity() {
    private lateinit var web: WebView
    private var permissionRequest: JSONObject? = null
    private var playbackRequest: JSONObject? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        web = WebView(this)
        setContentView(web)
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            web.loadData("حدّث Android System WebView عشان تشغّل بث الصوت.", "text/plain", "UTF-8")
            return
        }
        val assets = WebViewAssetLoader.Builder().setDomain(HOST)
            .addPathHandler(WEB_PATH, WebViewAssetLoader.AssetsPathHandler(this)).build()
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.allowFileAccess = false
        web.settings.allowContentAccess = false
        web.settings.mediaPlaybackRequiresUserGesture = false
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean =
                request.isForMainFrame && (request.url.scheme != "https" || request.url.host != HOST ||
                    !request.url.path.orEmpty().startsWith(WEB_PATH))

            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                val uri = request.url
                if (uri.host == HOST && uri.path.orEmpty().startsWith(WEB_PATH)) {
                    return assets.shouldInterceptRequest(uri)
                }
                return null
            }
        }
        WebViewCompat.addWebMessageListener(web, "KemetAndroidAudio", setOf(ORIGIN)) {
            view, message, _, mainFrame, reply ->
            if (!mainFrame || view.url?.startsWith(ORIGIN + WEB_PATH) != true) return@addWebMessageListener
            RoomAudioService.reply = { reply.postMessage(it.toString()) }
            runCatching { JSONObject(message.data.orEmpty()) }.onSuccess(::command)
        }
        val requestedRoom = intent.data?.takeIf {
            it.scheme == "chatkemet" && it.host == "room-broadcast"
        }?.pathSegments?.singleOrNull()?.takeIf { it.matches(Regex("[A-Za-z0-9_-]{1,40}")) }
        val route = if (requestedRoom == null) "" else "#/voice/$requestedRoom"
        web.loadUrl(ORIGIN + WEB_PATH + "index.html?source=" + getString(R.string.store_source) + route)
    }

    private fun command(request: JSONObject) {
        val action = request.optString("action")
        if (action == "mic" && request.optBoolean("enabled") &&
            Build.VERSION.SDK_INT >= 23 && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            if (permissionRequest != null) {
                RoomAudioService.answer(request, "إذن المايك لسه مفتوح")
                return
            }
            permissionRequest = request
            requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 1)
            return
        }
        if (action == "music") {
            if (Build.VERSION.SDK_INT < 29 || checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                RoomAudioService.answer(request, "مشاركة صوت التطبيقات تحتاج أندرويد 10 أو أحدث وإذن المايك")
                return
            }
            if (playbackRequest != null) {
                RoomAudioService.answer(request, "نافذة إذن الصوت لسه مفتوحة")
                return
            }
            playbackRequest = request
            val manager = getSystemService(MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
            // The selected audio player can change after consent. The service
            // uses the projection for playback audio and creates no display.
            val consent = if (Build.VERSION.SDK_INT >= 34) {
                manager.createScreenCaptureIntent(MediaProjectionConfig.createConfigForDefaultDisplay())
            } else {
                manager.createScreenCaptureIntent()
            }
            startActivityForResult(consent, 2)
            return
        }
        deliver(request)
    }

    private fun deliver(request: JSONObject, projection: Intent? = null) {
        val intent = Intent(this, RoomAudioService::class.java).putExtra("request", request.toString())
        if (projection != null) intent.putExtra("projection", projection)
        try {
            if (Build.VERSION.SDK_INT >= 26 && request.optString("action") == "connect") startForegroundService(intent)
            else startService(intent)
        } catch (_: IllegalStateException) {
            RoomAudioService.answer(request, "ارجع لشات كيمت وافتح الصوت تاني")
        } catch (_: SecurityException) {
            RoomAudioService.answer(request, "أندرويد رفض تشغيل الصوت")
        }
    }

    override fun onRequestPermissionsResult(code: Int, permissions: Array<String>, grants: IntArray) {
        super.onRequestPermissionsResult(code, permissions, grants)
        if (code != 1) return
        val request = permissionRequest ?: return
        permissionRequest = null
        if (grants.firstOrNull() == PackageManager.PERMISSION_GRANTED) deliver(request)
        else RoomAudioService.answer(request, "اسمح باستخدام المايك من إعدادات أندرويد")
    }

    override fun onActivityResult(code: Int, result: Int, data: Intent?) {
        super.onActivityResult(code, result, data)
        if (code != 2) return
        val request = playbackRequest ?: return
        playbackRequest = null
        if (result == RESULT_OK && data != null) deliver(request, data)
        else RoomAudioService.answer(request, "إذن تشغيل صوت التطبيقات اتلغى")
    }

    override fun onDestroy() {
        RoomAudioService.reply = null
        stopService(Intent(this, RoomAudioService::class.java))
        web.destroy()
        super.onDestroy()
    }
}
