package com.ivvo.tv.data

import android.util.Base64
import android.webkit.CookieManager
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import okhttp3.Cookie
import okhttp3.CookieJar
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.sse.EventSource
import okhttp3.sse.EventSourceListener
import okhttp3.sse.EventSources
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit

class AuthRequiredException(message: String) : IOException(message)
class ServerNotFoundException(message: String) : IOException(message)

/**
 * Shares session cookies between Android WebView CookieManager and OkHttp
 * so signing into Google / AI Studio Auth Bridge inside the app unlocks /api/ endpoints.
 */
private class WebViewCookieJar : CookieJar {
    private val cookieManager: CookieManager? = try {
        CookieManager.getInstance()
    } catch (_: Throwable) {
        null
    }

    override fun saveFromResponse(url: HttpUrl, cookies: List<Cookie>) {
        val cm = cookieManager ?: return
        val urlStr = url.toString()
        for (cookie in cookies) {
            cm.setCookie(urlStr, cookie.toString())
        }
    }

    override fun loadForRequest(url: HttpUrl): List<Cookie> {
        val cm = cookieManager ?: return emptyList()
        val raw = cm.getCookie(url.toString()) ?: return emptyList()
        if (raw.isBlank()) return emptyList()

        val result = ArrayList<Cookie>()
        for (pair in raw.split(';')) {
            val trimmed = pair.trim()
            val eqIdx = trimmed.indexOf('=')
            if (eqIdx <= 0) continue
            val name = trimmed.substring(0, eqIdx).trim()
            val value = trimmed.substring(eqIdx + 1).trim()
            if (name.isEmpty()) continue
            try {
                result.add(
                    Cookie.Builder()
                        .name(name)
                        .value(value)
                        .domain(url.host)
                        .path("/")
                        .build()
                )
            } catch (_: Exception) {
                // Ignore malformed cookie entries
            }
        }
        return result
    }
}

class IvvoApiClient {

    private val cookieJar = WebViewCookieJar()

    private val apiClient = OkHttpClient.Builder()
        .cookieJar(cookieJar)
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .writeTimeout(15, TimeUnit.SECONDS)
        .followRedirects(true)
        .build()

    private val sseClient = OkHttpClient.Builder()
        .cookieJar(cookieJar)
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(0, TimeUnit.MILLISECONDS) // Infinite timeout for continuous SSE streaming
        .writeTimeout(15, TimeUnit.SECONDS)
        .pingInterval(15, TimeUnit.SECONDS)
        .retryOnConnectionFailure(true)
        .followRedirects(true)
        .build()

    fun normalizeBaseUrl(raw: String): String {
        val trimmed = raw.trim().trimEnd('/')
        if (trimmed.isEmpty()) return ""
        return if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
            trimmed
        } else {
            "https://$trimmed"
        }
    }

    fun buildHlsProxyUrl(serverBaseUrl: String, streamUrl: String): String {
        val base = normalizeBaseUrl(serverBaseUrl)
        val parsed = "$base/api/hls-proxy".toHttpUrlOrNull() ?: return streamUrl
        return parsed.newBuilder()
            .addQueryParameter("url", streamUrl)
            .build()
            .toString()
    }

    private fun isAuthInterstitial(response: Response): Boolean {
        val finalUrl = response.request.url.toString().lowercase()
        val contentType = response.header("content-type")?.lowercase().orEmpty()
        if (finalUrl.contains("__cookie_check") ||
            finalUrl.contains("applet-auth-bridge") ||
            finalUrl.contains("accounts.google.com")
        ) {
            return true
        }
        // Only treat an HTML response as an auth interstitial if HTTP status is 2xx/3xx/401/403 (never 404/5xx)
        return (response.isSuccessful || response.code == 401 || response.code == 403) &&
            contentType.contains("text/html")
    }

    private fun isContainerWakingUpHtml(body: String): Boolean {
        return body.contains("Please wait while your application starts", ignoreCase = true) ||
            body.contains("issue during the build process", ignoreCase = true)
    }

    suspend fun fetchCatalog(serverBaseUrl: String): Result<CatalogPayload> = withContext(Dispatchers.IO) {
        runCatching {
            val base = normalizeBaseUrl(serverBaseUrl)
            var attempt = 0
            var payload: CatalogPayload? = null
            while (payload == null) {
                val request = Request.Builder()
                    .url("$base/api/channels")
                    .header("Accept", "application/json")
                    .build()

                payload = apiClient.newCall(request).execute().use { response ->
                    val finalUrl = response.request.url.toString().lowercase()
                    val isRedirectAuth = finalUrl.contains("__cookie_check") ||
                        finalUrl.contains("applet-auth-bridge") ||
                        finalUrl.contains("accounts.google.com")

                    if (isRedirectAuth || response.code == 401 || response.code == 403) {
                        throw AuthRequiredException("Требуется вход в Google (AI Studio) для доступа к серверу IVVO")
                    }
                    if (response.code == 404) {
                        throw ServerNotFoundException("Сервер вернул 404 (не найден). Откройте Меню и выберите рабочий адрес сервера.")
                    }
                    val body = response.body?.string().orEmpty()
                    if (isContainerWakingUpHtml(body)) {
                        if (attempt < 2) {
                            return@use null
                        }
                        throw IOException("Dev-сервер AI Studio сейчас запускается. Откройте его в браузере или сделайте Deploy в Cloud Run.")
                    }
                    if (isAuthInterstitial(response)) {
                        throw AuthRequiredException("Требуется вход в Google (AI Studio) для доступа к серверу IVVO")
                    }
                    if (!response.isSuccessful) {
                        throw IOException("HTTP ${response.code} при загрузке каналов")
                    }
                    if (!body.trimStart().startsWith("{")) {
                        throw AuthRequiredException("Сервер вернул страницу входа вместо каталога")
                    }
                    val root = JSONObject(body)

                    val channels = CatalogJsonParser.parseChannels(root.optJSONArray("channels"))
                    val countries = CatalogJsonParser.parseCountries(root.optJSONObject("countries"))
                    val regions = CatalogJsonParser.parseRegions(root.optJSONArray("regions"))

                    if (channels.isEmpty()) {
                        throw IOException("Сервер вернул пустой список каналов")
                    }
                    CatalogPayload(
                        channels = channels,
                        countries = countries,
                        regions = if (regions.isNotEmpty()) regions else FallbackCatalog.regions
                    )
                }

                if (payload == null) {
                    attempt += 1
                    delay(4000L)
                }
            }
            payload
        }
    }

    suspend fun fetchLanguages(serverBaseUrl: String): Result<LanguagesPayload> = withContext(Dispatchers.IO) {
        runCatching {
            val base = normalizeBaseUrl(serverBaseUrl)
            var attempt = 0
            var payload: LanguagesPayload? = null
            while (payload == null) {
                val request = Request.Builder()
                    .url("$base/api/languages")
                    .header("Accept", "application/json")
                    .build()

                payload = apiClient.newCall(request).execute().use { response ->
                    val finalUrl = response.request.url.toString().lowercase()
                    val isRedirectAuth = finalUrl.contains("__cookie_check") ||
                        finalUrl.contains("applet-auth-bridge") ||
                        finalUrl.contains("accounts.google.com")

                    if (isRedirectAuth || response.code == 401 || response.code == 403) {
                        throw AuthRequiredException("Требуется вход в Google (AI Studio) для доступа к языкам")
                    }
                    if (response.code == 404) {
                        throw ServerNotFoundException("Сервер вернул 404 (не найден). Откройте Меню и выберите рабочий адрес сервера.")
                    }
                    val body = response.body?.string().orEmpty()
                    if (isContainerWakingUpHtml(body)) {
                        if (attempt < 2) {
                            return@use null
                        }
                        throw IOException("Dev-сервер AI Studio сейчас запускается. Откройте его в браузере или сделайте Deploy в Cloud Run.")
                    }
                    if (isAuthInterstitial(response)) {
                        throw AuthRequiredException("Требуется вход в Google (AI Studio) для доступа к языкам")
                    }
                    if (!response.isSuccessful) {
                        throw IOException("HTTP ${response.code} при загрузке языков")
                    }
                    if (!body.trimStart().startsWith("{")) {
                        throw AuthRequiredException("Сервер вернул страницу входа вместо списка языков")
                    }
                    val root = JSONObject(body)

                    val languages = CatalogJsonParser.parseLanguages(root.optJSONArray("languages"))
                    val groups = CatalogJsonParser.parseLanguageGroups(root.optJSONArray("groups"))

                    if (languages.isEmpty()) {
                        throw IOException("Сервер вернул пустой список языков")
                    }
                    LanguagesPayload(
                        languages = languages,
                        groups = if (groups.isNotEmpty()) groups else FallbackCatalog.languageGroups
                    )
                }

                if (payload == null) {
                    attempt += 1
                    delay(4000L)
                }
            }
            payload
        }
    }

    suspend fun fetchPlaylistText(playlistUrl: String): Result<String> = withContext(Dispatchers.IO) {
        runCatching {
            val cleanUrl = playlistUrl.trim()
            val parsed = cleanUrl.toHttpUrlOrNull()
                ?: throw IllegalArgumentException("Некорректная ссылка на плейлист")
            val request = Request.Builder()
                .url(parsed)
                .header("Accept", "*/*")
                .build()

            apiClient.newCall(request).execute().use { response ->
                if (!response.isSuccessful) {
                    throw IOException("Не удалось загрузить плейлист (HTTP ${response.code})")
                }
                val bytes = response.body?.bytes()
                    ?: throw IOException("Плейлист пуст")
                if (bytes.size > 4 * 1024 * 1024) {
                    throw IOException("Файл плейлиста слишком большой (> 4 МБ)")
                }
                bytes.toString(Charsets.UTF_8)
            }
        }
    }

    fun openLiveTranslationStream(
        serverBaseUrl: String,
        channel: IptvChannel,
        targetLanguageCode: String,
        onEvent: (TranslationSseEvent) -> Unit
    ): EventSource {
        val base = normalizeBaseUrl(serverBaseUrl)
        val url = "$base/api/live-translation/stream"
            .toHttpUrlOrNull()
            ?.newBuilder()
            ?.addQueryParameter("streamUrl", channel.streamUrl)
            ?.addQueryParameter("channelName", channel.name)
            ?.addQueryParameter("languageCode", channel.languageCode)
            ?.addQueryParameter("targetLanguageCode", targetLanguageCode)
            ?.build()
            ?: throw IllegalArgumentException("Некорректный адрес сервера: $serverBaseUrl")

        val request = Request.Builder()
            .url(url)
            .header("Accept", "text/event-stream")
            .header("Cache-Control", "no-cache")
            .build()

        val factory = EventSources.createFactory(sseClient)
        return factory.newEventSource(request, object : EventSourceListener() {
            @Volatile
            private var handledTerminalResponse = false

            override fun onOpen(eventSource: EventSource, response: Response) {
                if (isAuthInterstitial(response)) {
                    handledTerminalResponse = true
                    val peek = try { response.peekBody(4096).string() } catch (_: Exception) { "" }
                    eventSource.cancel()
                    if (isContainerWakingUpHtml(peek)) {
                        onEvent(
                            TranslationSseEvent.Error(
                                message = "Dev-сервер AI Studio спит или запускается...",
                                fatal = false
                            )
                        )
                    } else {
                        onEvent(
                            TranslationSseEvent.AuthRequired(
                                "Сервер AI Studio требует вход в Google. Нажмите «Войти в Google»."
                            )
                        )
                    }
                }
            }

            override fun onEvent(
                eventSource: EventSource,
                id: String?,
                type: String?,
                data: String
            ) {
                if (handledTerminalResponse || data.isBlank()) return
                try {
                    val json = JSONObject(data)
                    when (json.optString("type")) {
                        "status" -> {
                            onEvent(
                                TranslationSseEvent.Status(
                                    status = json.optString("status", "connecting"),
                                    message = json.optString("message", "")
                                )
                            )
                        }

                        "audio_chunk" -> {
                            val b64 = json.optString("pcm24kBase64", "")
                            if (b64.isNotEmpty()) {
                                val pcmBytes = Base64.decode(b64, Base64.DEFAULT)
                                onEvent(
                                    TranslationSseEvent.AudioChunk(
                                        pcm24k = pcmBytes,
                                        sampleRate = json.optInt("sampleRate", 24000),
                                        targetLanguageCode = json.optString(
                                            "targetLanguageCode",
                                            targetLanguageCode
                                        )
                                    )
                                )
                            }
                        }

                        "interim" -> {
                            val translated = json.optString("translatedText")
                                .ifBlank { json.optString("russianText", "") }
                            val original = json.optString("originalText", "")
                            val timestamp = json.optString("timestamp", "")
                            if (translated.isNotBlank() || original.isNotBlank()) {
                                onEvent(
                                    TranslationSseEvent.Interim(
                                        originalText = original,
                                        translatedText = translated,
                                        timestamp = timestamp
                                    )
                                )
                            }
                        }

                        "segment" -> {
                            val translated = json.optString("translatedText")
                                .ifBlank { json.optString("russianText", "") }
                            val original = json.optString("originalText", "")
                            if (translated.isNotBlank() || original.isNotBlank()) {
                                onEvent(
                                    TranslationSseEvent.Segment(
                                        SubtitleEntry(
                                            id = json.optString(
                                                "id",
                                                "seg-${System.currentTimeMillis()}"
                                            ),
                                            channelName = json.optString("channelName", channel.name),
                                            languageCode = json.optString(
                                                "languageCode",
                                                channel.languageCode
                                            ),
                                            targetLanguageCode = json.optString(
                                                "targetLanguageCode",
                                                targetLanguageCode
                                            ),
                                            targetLanguageLabel = json.optString(
                                                "targetLanguageLabel",
                                                targetLanguageCode.uppercase()
                                            ),
                                            originalText = original,
                                            translatedText = translated,
                                            timestamp = json.optString("timestamp", "")
                                        )
                                    )
                                )
                            }
                        }

                        "error" -> {
                            onEvent(
                                TranslationSseEvent.Error(
                                    message = json.optString("message", "Ошибка перевода"),
                                    fatal = json.optBoolean("fatal", false)
                                )
                            )
                        }
                    }
                } catch (_: Exception) {
                    // Ignore malformed or keepalive SSE frames
                }
            }

            override fun onClosed(eventSource: EventSource) {
                if (handledTerminalResponse) return
                onEvent(TranslationSseEvent.Closed)
            }

            override fun onFailure(
                eventSource: EventSource,
                t: Throwable?,
                response: Response?
            ) {
                if (handledTerminalResponse) return
                if (response != null && isAuthInterstitial(response)) {
                    handledTerminalResponse = true
                    val peek = try { response.peekBody(4096).string() } catch (_: Exception) { "" }
                    if (isContainerWakingUpHtml(peek)) {
                        onEvent(
                            TranslationSseEvent.Error(
                                message = "Dev-сервер AI Studio спит или запускается...",
                                fatal = false
                            )
                        )
                    } else {
                        onEvent(
                            TranslationSseEvent.AuthRequired(
                                "Сервер AI Studio требует авторизацию Google. Нажмите «Войти в Google»."
                            )
                        )
                    }
                    return
                }
                if (response?.code == 404) {
                    onEvent(
                        TranslationSseEvent.Error(
                            message = "Адрес сервера не найден (HTTP 404). Откройте Меню → Сервер перевода IVVO и нажмите «Dev-сервер» или укажите адрес Cloud Run.",
                            fatal = true
                        )
                    )
                    return
                }
                val msg = when {
                    response != null && !response.isSuccessful -> "Сервер вернул HTTP ${response.code}"
                    !t?.message.isNullOrBlank() -> t?.message ?: "Потеряно соединение с сервером"
                    else -> "Потеряно соединение с сервером"
                }
                onEvent(TranslationSseEvent.Error(message = msg, fatal = false))
            }
        })
    }
}
