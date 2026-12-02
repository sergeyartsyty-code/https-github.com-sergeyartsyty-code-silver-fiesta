package com.ivvo.tv.ui

import android.app.Application
import android.content.Context
import android.webkit.CookieManager
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.ivvo.tv.BuildConfig
import com.ivvo.tv.audio.LivePcmAudioPlayer
import com.ivvo.tv.data.AuthRequiredException
import com.ivvo.tv.data.BundledCatalogLoader
import com.ivvo.tv.data.CountryMeta
import com.ivvo.tv.data.FallbackCatalog
import com.ivvo.tv.data.IptvChannel
import com.ivvo.tv.data.IvvoApiClient
import com.ivvo.tv.data.LanguageGroupOption
import com.ivvo.tv.data.RegionOption
import com.ivvo.tv.data.SubtitleEntry
import com.ivvo.tv.data.TargetLanguageOption
import com.ivvo.tv.data.TranslationSseEvent
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import okhttp3.sse.EventSource
import org.json.JSONArray
import org.json.JSONObject
import com.ivvo.tv.data.M3uPlaylistParser

data class IvvoUiState(
    val serverUrl: String = BuildConfig.DEFAULT_SERVER_URL,
    val isLoadingCatalog: Boolean = false,
    val catalogSyncMessage: String? = null,
    val needsServerAuth: Boolean = false,
    val channels: List<IptvChannel> = FallbackCatalog.channels,
    val countries: Map<String, CountryMeta> = emptyMap(),
    val regions: List<RegionOption> = FallbackCatalog.regions,
    val languages: List<TargetLanguageOption> = FallbackCatalog.languages,
    val languageGroups: List<LanguageGroupOption> = FallbackCatalog.languageGroups,
    val activeChannel: IptvChannel = FallbackCatalog.channels.first(),
    val targetLanguageCode: String = "ru",
    val isTranslating: Boolean = false,
    val isTranslatorSpeaking: Boolean = false,
    val isVideoPaused: Boolean = false,
    val isPlaybackStopped: Boolean = false,
    val isFullscreen: Boolean = false,
    val videoZoomFill: Boolean = false,
    val isMuted: Boolean = false,
    val stableAudioBuffer: Boolean = true,
    val translationStatus: String = "",
    val translationError: String? = null,
    val showSubtitles: Boolean = true,
    val originalVolume: Float = 0.85f,
    val voiceoverVolume: Float = 1.0f,
    val useHlsProxy: Boolean = false,
    val interimText: String = "",
    val subtitleLog: List<SubtitleEntry> = emptyList()
) {
    val activeTargetLanguage: TargetLanguageOption
        get() = languages.firstOrNull { it.code.equals(targetLanguageCode, ignoreCase = true) }
            ?: FallbackCatalog.languages.first()

    val customChannelCount: Int
        get() = channels.count { it.isCustom }

    val effectiveVideoVolume: Float
        get() = when {
            isMuted || isPlaybackStopped || isVideoPaused -> 0f
            isTranslating && isTranslatorSpeaking -> (originalVolume * 0.18f).coerceIn(0.03f, 0.22f)
            isTranslating -> (originalVolume * 0.65f).coerceIn(0.08f, originalVolume)
            else -> originalVolume
        }

    val tickerLine: String
        get() {
            val recent = subtitleLog.takeLast(3).map { it.translatedText.trim() }.filter { it.isNotEmpty() }
            val combined = buildString {
                if (recent.isNotEmpty()) {
                    append(recent.joinToString("  •  "))
                }
                val live = interimText.trim()
                if (live.isNotEmpty()) {
                    if (isNotEmpty()) append("  •  ")
                    append(live)
                }
            }
            return if (combined.length > 260) {
                "… " + combined.takeLast(256).trimStart()
            } else {
                combined
            }
        }
}

class IvvoViewModel(application: Application) : AndroidViewModel(application) {

    companion object {
        private const val PREFS_NAME = "ivvo_android_prefs"
        private const val KEY_SERVER_URL = "server_url"
        private const val KEY_LAST_DEFAULT_SERVER_URL = "last_default_server_url"
        private const val KEY_SERVER_URL_V3_MIGRATED = "server_url_v3_migrated"
        private const val EXPIRED_PRE_HOST = "ais-pre-xvrwhhbunlnrrku4p2uq3b-153567838416.europe-west2.run.app"
        private const val KEY_TARGET_LANG = "target_lang"
        private const val KEY_LAST_CHANNEL_ID = "last_channel_id"
        private const val KEY_USE_PROXY = "use_hls_proxy"
        private const val KEY_SHOW_SUBTITLES = "show_subtitles"
        private const val KEY_STABLE_BUFFER = "stable_audio_buffer"
        private const val KEY_CUSTOM_CHANNELS = "custom_channels_json"
    }

    private val prefs = application.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    private val apiClient = IvvoApiClient()

    private fun resolveInitialServerUrl(): String {
        val currentDefault = BuildConfig.DEFAULT_SERVER_URL.trim()
        val lastDefault = prefs.getString(KEY_LAST_DEFAULT_SERVER_URL, null)?.trim().orEmpty()
        val saved = prefs.getString(KEY_SERVER_URL, null)?.trim().orEmpty()

        // If the APK was rebuilt with a new DEFAULT_SERVER_URL (e.g. permanent Cloud Run URL),
        // automatically switch existing installs to that new default server URL.
        if (lastDefault != currentDefault) {
            prefs.edit()
                .putString(KEY_LAST_DEFAULT_SERVER_URL, currentDefault)
                .putString(KEY_SERVER_URL, currentDefault)
                .putBoolean(KEY_SERVER_URL_V3_MIGRATED, true)
                .apply()
            return currentDefault
        }

        val migrated = prefs.getBoolean(KEY_SERVER_URL_V3_MIGRATED, false)
        if (!migrated) {
            prefs.edit().putBoolean(KEY_SERVER_URL_V3_MIGRATED, true).apply()
            if (saved.contains(EXPIRED_PRE_HOST, ignoreCase = true) || saved.isBlank()) {
                prefs.edit().putString(KEY_SERVER_URL, currentDefault).apply()
                return currentDefault
            }
        }
        return saved.takeIf { it.isNotBlank() } ?: currentDefault
    }

    private val initialStableBuffer = prefs.getBoolean(KEY_STABLE_BUFFER, true)
    private val customChannels = loadSavedCustomChannels().toMutableList()
    private val initialBundled = BundledCatalogLoader.loadFromAssets(application)
    private val initialChannels = mergeCatalogWithCustom(initialBundled.channels, customChannels)
    private val initialLastChannelId = prefs.getString(KEY_LAST_CHANNEL_ID, null)
    private val initialActiveChannel = initialChannels.firstOrNull { it.id == initialLastChannelId }
        ?: initialChannels.firstOrNull()
        ?: FallbackCatalog.channels.first()

    private val _uiState = MutableStateFlow(
        IvvoUiState(
            serverUrl = resolveInitialServerUrl(),
            channels = initialChannels,
            countries = initialBundled.countries,
            regions = ensureCustomRegion(initialBundled.regions),
            languages = initialBundled.languages,
            languageGroups = initialBundled.languageGroups,
            activeChannel = initialActiveChannel,
            targetLanguageCode = prefs.getString(KEY_TARGET_LANG, "ru") ?: "ru",
            useHlsProxy = prefs.getBoolean(KEY_USE_PROXY, false),
            showSubtitles = prefs.getBoolean(KEY_SHOW_SUBTITLES, true),
            stableAudioBuffer = initialStableBuffer
        )
    )
    val uiState: StateFlow<IvvoUiState> = _uiState.asStateFlow()

    private val audioPlayer = LivePcmAudioPlayer(
        sampleRateHz = 24000,
        onSpeakingStateChanged = { speaking ->
            _uiState.update { it.copy(isTranslatorSpeaking = speaking) }
        }
    ).apply {
        setStableMode(initialStableBuffer)
    }

    private var activeEventSource: EventSource? = null
    private var reconnectJob: Job? = null
    private var reconnectAttempt = 0
    private var sessionToken = 0L
    private var pendingTranslateAfterAuth = false

    init {
        refreshCatalogAndLanguages()
    }

    fun dismissTranslationError() {
        _uiState.update { it.copy(translationError = null, needsServerAuth = false) }
    }

    fun getPlaybackUrl(channel: IptvChannel): String {
        val state = _uiState.value
        return if (state.useHlsProxy) {
            apiClient.buildHlsProxyUrl(state.serverUrl, channel.streamUrl)
        } else {
            channel.streamUrl
        }
    }

    fun refreshCatalogAndLanguages() {
        val baseUrl = _uiState.value.serverUrl
        viewModelScope.launch {
            _uiState.update { it.copy(isLoadingCatalog = true, catalogSyncMessage = null) }

            val catalogResult = apiClient.fetchCatalog(baseUrl)
            val languagesResult = apiClient.fetchLanguages(baseUrl)
            val authNeeded = catalogResult.exceptionOrNull() is AuthRequiredException ||
                languagesResult.exceptionOrNull() is AuthRequiredException

            val savedChannelId = prefs.getString(KEY_LAST_CHANNEL_ID, null)

            _uiState.update { current ->
                val baseChannels = catalogResult.getOrNull()?.channels
                    ?: current.channels.filterNot { it.isCustom }
                val channels = mergeCatalogWithCustom(baseChannels, customChannels)
                val countries = catalogResult.getOrNull()?.countries ?: current.countries
                val regions = ensureCustomRegion(catalogResult.getOrNull()?.regions ?: current.regions)
                val languages = languagesResult.getOrNull()?.languages ?: current.languages
                val groups = languagesResult.getOrNull()?.groups ?: current.languageGroups

                val resolvedChannel = channels.firstOrNull { it.id == current.activeChannel.id }
                    ?: channels.firstOrNull { it.id == savedChannelId }
                    ?: channels.firstOrNull()
                    ?: current.activeChannel

                val syncNote = when {
                    catalogResult.isSuccess && languagesResult.isSuccess ->
                        "Синхронизировано: ${channels.size} каналов · ${languages.size} языков"
                    authNeeded ->
                        "Сервер AI Studio ждёт вход в Google-аккаунт (нажмите кнопку входа)"
                    catalogResult.isFailure ->
                        "Локальный каталог (${catalogResult.exceptionOrNull()?.message ?: "нет связи с сервером"})"
                    else -> null
                }

                current.copy(
                    isLoadingCatalog = false,
                    needsServerAuth = authNeeded,
                    catalogSyncMessage = syncNote,
                    channels = channels,
                    countries = countries,
                    regions = regions,
                    languages = languages,
                    languageGroups = groups,
                    activeChannel = resolvedChannel
                )
            }
        }
    }

    fun addCustomChannel(
        name: String,
        streamUrl: String,
        languageCode: String,
        country: String,
        category: String
    ): String? {
        val cleanName = name.trim()
        val cleanUrl = streamUrl.trim()
        if (cleanName.length < 2) {
            return "Введите название канала (минимум 2 символа)"
        }
        if (!M3uPlaylistParser.isSupportedStreamUrl(cleanUrl)) {
            return "Укажите корректную ссылку http://, https://, rtmp:// или rtsp://"
        }

        val langMeta = FallbackCatalog.sourceLanguages.firstOrNull { it.code == languageCode }
            ?: FallbackCatalog.sourceLanguages.first()
        val nextNum = (_uiState.value.channels.maxOfOrNull { it.number } ?: 900) + 1
        val newChannel = IptvChannel(
            id = "custom-${System.currentTimeMillis()}-${(100..999).random()}",
            number = nextNum,
            name = cleanName,
            country = country.trim().ifBlank { langMeta.defaultCountry },
            countryCode = "CUSTOM",
            region = "CUSTOM",
            city = "Свой поток",
            languageCode = langMeta.code,
            languageName = langMeta.label,
            category = category.trim().ifBlank { "Пользовательский" },
            streamUrl = cleanUrl,
            resolution = "HLS / IPTV",
            currentProgram = "$cleanName — Прямой эфир",
            isCustom = true
        )

        customChannels.add(0, newChannel)
        persistCustomChannels()
        applyCustomChannelsToState()
        selectChannel(newChannel)
        return null
    }

    fun importM3uText(m3uText: String): Result<Int> {
        val clean = m3uText.trim()
        if (clean.isEmpty()) {
            return Result.failure(IllegalArgumentException("Вставьте содержимое плейлиста M3U или ссылки"))
        }
        val startNum = (_uiState.value.channels.maxOfOrNull { it.number } ?: 900) + 1
        val parsed = M3uPlaylistParser.parse(clean, startNumber = startNum)
        if (parsed.isEmpty()) {
            return Result.failure(IllegalArgumentException("В тексте не найдено ссылок на потоки (http/https/rtmp)"))
        }
        return appendImportedChannels(parsed)
    }

    fun importM3uFromUrl(url: String, onDone: (Result<Int>) -> Unit) {
        val cleanUrl = url.trim()
        if (!M3uPlaylistParser.isSupportedStreamUrl(cleanUrl)) {
            onDone(Result.failure(IllegalArgumentException("Ссылка должна начинаться с http:// или https://")))
            return
        }
        viewModelScope.launch {
            val fetchRes = apiClient.fetchPlaylistText(cleanUrl)
            val finalRes = fetchRes.fold(
                onSuccess = { body ->
                    val startNum = (_uiState.value.channels.maxOfOrNull { it.number } ?: 900) + 1
                    if (M3uPlaylistParser.isMediaSegmentPlaylist(body)) {
                        // The URL itself is a playable HLS stream rather than an M3U channel list
                        val inferredName = cleanUrl
                            .substringBefore('?')
                            .trimEnd('/')
                            .substringAfterLast('/')
                            .substringBeforeLast('.')
                            .ifBlank { "Мой поток HLS" }
                            .take(40)
                        val single = IptvChannel(
                            id = "custom-${System.currentTimeMillis()}",
                            number = startNum,
                            name = inferredName,
                            country = "Мои каналы",
                            countryCode = "CUSTOM",
                            region = "CUSTOM",
                            city = "Свой поток",
                            languageCode = "AUTO",
                            languageName = "Авто",
                            category = "HLS Поток",
                            streamUrl = cleanUrl,
                            resolution = "HLS",
                            currentProgram = "$inferredName — Прямой эфир",
                            isCustom = true
                        )
                        appendImportedChannels(listOf(single))
                    } else {
                        val parsed = M3uPlaylistParser.parse(body, startNumber = startNum)
                        if (parsed.isEmpty()) {
                            Result.failure(IllegalArgumentException("В плейлисте по ссылке не найдено каналов"))
                        } else {
                            appendImportedChannels(parsed)
                        }
                    }
                },
                onFailure = { err -> Result.failure(err) }
            )
            onDone(finalRes)
        }
    }

    fun deleteCustomChannel(channelId: String) {
        val removed = customChannels.removeAll { it.id == channelId }
        if (!removed) return
        persistCustomChannels()
        applyCustomChannelsToState()
    }

    fun clearCustomChannels() {
        if (customChannels.isEmpty()) return
        customChannels.clear()
        persistCustomChannels()
        applyCustomChannelsToState()
    }

    private fun appendImportedChannels(parsed: List<IptvChannel>): Result<Int> {
        val existingUrls = _uiState.value.channels.map { it.streamUrl.trim() }.toHashSet()
        val uniqueNew = parsed.filter { existingUrls.add(it.streamUrl.trim()) }
        if (uniqueNew.isEmpty()) {
            return Result.failure(IllegalArgumentException("Все каналы из этого списка уже добавлены"))
        }
        customChannels.addAll(0, uniqueNew)
        persistCustomChannels()
        applyCustomChannelsToState()
        selectChannel(uniqueNew.first())
        return Result.success(uniqueNew.size)
    }

    private fun applyCustomChannelsToState() {
        _uiState.update { current ->
            val baseChannels = current.channels.filterNot { it.isCustom }
            val merged = mergeCatalogWithCustom(baseChannels, customChannels)
            val resolvedActive = merged.firstOrNull { it.id == current.activeChannel.id }
                ?: merged.firstOrNull()
                ?: current.activeChannel
            current.copy(
                channels = merged,
                regions = ensureCustomRegion(current.regions),
                activeChannel = resolvedActive
            )
        }
    }

    private fun ensureCustomRegion(regions: List<RegionOption>): List<RegionOption> {
        if (regions.any { it.id == "CUSTOM" }) return regions
        val mutable = regions.toMutableList()
        val insertIdx = if (mutable.firstOrNull()?.id == "ALL") 1 else 0
        mutable.add(insertIdx, FallbackCatalog.customRegion)
        return mutable
    }

    private fun mergeCatalogWithCustom(
        baseChannels: List<IptvChannel>,
        savedCustom: List<IptvChannel>
    ): List<IptvChannel> {
        if (savedCustom.isEmpty()) return baseChannels
        val seenUrls = baseChannels.mapTo(HashSet()) { it.streamUrl }
        val filteredCustom = savedCustom.filter { seenUrls.add(it.streamUrl) }
        return baseChannels + filteredCustom
    }

    private fun loadSavedCustomChannels(): List<IptvChannel> {
        val raw = prefs.getString(KEY_CUSTOM_CHANNELS, null) ?: return emptyList()
        return try {
            val arr = JSONArray(raw)
            val list = ArrayList<IptvChannel>(arr.length())
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                val url = o.optString("streamUrl", "").trim()
                val name = o.optString("name", "").trim()
                if (url.isEmpty() || name.isEmpty()) continue
                list.add(
                    IptvChannel(
                        id = o.optString("id", "custom-$i"),
                        number = o.optInt("number", 900 + i),
                        name = name,
                        country = o.optString("country", "Мои каналы"),
                        countryCode = "CUSTOM",
                        region = "CUSTOM",
                        city = o.optString("city", "Свой поток"),
                        languageCode = o.optString("languageCode", "AUTO"),
                        languageName = o.optString("languageName", "Авто"),
                        category = o.optString("category", "Пользовательский"),
                        streamUrl = url,
                        resolution = o.optString("resolution", "HLS / IPTV"),
                        currentProgram = o.optString("currentProgram", "$name — Прямой эфир"),
                        isCustom = true
                    )
                )
            }
            list
        } catch (_: Exception) {
            emptyList()
        }
    }

    private fun persistCustomChannels() {
        try {
            val arr = JSONArray()
            for (ch in customChannels) {
                arr.put(
                    JSONObject().apply {
                        put("id", ch.id)
                        put("number", ch.number)
                        put("name", ch.name)
                        put("country", ch.country)
                        put("city", ch.city)
                        put("languageCode", ch.languageCode)
                        put("languageName", ch.languageName)
                        put("category", ch.category)
                        put("streamUrl", ch.streamUrl)
                        put("resolution", ch.resolution)
                        put("currentProgram", ch.currentProgram)
                    }
                )
            }
            prefs.edit().putString(KEY_CUSTOM_CHANNELS, arr.toString()).apply()
        } catch (_: Exception) {
            // ignore storage errors
        }
    }

    fun onGoogleAuthCompleted() {
        try {
            CookieManager.getInstance().flush()
        } catch (_: Throwable) {
            // ignore
        }
        val shouldStartTranslation = pendingTranslateAfterAuth
        pendingTranslateAfterAuth = false
        _uiState.update {
            it.copy(
                needsServerAuth = false,
                translationError = null
            )
        }
        refreshCatalogAndLanguages()
        if (shouldStartTranslation) {
            startLiveTranslation()
        }
    }

    fun selectChannel(channel: IptvChannel) {
        val wasTranslating = _uiState.value.isTranslating
        prefs.edit().putString(KEY_LAST_CHANNEL_ID, channel.id).apply()

        _uiState.update {
            it.copy(
                activeChannel = channel,
                isVideoPaused = false,
                isPlaybackStopped = false,
                interimText = "",
                translationError = null
            )
        }
        audioPlayer.setPaused(false)

        if (wasTranslating) {
            startLiveTranslation()
        }
    }

    fun previousChannel() {
        val list = _uiState.value.channels
        if (list.isEmpty()) return
        val idx = list.indexOfFirst { it.id == _uiState.value.activeChannel.id }
        val prevIdx = if (idx <= 0) list.lastIndex else idx - 1
        selectChannel(list[prevIdx])
    }

    fun nextChannel() {
        val list = _uiState.value.channels
        if (list.isEmpty()) return
        val idx = list.indexOfFirst { it.id == _uiState.value.activeChannel.id }
        val nextIdx = if (idx < 0 || idx >= list.lastIndex) 0 else idx + 1
        selectChannel(list[nextIdx])
    }

    fun toggleVideoPause() {
        val state = _uiState.value
        if (state.isPlaybackStopped) {
            resumePlayback()
            return
        }
        val nextPaused = !state.isVideoPaused
        audioPlayer.setPaused(nextPaused)
        _uiState.update { it.copy(isVideoPaused = nextPaused) }
    }

    fun stopAllPlayback() {
        stopLiveTranslation()
        _uiState.update {
            it.copy(
                isPlaybackStopped = true,
                isVideoPaused = false
            )
        }
    }

    fun resumePlayback() {
        audioPlayer.setPaused(false)
        _uiState.update {
            it.copy(
                isPlaybackStopped = false,
                isVideoPaused = false
            )
        }
    }

    fun toggleFullscreen() {
        _uiState.update { it.copy(isFullscreen = !it.isFullscreen) }
    }

    fun setFullscreen(enabled: Boolean) {
        _uiState.update { it.copy(isFullscreen = enabled) }
    }

    fun toggleVideoZoom() {
        _uiState.update { it.copy(videoZoomFill = !it.videoZoomFill) }
    }

    fun toggleMute() {
        val nextMuted = !_uiState.value.isMuted
        audioPlayer.setVolume(if (nextMuted) 0f else _uiState.value.voiceoverVolume)
        _uiState.update { it.copy(isMuted = nextMuted) }
    }

    fun setStableAudioBuffer(stable: Boolean) {
        prefs.edit().putBoolean(KEY_STABLE_BUFFER, stable).apply()
        audioPlayer.setStableMode(stable)
        _uiState.update { it.copy(stableAudioBuffer = stable) }
    }

    fun selectTargetLanguage(code: String) {
        val wasTranslating = _uiState.value.isTranslating
        prefs.edit().putString(KEY_TARGET_LANG, code).apply()

        _uiState.update {
            it.copy(
                targetLanguageCode = code,
                interimText = "",
                translationError = null
            )
        }

        if (wasTranslating) {
            startLiveTranslation()
        }
    }

    fun toggleTranslation() {
        if (_uiState.value.isTranslating) {
            stopLiveTranslation()
        } else {
            startLiveTranslation()
        }
    }

    fun toggleSubtitles() {
        val next = !_uiState.value.showSubtitles
        prefs.edit().putBoolean(KEY_SHOW_SUBTITLES, next).apply()
        _uiState.update { it.copy(showSubtitles = next) }
    }

    fun setOriginalVolume(value: Float) {
        val clamped = value.coerceIn(0f, 1f)
        _uiState.update { it.copy(originalVolume = clamped, isMuted = false) }
    }

    fun setVoiceoverVolume(value: Float) {
        val clamped = value.coerceIn(0f, 1f)
        audioPlayer.setVolume(if (_uiState.value.isMuted) 0f else clamped)
        _uiState.update { it.copy(voiceoverVolume = clamped) }
    }

    fun setUseHlsProxy(enabled: Boolean) {
        prefs.edit().putBoolean(KEY_USE_PROXY, enabled).apply()
        _uiState.update { it.copy(useHlsProxy = enabled) }
    }

    fun updateServerUrl(newUrl: String) {
        val normalized = apiClient.normalizeBaseUrl(newUrl)
        if (normalized.isBlank()) return
        val wasTranslating = _uiState.value.isTranslating
        prefs.edit().putString(KEY_SERVER_URL, normalized).apply()
        _uiState.update {
            it.copy(
                serverUrl = normalized,
                translationError = null,
                needsServerAuth = false
            )
        }
        refreshCatalogAndLanguages()
        if (wasTranslating) {
            startLiveTranslation()
        }
    }

    fun clearSubtitleLog() {
        _uiState.update { it.copy(subtitleLog = emptyList(), interimText = "") }
    }

    fun startLiveTranslation() {
        stopConnectionOnly()
        reconnectAttempt = 0
        pendingTranslateAfterAuth = false
        val currentToken = ++sessionToken
        val state = _uiState.value

        audioPlayer.setStableMode(state.stableAudioBuffer)
        audioPlayer.setVolume(if (state.isMuted) 0f else state.voiceoverVolume)
        audioPlayer.start()
        audioPlayer.setPaused(false)

        _uiState.update {
            it.copy(
                isTranslating = true,
                isPlaybackStopped = false,
                isVideoPaused = false,
                translationError = null,
                interimText = "",
                translationStatus = "Подключение к эфиру «${state.activeChannel.name}»..."
            )
        }

        openSseSession(currentToken)
    }

    fun stopLiveTranslation() {
        sessionToken++
        pendingTranslateAfterAuth = false
        stopConnectionOnly()
        audioPlayer.stop()
        _uiState.update {
            it.copy(
                isTranslating = false,
                isTranslatorSpeaking = false,
                translationStatus = "",
                interimText = ""
            )
        }
    }

    private fun stopConnectionOnly() {
        reconnectJob?.cancel()
        reconnectJob = null
        try {
            activeEventSource?.cancel()
        } catch (_: Exception) {
            // ignore
        }
        activeEventSource = null
    }

    private fun openSseSession(token: Long) {
        if (token != sessionToken) return
        val state = _uiState.value

        try {
            activeEventSource = apiClient.openLiveTranslationStream(
                serverBaseUrl = state.serverUrl,
                channel = state.activeChannel,
                targetLanguageCode = state.targetLanguageCode
            ) { event ->
                if (token != sessionToken) return@openLiveTranslationStream
                handleSseEvent(token, event)
            }
        } catch (e: Exception) {
            _uiState.update {
                it.copy(
                    isTranslating = false,
                    translationError = e.message ?: "Некорректный адрес сервера IVVO"
                )
            }
            audioPlayer.stop()
        }
    }

    private fun handleSseEvent(token: Long, event: TranslationSseEvent) {
        when (event) {
            is TranslationSseEvent.Status -> {
                reconnectAttempt = 0
                _uiState.update {
                    it.copy(
                        needsServerAuth = false,
                        translationStatus = event.message,
                        translationError = null
                    )
                }
            }

            is TranslationSseEvent.AudioChunk -> {
                reconnectAttempt = 0
                audioPlayer.enqueue(event.pcm24k)
            }

            is TranslationSseEvent.Interim -> {
                val text = event.translatedText.ifBlank { event.originalText }
                _uiState.update { it.copy(interimText = text) }
            }

            is TranslationSseEvent.Segment -> {
                _uiState.update { current ->
                    val updatedLog = (current.subtitleLog + event.entry).takeLast(60)
                    current.copy(
                        subtitleLog = updatedLog,
                        interimText = ""
                    )
                }
            }

            is TranslationSseEvent.AuthRequired -> {
                sessionToken++
                pendingTranslateAfterAuth = true
                stopConnectionOnly()
                audioPlayer.stop()
                _uiState.update {
                    it.copy(
                        isTranslating = false,
                        isTranslatorSpeaking = false,
                        needsServerAuth = true,
                        translationError = event.message
                    )
                }
            }

            is TranslationSseEvent.Error -> {
                val isWakeSplash = event.message.contains("спит", ignoreCase = true) ||
                    event.message.contains("просыпается", ignoreCase = true)
                if (event.fatal || (isWakeSplash && reconnectAttempt >= 3)) {
                    sessionToken++
                    stopConnectionOnly()
                    audioPlayer.stop()
                    val finalMsg = if (isWakeSplash) {
                        "Dev-сервер AI Studio сейчас спит. Откройте проект в AI Studio в браузере (чтобы сервер проснулся) или сделайте Deploy в Cloud Run и укажите постоянный URL в Меню."
                    } else {
                        event.message
                    }
                    _uiState.update {
                        it.copy(
                            isTranslating = false,
                            isTranslatorSpeaking = false,
                            translationStatus = "",
                            translationError = finalMsg
                        )
                    }
                } else {
                    _uiState.update { it.copy(translationError = event.message) }
                    scheduleReconnect(token)
                }
            }

            TranslationSseEvent.Closed -> {
                if (_uiState.value.isTranslating && token == sessionToken) {
                    scheduleReconnect(token)
                }
            }
        }
    }

    private fun scheduleReconnect(token: Long) {
        if (token != sessionToken || !_uiState.value.isTranslating) return
        stopConnectionOnly()
        reconnectAttempt += 1
        val delayMs = (1500L * reconnectAttempt).coerceAtMost(8000L)

        _uiState.update {
            it.copy(translationStatus = "Переподключение к переводу ($reconnectAttempt)...")
        }

        reconnectJob = viewModelScope.launch {
            delay(delayMs)
            if (token == sessionToken && _uiState.value.isTranslating) {
                openSseSession(token)
            }
        }
    }

    override fun onCleared() {
        super.onCleared()
        stopLiveTranslation()
    }
}
