package com.ivvo.tv.ui

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ivvo.tv.data.FallbackCatalog

private val AddSheetBg = Color(0xFF0C1018)
private val AddCardBg = Color(0xFF131926)
private val AddAccent = Color(0xFF38BDF8)
private val AddBorder = Color(0x26FFFFFF)
private val AddTextPrimary = Color(0xFFF1F5F9)
private val AddTextMuted = Color(0xFF94A3B8)

private data class SampleChannelPreset(
    val name: String,
    val url: String,
    val langCode: String,
    val country: String
)

private val SAMPLE_PRESETS = listOf(
    SampleChannelPreset(
        name = "Red Bull TV HD",
        url = "https://rbmn-live.akamaized.net/hls/live/590964/BoRB-AT/master.m3u8",
        langCode = "EN",
        country = "Австрия"
    ),
    SampleChannelPreset(
        name = "BR Fernsehen HD",
        url = "https://mcdn.br.de/br/fs/bfs_sued/hls/de/master.m3u8",
        langCode = "DE",
        country = "Германия"
    )
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AddChannelSheet(
    initialTab: Int = 0,
    onAddManualChannel: (
        name: String,
        streamUrl: String,
        languageCode: String,
        country: String,
        category: String
    ) -> String?,
    onImportM3uText: (m3uText: String) -> Result<Int>,
    onImportM3uUrl: (url: String, onDone: (Result<Int>) -> Unit) -> Unit,
    onDismiss: () -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val context = LocalContext.current

    var selectedTab by remember(initialTab) { mutableIntStateOf(initialTab.coerceIn(0, 1)) }

    // Manual channel fields
    var channelName by remember { mutableStateOf("") }
    var streamUrl by remember { mutableStateOf("") }
    var sourceLangCode by remember { mutableStateOf("AUTO") }
    var countryText by remember { mutableStateOf("") }
    var manualError by remember { mutableStateOf<String?>(null) }

    // M3U playlist fields
    var playlistUrlInput by remember { mutableStateOf("") }
    var m3uTextInput by remember { mutableStateOf("") }
    var isFetchingUrl by remember { mutableStateOf(false) }
    var m3uFeedback by remember { mutableStateOf<String?>(null) }
    var m3uIsError by remember { mutableStateOf(false) }

    val filePickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        try {
            val content = context.contentResolver.openInputStream(uri)?.use { stream ->
                stream.bufferedReader(Charsets.UTF_8).readText()
            }.orEmpty()
            if (content.isBlank()) {
                m3uFeedback = "Выбранный файл пуст"
                m3uIsError = true
                return@rememberLauncherForActivityResult
            }
            val result = onImportM3uText(content)
            result.onSuccess { count ->
                m3uFeedback = "Добавлено каналов из файла: $count"
                m3uIsError = false
                onDismiss()
            }.onFailure { err ->
                m3uFeedback = err.message ?: "Не удалось прочитать каналы из файла"
                m3uIsError = true
            }
        } catch (e: Exception) {
            m3uFeedback = "Ошибка чтения файла: ${e.message ?: "нет доступа"}"
            m3uIsError = true
        }
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = AddSheetBg,
        contentColor = AddTextPrimary
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .fillMaxHeight(0.92f)
                .navigationBarsPadding()
                .imePadding()
                .padding(horizontal = 16.dp)
        ) {
            // Header
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Добавить канал или плейлист",
                        color = AddTextPrimary,
                        fontSize = 18.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                    Text(
                        text = "Своя ссылка .m3u8, файл или плейлист M3U",
                        color = AddTextMuted,
                        fontSize = 12.sp
                    )
                }
                IconButton(onClick = onDismiss) {
                    Icon(
                        imageVector = IvvoIcons.Close,
                        contentDescription = "Закрыть",
                        tint = AddTextMuted,
                        modifier = Modifier.size(20.dp)
                    )
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            // Two tabs: Один канал / Плейлист M3U
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(AddCardBg)
                    .padding(4.dp),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                TabChip(
                    text = "Один канал",
                    selected = selectedTab == 0,
                    modifier = Modifier.weight(1f),
                    onClick = { selectedTab = 0 }
                )
                TabChip(
                    text = "Плейлист M3U",
                    selected = selectedTab == 1,
                    modifier = Modifier.weight(1f),
                    onClick = { selectedTab = 1 }
                )
            }

            Spacer(modifier = Modifier.height(12.dp))

            Column(
                modifier = Modifier
                    .weight(1f)
                    .verticalScroll(rememberScrollState())
                    .padding(bottom = 28.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                if (selectedTab == 0) {
                    // Quick sample presets
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(
                            text = "Быстрый пример для проверки:",
                            color = AddTextMuted,
                            fontSize = 12.sp
                        )
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            SAMPLE_PRESETS.forEach { preset ->
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(AddCardBg)
                                        .border(1.dp, AddBorder, RoundedCornerShape(10.dp))
                                        .clickable {
                                            channelName = preset.name
                                            streamUrl = preset.url
                                            sourceLangCode = preset.langCode
                                            countryText = preset.country
                                            manualError = null
                                        }
                                        .padding(horizontal = 10.dp, vertical = 7.dp)
                                ) {
                                    Text(
                                        text = "+ ${preset.name}",
                                        color = AddAccent,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Medium
                                    )
                                }
                            }
                        }
                    }

                    OutlinedTextField(
                        value = channelName,
                        onValueChange = {
                            channelName = it
                            manualError = null
                        },
                        label = { Text("Название канала", color = AddTextMuted, fontSize = 13.sp) },
                        placeholder = { Text("Например: Первый IPTV HD", color = AddTextMuted, fontSize = 13.sp) },
                        singleLine = true,
                        shape = RoundedCornerShape(12.dp),
                        colors = darkFieldColors(),
                        modifier = Modifier.fillMaxWidth()
                    )

                    OutlinedTextField(
                        value = streamUrl,
                        onValueChange = {
                            streamUrl = it
                            manualError = null
                        },
                        label = { Text("Ссылка на поток (URL)", color = AddTextMuted, fontSize = 13.sp) },
                        placeholder = { Text("https://example.com/live/stream.m3u8", color = AddTextMuted, fontSize = 13.sp) },
                        singleLine = true,
                        shape = RoundedCornerShape(12.dp),
                        colors = darkFieldColors(),
                        modifier = Modifier.fillMaxWidth()
                    )

                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(
                            text = "Язык оригинала канала (для перевода):",
                            color = AddTextMuted,
                            fontSize = 12.sp
                        )
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            FallbackCatalog.sourceLanguages.forEach { lang ->
                                val active = sourceLangCode == lang.code
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(if (active) AddAccent.copy(alpha = 0.2f) else AddCardBg)
                                        .border(
                                            1.dp,
                                            if (active) AddAccent else AddBorder,
                                            RoundedCornerShape(10.dp)
                                        )
                                        .clickable { sourceLangCode = lang.code }
                                        .padding(horizontal = 11.dp, vertical = 7.dp)
                                ) {
                                    Text(
                                        text = lang.label,
                                        color = if (active) AddAccent else AddTextPrimary,
                                        fontSize = 12.sp,
                                        fontWeight = if (active) FontWeight.SemiBold else FontWeight.Normal,
                                        maxLines = 1
                                    )
                                }
                            }
                        }
                    }

                    OutlinedTextField(
                        value = countryText,
                        onValueChange = { countryText = it },
                        label = { Text("Страна или группа (необязательно)", color = AddTextMuted, fontSize = 13.sp) },
                        placeholder = { Text("Мои каналы", color = AddTextMuted, fontSize = 13.sp) },
                        singleLine = true,
                        shape = RoundedCornerShape(12.dp),
                        colors = darkFieldColors(),
                        modifier = Modifier.fillMaxWidth()
                    )

                    if (!manualError.isNullOrBlank()) {
                        Text(
                            text = manualError ?: "",
                            color = Color(0xFFFCA5A5),
                            fontSize = 12.sp,
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .background(Color(0xFF2A0F14))
                                .padding(horizontal = 12.dp, vertical = 8.dp)
                        )
                    }

                    Button(
                        onClick = {
                            val err = onAddManualChannel(
                                channelName,
                                streamUrl,
                                sourceLangCode,
                                countryText,
                                "Пользовательский"
                            )
                            if (err != null) {
                                manualError = err
                            } else {
                                onDismiss()
                            }
                        },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = AddAccent,
                            contentColor = Color(0xFF07090D)
                        ),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(
                            imageVector = IvvoIcons.Add,
                            contentDescription = null,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Добавить и включить канал", fontWeight = FontWeight.Bold, fontSize = 14.sp)
                    }
                } else {
                    // Tab 2: M3U Playlist via URL, File Picker, or Pasted Text
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(AddCardBg)
                            .padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = "1. Загрузить плейлист по ссылке (URL)",
                            color = AddAccent,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                        OutlinedTextField(
                            value = playlistUrlInput,
                            onValueChange = {
                                playlistUrlInput = it
                                m3uFeedback = null
                            },
                            placeholder = { Text("https://example.com/playlist.m3u", color = AddTextMuted, fontSize = 13.sp) },
                            singleLine = true,
                            shape = RoundedCornerShape(12.dp),
                            colors = darkFieldColors(),
                            modifier = Modifier.fillMaxWidth()
                        )
                        Button(
                            enabled = !isFetchingUrl,
                            onClick = {
                                val u = playlistUrlInput.trim()
                                if (u.isEmpty()) {
                                    m3uFeedback = "Вставьте ссылку на плейлист .m3u или .m3u8"
                                    m3uIsError = true
                                    return@Button
                                }
                                isFetchingUrl = true
                                m3uFeedback = null
                                onImportM3uUrl(u) { result ->
                                    isFetchingUrl = false
                                    result.onSuccess { count ->
                                        m3uFeedback = "Загружено каналов: $count"
                                        m3uIsError = false
                                        onDismiss()
                                    }.onFailure { err ->
                                        m3uFeedback = err.message ?: "Не удалось загрузить плейлист"
                                        m3uIsError = true
                                    }
                                }
                            },
                            colors = ButtonDefaults.buttonColors(
                                containerColor = AddAccent,
                                contentColor = Color(0xFF07090D)
                            ),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            if (isFetchingUrl) {
                                CircularProgressIndicator(
                                    color = Color(0xFF07090D),
                                    strokeWidth = 2.dp,
                                    modifier = Modifier.size(16.dp)
                                )
                                Spacer(modifier = Modifier.width(8.dp))
                                Text("Загрузка...", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                            } else {
                                Icon(
                                    imageVector = IvvoIcons.PlaylistAdd,
                                    contentDescription = null,
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("Загрузить плейлист по ссылке", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                            }
                        }
                    }

                    // 2. Pick file from phone
                    OutlinedButton(
                        onClick = {
                            m3uFeedback = null
                            filePickerLauncher.launch(arrayOf("*/*"))
                        },
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 12.dp),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(
                            imageVector = IvvoIcons.UploadFile,
                            contentDescription = null,
                            tint = AddAccent,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("2. Выбрать файл с телефона (.m3u / .m3u8)", color = AddTextPrimary, fontSize = 13.sp)
                    }

                    // 3. Paste M3U text directly
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(AddCardBg)
                            .padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = "3. Или вставьте текст M3U / список ссылок",
                                color = AddAccent,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.SemiBold,
                                modifier = Modifier.weight(1f)
                            )
                            Text(
                                text = "Пример",
                                color = AddAccent,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Medium,
                                modifier = Modifier
                                    .clickable {
                                        m3uTextInput =
                                            "#EXTM3U\n#EXTINF:-1 tvg-language=\"EN\" group-title=\"Sport\",Red Bull TV\nhttps://rbmn-live.akamaized.net/hls/live/590964/BoRB-AT/master.m3u8\n#EXTINF:-1 tvg-language=\"DE\" group-title=\"TV\",BR Fernsehen\nhttps://mcdn.br.de/br/fs/bfs_sued/hls/de/master.m3u8"
                                        m3uFeedback = null
                                    }
                                    .padding(4.dp)
                            )
                        }

                        OutlinedTextField(
                            value = m3uTextInput,
                            onValueChange = {
                                m3uTextInput = it
                                m3uFeedback = null
                            },
                            placeholder = {
                                Text(
                                    "#EXTM3U\n#EXTINF:-1,Название\nhttps://example.com/stream.m3u8",
                                    color = AddTextMuted,
                                    fontSize = 12.sp
                                )
                            },
                            minLines = 4,
                            maxLines = 8,
                            shape = RoundedCornerShape(12.dp),
                            colors = darkFieldColors(),
                            modifier = Modifier.fillMaxWidth()
                        )

                        Button(
                            onClick = {
                                val result = onImportM3uText(m3uTextInput)
                                result.onSuccess { count ->
                                    m3uFeedback = "Импортировано каналов: $count"
                                    m3uIsError = false
                                    onDismiss()
                                }.onFailure { err ->
                                    m3uFeedback = err.message ?: "Не найдено ссылок в тексте M3U"
                                    m3uIsError = true
                                }
                            },
                            colors = ButtonDefaults.buttonColors(
                                containerColor = AddAccent,
                                contentColor = Color(0xFF07090D)
                            ),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("Импортировать из текста", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        }
                    }

                    if (!m3uFeedback.isNullOrBlank()) {
                        Text(
                            text = m3uFeedback ?: "",
                            color = if (m3uIsError) Color(0xFFFCA5A5) else Color(0xFF86EFAC),
                            fontSize = 12.sp,
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .background(if (m3uIsError) Color(0xFF2A0F14) else Color(0xFF0D2818))
                                .padding(horizontal = 12.dp, vertical = 8.dp)
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun TabChip(
    text: String,
    selected: Boolean,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(9.dp))
            .background(if (selected) AddAccent else Color.Transparent)
            .clickable(onClick = onClick)
            .padding(vertical = 9.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = text,
            color = if (selected) Color(0xFF07090D) else AddTextPrimary,
            fontSize = 13.sp,
            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
            maxLines = 1
        )
    }
}

@Composable
private fun darkFieldColors() = OutlinedTextFieldDefaults.colors(
    focusedBorderColor = AddAccent,
    unfocusedBorderColor = AddBorder,
    focusedTextColor = AddTextPrimary,
    unfocusedTextColor = AddTextPrimary,
    focusedContainerColor = AddCardBg,
    unfocusedContainerColor = AddCardBg
)
