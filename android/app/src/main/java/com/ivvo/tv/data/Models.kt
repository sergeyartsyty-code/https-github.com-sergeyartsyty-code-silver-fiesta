package com.ivvo.tv.data

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

data class IptvChannel(
    val id: String,
    val number: Int,
    val name: String,
    val country: String,
    val countryCode: String,
    val region: String,
    val city: String,
    val languageCode: String,
    val languageName: String,
    val category: String,
    val streamUrl: String,
    val resolution: String,
    val currentProgram: String,
    val isCustom: Boolean = false
)

data class BroadcastLanguageOption(
    val code: String,
    val label: String,
    val defaultCountry: String
)

data class CountryMeta(
    val code: String,
    val nameRu: String,
    val nameEn: String,
    val region: String,
    val order: Int
)

data class RegionOption(
    val id: String,
    val labelRu: String,
    val labelEn: String
)

data class TargetLanguageOption(
    val code: String,
    val shortCode: String,
    val name: String,
    val englishName: String,
    val nativeName: String,
    val group: String,
    val rtl: Boolean = false
)

data class LanguageGroupOption(
    val id: String,
    val labelRu: String,
    val labelEn: String
)

data class SubtitleEntry(
    val id: String,
    val channelName: String,
    val languageCode: String,
    val targetLanguageCode: String,
    val targetLanguageLabel: String,
    val originalText: String,
    val translatedText: String,
    val timestamp: String
)

data class CatalogPayload(
    val channels: List<IptvChannel>,
    val countries: Map<String, CountryMeta>,
    val regions: List<RegionOption>
)

data class LanguagesPayload(
    val languages: List<TargetLanguageOption>,
    val groups: List<LanguageGroupOption>
)

sealed interface TranslationSseEvent {
    data class Status(val status: String, val message: String) : TranslationSseEvent
    data class AudioChunk(val pcm24k: ByteArray, val sampleRate: Int, val targetLanguageCode: String) : TranslationSseEvent
    data class Interim(val originalText: String, val translatedText: String, val timestamp: String) : TranslationSseEvent
    data class Segment(val entry: SubtitleEntry) : TranslationSseEvent
    data class AuthRequired(val message: String) : TranslationSseEvent
    data class Error(val message: String, val fatal: Boolean) : TranslationSseEvent
    data object Closed : TranslationSseEvent
}

object FallbackCatalog {
    val customRegion = RegionOption("CUSTOM", "Мои каналы", "My Channels")

    val regions: List<RegionOption> = listOf(
        RegionOption("ALL", "Все", "All"),
        customRegion,
        RegionOption("RU_CIS", "Россия и СНГ", "Russia & CIS"),
        RegionOption("EUROPE", "Европа", "Europe"),
        RegionOption("AMERICAS", "Америка", "Americas"),
        RegionOption("ASIA_OCEANIA", "Азия и Океания", "Asia & Oceania"),
        RegionOption("MIDDLE_EAST_ARAB", "Ближний Восток", "Middle East & Arab"),
        RegionOption("AFRICA", "Африка", "Africa")
    )

    val sourceLanguages: List<BroadcastLanguageOption> = listOf(
        BroadcastLanguageOption("AUTO", "Авто", "Мои каналы"),
        BroadcastLanguageOption("EN", "EN · Английский", "Международный"),
        BroadcastLanguageOption("RU", "RU · Русский", "Россия"),
        BroadcastLanguageOption("DE", "DE · Немецкий", "Германия"),
        BroadcastLanguageOption("ES", "ES · Испанский", "Испания"),
        BroadcastLanguageOption("FR", "FR · Французский", "Франция"),
        BroadcastLanguageOption("IT", "IT · Итальянский", "Италия"),
        BroadcastLanguageOption("PT", "PT · Португальский", "Португалия"),
        BroadcastLanguageOption("TR", "TR · Турецкий", "Турция"),
        BroadcastLanguageOption("AR", "AR · Арабский", "ОАЭ"),
        BroadcastLanguageOption("ZH", "ZH · Китайский", "Китай"),
        BroadcastLanguageOption("JA", "JA · Японский", "Япония"),
        BroadcastLanguageOption("KO", "KO · Корейский", "Южная Корея"),
        BroadcastLanguageOption("UK", "UK · Украинский", "Украина"),
        BroadcastLanguageOption("PL", "PL · Польский", "Польша"),
        BroadcastLanguageOption("HI", "HI · Хинди", "Индия")
    )

    val channels: List<IptvChannel> = listOf(
        IptvChannel(
            id = "ch-en-dw-news",
            number = 101,
            name = "DW English HD",
            country = "Германия",
            countryCode = "DE",
            region = "EUROPE",
            city = "Берлин",
            languageCode = "EN",
            languageName = "Английский",
            category = "Международные новости",
            streamUrl = "https://dwamdstream102.akamaized.net/hls/live/2015525/dwstream102/index.m3u8",
            resolution = "1080p HLS",
            currentProgram = "DW English HD — Прямой эфир"
        ),
        IptvChannel(
            id = "ch-en-france24",
            number = 108,
            name = "France 24 English HD",
            country = "Франция",
            countryCode = "FR",
            region = "EUROPE",
            city = "Париж",
            languageCode = "EN",
            languageName = "Английский",
            category = "Мировой эфир",
            streamUrl = "https://amg00106-france24-france24-samsunguk-qvpp8.amagi.tv/playlist/amg00106-france24-france24-samsunguk/playlist.m3u8",
            resolution = "1080p HLS",
            currentProgram = "France 24 English Live"
        ),
        IptvChannel(
            id = "ch-fr-tv5monde",
            number = 104,
            name = "TV5Monde Info FR",
            country = "Франция",
            countryCode = "FR",
            region = "EUROPE",
            city = "Париж",
            languageCode = "FR",
            languageName = "Французский",
            category = "Информационный канал",
            streamUrl = "https://ott.tv5monde.com/Content/HLS/Live/channel(info)/variant.m3u8",
            resolution = "1080p HLS",
            currentProgram = "TV5Monde Info Direct"
        ),
        IptvChannel(
            id = "ch-es-dw-espanol",
            number = 103,
            name = "DW Español 24h",
            country = "Испания",
            countryCode = "ES",
            region = "EUROPE",
            city = "Мадрид / Берлин",
            languageCode = "ES",
            languageName = "Испанский",
            category = "Испаноязычный эфир",
            streamUrl = "https://dwamdstream104.akamaized.net/hls/live/2015530/dwstream104/index.m3u8",
            resolution = "1080p HLS",
            currentProgram = "DW Noticias"
        ),
        IptvChannel(
            id = "ch-de-tagesschau24",
            number = 102,
            name = "ARD Tagesschau24 HD",
            country = "Германия",
            countryCode = "DE",
            region = "EUROPE",
            city = "Гамбург",
            languageCode = "DE",
            languageName = "Немецкий",
            category = "Новости Германии",
            streamUrl = "https://tagesschau.akamaized.net/hls/live/2020115/tagesschau/tagesschau_1/master.m3u8",
            resolution = "1080p50 HLS",
            currentProgram = "Tagesschau24 Live"
        ),
        IptvChannel(
            id = "ch-ar-alarabiya",
            number = 106,
            name = "Al Arabiya News HD",
            country = "ОАЭ",
            countryCode = "AE",
            region = "MIDDLE_EAST_ARAB",
            city = "Дубай",
            languageCode = "AR",
            languageName = "Арабский",
            category = "Ближний Восток и мир",
            streamUrl = "https://live.alarabiya.net/alarabiapublish/alarabiya.smil/playlist.m3u8",
            resolution = "1080p HLS",
            currentProgram = "Al Arabiya Live"
        )
    )

    val languageGroups: List<LanguageGroupOption> = listOf(
        LanguageGroupOption("popular", "Популярные языки", "Popular Languages"),
        LanguageGroupOption("cis", "СНГ и Балтия", "CIS & Baltics"),
        LanguageGroupOption("europe", "Европа", "Europe"),
        LanguageGroupOption("asia", "Азия и Океания", "Asia & Oceania"),
        LanguageGroupOption("middle_east", "Ближний Восток", "Middle East"),
        LanguageGroupOption("africa", "Африка", "Africa")
    )

    val languages: List<TargetLanguageOption> = listOf(
        TargetLanguageOption("ru", "RU", "Русский", "Russian", "Русский", "popular"),
        TargetLanguageOption("en", "EN", "Английский", "English", "English", "popular"),
        TargetLanguageOption("es", "ES", "Испанский", "Spanish", "Español", "popular"),
        TargetLanguageOption("de", "DE", "Немецкий", "German", "Deutsch", "popular"),
        TargetLanguageOption("fr", "FR", "Французский", "French", "Français", "popular"),
        TargetLanguageOption("it", "IT", "Итальянский", "Italian", "Italiano", "popular"),
        TargetLanguageOption("pt", "PT", "Португальский", "Portuguese", "Português", "popular"),
        TargetLanguageOption("zh", "ZH", "Китайский (упр.)", "Chinese", "中文", "popular"),
        TargetLanguageOption("ja", "JA", "Японский", "Japanese", "日本語", "popular"),
        TargetLanguageOption("ko", "KO", "Корейский", "Korean", "한국어", "popular"),
        TargetLanguageOption("ar", "AR", "Арабский", "Arabic", "العربية", "popular", rtl = true),
        TargetLanguageOption("tr", "TR", "Турецкий", "Turkish", "Türkçe", "popular"),
        TargetLanguageOption("hi", "HI", "Хинди", "Hindi", "हिन्दी", "popular"),
        TargetLanguageOption("uk", "UK", "Украинский", "Ukrainian", "Українська", "cis"),
        TargetLanguageOption("kk", "KK", "Казахский", "Kazakh", "Қазақша", "cis"),
        TargetLanguageOption("pl", "PL", "Польский", "Polish", "Polski", "europe")
    )
}

object M3uPlaylistParser {
    private val groupRegex = Regex("""group-title="([^"]+)"""", RegexOption.IGNORE_CASE)
    private val langRegex = Regex("""tvg-language="([^"]+)"""", RegexOption.IGNORE_CASE)

    fun isMediaSegmentPlaylist(text: String): Boolean {
        return text.contains("#EXT-X-TARGETDURATION", ignoreCase = true) ||
            text.contains("#EXT-X-STREAM-INF", ignoreCase = true) ||
            text.contains("#EXT-X-MEDIA-SEQUENCE", ignoreCase = true)
    }

    fun isSupportedStreamUrl(url: String): Boolean {
        val lower = url.trim().lowercase()
        return lower.startsWith("http://") ||
            lower.startsWith("https://") ||
            lower.startsWith("rtmp://") ||
            lower.startsWith("rtsp://")
    }

    fun parse(
        m3uText: String,
        startNumber: Int = 900,
        defaultCountry: String = "Мои каналы"
    ): List<IptvChannel> {
        if (isMediaSegmentPlaylist(m3uText)) {
            return emptyList()
        }

        val lines = m3uText.lineSequence()
            .map { it.trim() }
            .filter { it.isNotEmpty() }
            .toList()

        val results = ArrayList<IptvChannel>()
        var pendingName = ""
        var pendingGroup = "M3U Плейлист"
        var pendingLang = "AUTO"
        var num = startNumber
        val stamp = System.currentTimeMillis()

        for (line in lines) {
            if (line.startsWith("#EXTINF:", ignoreCase = true)) {
                val commaIdx = line.lastIndexOf(',')
                if (commaIdx != -1 && commaIdx + 1 < line.length) {
                    pendingName = line.substring(commaIdx + 1).trim()
                }
                val groupMatch = groupRegex.find(line)
                if (groupMatch != null) {
                    pendingGroup = groupMatch.groupValues[1].trim().ifBlank { "M3U Плейлист" }
                }
                val langMatch = langRegex.find(line)
                if (langMatch != null) {
                    val raw = langMatch.groupValues[1].trim().uppercase().take(2)
                    val matched = FallbackCatalog.sourceLanguages.firstOrNull { it.code == raw }
                    if (matched != null) {
                        pendingLang = matched.code
                    }
                }
            } else if (!line.startsWith("#") && isSupportedStreamUrl(line)) {
                val lowerUrl = line.lowercase()
                if (lowerUrl.endsWith(".ts") || lowerUrl.endsWith(".m4s") || lowerUrl.endsWith(".aac")) {
                    pendingName = ""
                    continue
                }
                val name = pendingName.ifBlank { "IPTV Канал ${results.size + 1}" }
                val langMeta = FallbackCatalog.sourceLanguages.firstOrNull { it.code == pendingLang }
                    ?: FallbackCatalog.sourceLanguages.first()
                results.add(
                    IptvChannel(
                        id = "custom-$stamp-${results.size}",
                        number = num++,
                        name = name,
                        country = defaultCountry,
                        countryCode = "CUSTOM",
                        region = "CUSTOM",
                        city = "Плейлист",
                        languageCode = langMeta.code,
                        languageName = langMeta.label,
                        category = pendingGroup,
                        streamUrl = line,
                        resolution = "HLS / IPTV",
                        currentProgram = "$name — Прямой эфир",
                        isCustom = true
                    )
                )
                pendingName = ""
                pendingGroup = "M3U Плейлист"
                pendingLang = "AUTO"
            }
        }
        return results
    }
}

data class BundledCatalogData(
    val channels: List<IptvChannel>,
    val countries: Map<String, CountryMeta>,
    val regions: List<RegionOption>,
    val languages: List<TargetLanguageOption>,
    val languageGroups: List<LanguageGroupOption>
)

object CatalogJsonParser {
    fun parseChannels(array: JSONArray?): List<IptvChannel> {
        if (array == null) return emptyList()
        val list = ArrayList<IptvChannel>(array.length())
        for (i in 0 until array.length()) {
            val o = array.optJSONObject(i) ?: continue
            val streamUrl = o.optString("streamUrl", "").trim()
            if (streamUrl.isEmpty()) continue
            list.add(
                IptvChannel(
                    id = o.optString("id", "ch-$i"),
                    number = o.optInt("number", i + 1),
                    name = o.optString("name", "Channel ${i + 1}"),
                    country = o.optString("country", ""),
                    countryCode = o.optString("countryCode", ""),
                    region = o.optString("region", "EUROPE"),
                    city = o.optString("city", ""),
                    languageCode = o.optString("languageCode", "AUTO"),
                    languageName = o.optString("languageName", ""),
                    category = o.optString("category", "TV"),
                    streamUrl = streamUrl,
                    resolution = o.optString("resolution", "HD"),
                    currentProgram = o.optString("currentProgram", ""),
                    isCustom = o.optBoolean("isCustom", false)
                )
            )
        }
        return list
    }

    fun parseCountries(obj: JSONObject?): Map<String, CountryMeta> {
        if (obj == null) return emptyMap()
        val map = LinkedHashMap<String, CountryMeta>()
        val keys = obj.keys()
        while (keys.hasNext()) {
            val key = keys.next()
            val o = obj.optJSONObject(key) ?: continue
            map[key] = CountryMeta(
                code = o.optString("code", key),
                nameRu = o.optString("nameRu", key),
                nameEn = o.optString("nameEn", key),
                region = o.optString("region", "EUROPE"),
                order = o.optInt("order", 999)
            )
        }
        return map
    }

    fun parseRegions(array: JSONArray?): List<RegionOption> {
        if (array == null) return emptyList()
        val list = ArrayList<RegionOption>(array.length())
        for (i in 0 until array.length()) {
            val o = array.optJSONObject(i) ?: continue
            list.add(
                RegionOption(
                    id = o.optString("id", "ALL"),
                    labelRu = o.optString("labelRu", "Все"),
                    labelEn = o.optString("labelEn", "All")
                )
            )
        }
        return list
    }

    fun parseLanguages(array: JSONArray?): List<TargetLanguageOption> {
        if (array == null) return emptyList()
        val list = ArrayList<TargetLanguageOption>(array.length())
        for (i in 0 until array.length()) {
            val o = array.optJSONObject(i) ?: continue
            val code = o.optString("code", "").trim()
            if (code.isEmpty()) continue
            list.add(
                TargetLanguageOption(
                    code = code,
                    shortCode = o.optString("shortCode", code.uppercase()),
                    name = o.optString("name", code.uppercase()),
                    englishName = o.optString("englishName", code.uppercase()),
                    nativeName = o.optString("nativeName", code.uppercase()),
                    group = o.optString("group", "popular"),
                    rtl = o.optBoolean("rtl", false)
                )
            )
        }
        return list
    }

    fun parseLanguageGroups(array: JSONArray?): List<LanguageGroupOption> {
        if (array == null) return emptyList()
        val list = ArrayList<LanguageGroupOption>(array.length())
        for (i in 0 until array.length()) {
            val o = array.optJSONObject(i) ?: continue
            list.add(
                LanguageGroupOption(
                    id = o.optString("id", "popular"),
                    labelRu = o.optString("labelRu", ""),
                    labelEn = o.optString("labelEn", "")
                )
            )
        }
        return list
    }
}

object BundledCatalogLoader {
    fun loadFromAssets(context: Context): BundledCatalogData {
        return try {
            val raw = context.assets.open("ivvo_catalog.json").bufferedReader(Charsets.UTF_8).use {
                it.readText()
            }
            val root = JSONObject(raw)
            val channels = CatalogJsonParser.parseChannels(root.optJSONArray("channels"))
            val countries = CatalogJsonParser.parseCountries(root.optJSONObject("countries"))
            val regions = CatalogJsonParser.parseRegions(root.optJSONArray("regions"))
            val languages = CatalogJsonParser.parseLanguages(root.optJSONArray("languages"))
            val groups = CatalogJsonParser.parseLanguageGroups(root.optJSONArray("languageGroups"))

            BundledCatalogData(
                channels = if (channels.isNotEmpty()) channels else FallbackCatalog.channels,
                countries = countries,
                regions = if (regions.isNotEmpty()) regions else FallbackCatalog.regions,
                languages = if (languages.isNotEmpty()) languages else FallbackCatalog.languages,
                languageGroups = if (groups.isNotEmpty()) groups else FallbackCatalog.languageGroups
            )
        } catch (_: Exception) {
            BundledCatalogData(
                channels = FallbackCatalog.channels,
                countries = emptyMap(),
                regions = FallbackCatalog.regions,
                languages = FallbackCatalog.languages,
                languageGroups = FallbackCatalog.languageGroups
            )
        }
    }
}
