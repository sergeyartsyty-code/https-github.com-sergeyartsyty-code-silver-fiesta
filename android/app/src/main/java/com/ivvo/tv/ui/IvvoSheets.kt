package com.ivvo.tv.ui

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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ivvo.tv.data.IptvChannel
import com.ivvo.tv.data.TargetLanguageOption

private val SheetBg = Color(0xFF0C1018)
private val CardBg = Color(0xFF131926)
private val CardActiveBg = Color(0xFF17263C)
private val AccentBlue = Color(0xFF38BDF8)
private val BorderSubtle = Color(0x26FFFFFF)
private val TextPrimary = Color(0xFFF1F5F9)
private val TextMuted = Color(0xFF94A3B8)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ChannelsSheet(
    state: IvvoUiState,
    onSelectChannel: (IptvChannel) -> Unit,
    onRefreshCatalog: () -> Unit,
    onOpenAddChannel: (initialTab: Int) -> Unit,
    onDeleteCustomChannel: (String) -> Unit,
    onClearCustomChannels: () -> Unit,
    onDismiss: () -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var searchQuery by remember { mutableStateOf("") }
    var selectedRegion by remember { mutableStateOf("ALL") }

    val filteredChannels = remember(state.channels, searchQuery, selectedRegion) {
        val q = searchQuery.trim().lowercase()
        state.channels.filter { ch ->
            val regionOk = selectedRegion == "ALL" || ch.region == selectedRegion
            val queryOk = q.isEmpty() ||
                ch.name.lowercase().contains(q) ||
                ch.country.lowercase().contains(q) ||
                ch.languageName.lowercase().contains(q) ||
                ch.category.lowercase().contains(q)
            regionOk && queryOk
        }
    }

    val groupedByCountry = remember(filteredChannels, state.countries) {
        filteredChannels
            .groupBy { it.country.ifBlank { it.countryCode.ifBlank { "Международные" } } }
            .entries
            .sortedBy { entry ->
                val code = entry.value.firstOrNull()?.countryCode.orEmpty()
                state.countries[code]?.order ?: if (entry.value.any { it.isCustom }) 1 else 999
            }
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = SheetBg,
        contentColor = TextPrimary
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .fillMaxHeight(0.9f)
                .navigationBarsPadding()
                .imePadding()
                .padding(horizontal = 16.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Каналы IVVO",
                        color = TextPrimary,
                        fontSize = 20.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                    Text(
                        text = "Доступно: ${filteredChannels.size} из ${state.channels.size}" +
                            if (state.customChannelCount > 0) " · Своих: ${state.customChannelCount}" else "",
                        color = TextMuted,
                        fontSize = 12.sp
                    )
                }
                Row {
                    IconButton(onClick = {
                        onDismiss()
                        onOpenAddChannel(0)
                    }) {
                        Icon(
                            imageVector = IvvoIcons.Add,
                            contentDescription = "Добавить канал или плейлист",
                            tint = AccentBlue,
                            modifier = Modifier.size(22.dp)
                        )
                    }
                    IconButton(onClick = onRefreshCatalog) {
                        Icon(
                            imageVector = IvvoIcons.Refresh,
                            contentDescription = "Обновить каталог",
                            tint = AccentBlue,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                    IconButton(onClick = onDismiss) {
                        Icon(
                            imageVector = IvvoIcons.Close,
                            contentDescription = "Закрыть",
                            tint = TextMuted,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            OutlinedTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                placeholder = { Text("Поиск канала, страны или языка...", color = TextMuted, fontSize = 14.sp) },
                leadingIcon = {
                    Icon(
                        imageVector = IvvoIcons.Search,
                        contentDescription = null,
                        tint = TextMuted,
                        modifier = Modifier.size(18.dp)
                    )
                },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = AccentBlue,
                    unfocusedBorderColor = BorderSubtle,
                    focusedTextColor = TextPrimary,
                    unfocusedTextColor = TextPrimary,
                    focusedContainerColor = CardBg,
                    unfocusedContainerColor = CardBg
                ),
                modifier = Modifier.fillMaxWidth()
            )

            Spacer(modifier = Modifier.height(10.dp))

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                state.regions.forEach { region ->
                    val active = selectedRegion == region.id
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(10.dp))
                            .background(if (active) AccentBlue.copy(alpha = 0.2f) else CardBg)
                            .border(
                                width = 1.dp,
                                color = if (active) AccentBlue else BorderSubtle,
                                shape = RoundedCornerShape(10.dp)
                            )
                            .clickable { selectedRegion = region.id }
                            .padding(horizontal = 12.dp, vertical = 7.dp)
                    ) {
                        Text(
                            text = region.labelRu,
                            color = if (active) AccentBlue else TextPrimary,
                            fontSize = 12.sp,
                            fontWeight = if (active) FontWeight.SemiBold else FontWeight.Normal,
                            maxLines = 1
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedButton(
                    onClick = {
                        onDismiss()
                        onOpenAddChannel(0)
                    },
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(10.dp)
                ) {
                    Icon(
                        imageVector = IvvoIcons.Add,
                        contentDescription = null,
                        tint = AccentBlue,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(5.dp))
                    Text("Свой канал", color = AccentBlue, fontSize = 12.sp, maxLines = 1)
                }
                OutlinedButton(
                    onClick = {
                        onDismiss()
                        onOpenAddChannel(1)
                    },
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(10.dp)
                ) {
                    Icon(
                        imageVector = IvvoIcons.PlaylistAdd,
                        contentDescription = null,
                        tint = AccentBlue,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(5.dp))
                    Text("Плейлист M3U", color = TextPrimary, fontSize = 12.sp, maxLines = 1)
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            LazyColumn(
                modifier = Modifier.weight(1f),
                contentPadding = PaddingValues(bottom = 32.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                if (selectedRegion == "CUSTOM" && filteredChannels.isEmpty()) {
                    item(key = "empty-custom") {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(CardBg)
                                .padding(16.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Text(
                                text = "Пока нет добавленных каналов",
                                color = TextPrimary,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Medium
                            )
                            Text(
                                text = "Добавьте ссылку .m3u8, загрузите плейлист M3U по URL или выберите файл с телефона.",
                                color = TextMuted,
                                fontSize = 12.sp
                            )
                        }
                    }
                }

                if (selectedRegion == "CUSTOM" && state.customChannelCount > 0) {
                    item(key = "clear-custom-row") {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 2.dp),
                            horizontalArrangement = Arrangement.End
                        ) {
                            Text(
                                text = "Очистить мои каналы (${state.customChannelCount})",
                                color = Color(0xFFFCA5A5),
                                fontSize = 12.sp,
                                modifier = Modifier
                                    .clickable { onClearCustomChannels() }
                                    .padding(horizontal = 6.dp, vertical = 4.dp)
                            )
                        }
                    }
                }

                groupedByCountry.forEach { (countryName, channelsInCountry) ->
                    item(key = "header-$countryName") {
                        Text(
                            text = "$countryName (${channelsInCountry.size})",
                            color = AccentBlue,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.padding(top = 10.dp, bottom = 4.dp, start = 4.dp)
                        )
                    }
                    items(channelsInCountry, key = { it.id }) { channel ->
                        val isActive = channel.id == state.activeChannel.id
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .background(if (isActive) CardActiveBg else CardBg)
                                .border(
                                    width = 1.dp,
                                    color = if (isActive) AccentBlue else Color.Transparent,
                                    shape = RoundedCornerShape(12.dp)
                                )
                                .clickable {
                                    onSelectChannel(channel)
                                    onDismiss()
                                }
                                .padding(horizontal = 14.dp, vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = channel.name,
                                    color = TextPrimary,
                                    fontSize = 15.sp,
                                    fontWeight = FontWeight.Medium,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = listOf(channel.languageCode, channel.category, channel.resolution)
                                        .filter { it.isNotBlank() }
                                        .joinToString(" · "),
                                    color = TextMuted,
                                    fontSize = 12.sp,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                            if (channel.isCustom) {
                                IconButton(
                                    onClick = { onDeleteCustomChannel(channel.id) },
                                    modifier = Modifier.size(32.dp)
                                ) {
                                    Icon(
                                        imageVector = IvvoIcons.Delete,
                                        contentDescription = "Удалить канал",
                                        tint = Color(0xFFFCA5A5),
                                        modifier = Modifier.size(17.dp)
                                    )
                                }
                            }
                            if (isActive) {
                                Icon(
                                    imageVector = IvvoIcons.Check,
                                    contentDescription = "Активный канал",
                                    tint = AccentBlue,
                                    modifier = Modifier.size(20.dp)
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LanguagesSheet(
    state: IvvoUiState,
    onSelectLanguage: (TargetLanguageOption) -> Unit,
    onDismiss: () -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var query by remember { mutableStateOf("") }

    val filtered = remember(state.languages, query) {
        val q = query.trim().lowercase()
        if (q.isEmpty()) state.languages
        else state.languages.filter {
            it.name.lowercase().contains(q) ||
                it.nativeName.lowercase().contains(q) ||
                it.englishName.lowercase().contains(q) ||
                it.code.lowercase().contains(q)
        }
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = SheetBg,
        contentColor = TextPrimary
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .fillMaxHeight(0.9f)
                .navigationBarsPadding()
                .imePadding()
                .padding(horizontal = 16.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Язык перевода",
                        color = TextPrimary,
                        fontSize = 20.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                    Text(
                        text = "Доступно языков: ${state.languages.size}",
                        color = TextMuted,
                        fontSize = 12.sp
                    )
                }
                IconButton(onClick = onDismiss) {
                    Icon(
                        imageVector = IvvoIcons.Close,
                        contentDescription = "Закрыть",
                        tint = TextMuted,
                        modifier = Modifier.size(20.dp)
                    )
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            OutlinedTextField(
                value = query,
                onValueChange = { query = it },
                placeholder = { Text("Поиск языка (Русский, English, العربية)...", color = TextMuted, fontSize = 13.sp) },
                leadingIcon = {
                    Icon(
                        imageVector = IvvoIcons.Search,
                        contentDescription = null,
                        tint = TextMuted,
                        modifier = Modifier.size(18.dp)
                    )
                },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = AccentBlue,
                    unfocusedBorderColor = BorderSubtle,
                    focusedTextColor = TextPrimary,
                    unfocusedTextColor = TextPrimary,
                    focusedContainerColor = CardBg,
                    unfocusedContainerColor = CardBg
                ),
                modifier = Modifier.fillMaxWidth()
            )

            Spacer(modifier = Modifier.height(12.dp))

            LazyColumn(
                modifier = Modifier.weight(1f),
                contentPadding = PaddingValues(bottom = 32.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                state.languageGroups.forEach { group ->
                    val itemsInGroup = filtered.filter { it.group == group.id }
                    if (itemsInGroup.isNotEmpty()) {
                        item(key = "lang-group-${group.id}") {
                            Text(
                                text = group.labelRu,
                                color = AccentBlue,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                modifier = Modifier.padding(top = 10.dp, bottom = 4.dp, start = 4.dp)
                            )
                        }
                        items(itemsInGroup, key = { it.code }) { lang ->
                            val isSelected = lang.code.equals(state.targetLanguageCode, ignoreCase = true)
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(if (isSelected) CardActiveBg else CardBg)
                                    .border(
                                        width = 1.dp,
                                        color = if (isSelected) AccentBlue else Color.Transparent,
                                        shape = RoundedCornerShape(12.dp)
                                    )
                                    .clickable {
                                        onSelectLanguage(lang)
                                        onDismiss()
                                    }
                                    .padding(horizontal = 14.dp, vertical = 12.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(Color(0x1FFFFFFF))
                                        .padding(horizontal = 8.dp, vertical = 4.dp)
                                ) {
                                    Text(
                                        text = lang.shortCode,
                                        color = AccentBlue,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                                Spacer(modifier = Modifier.width(12.dp))
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = lang.name,
                                        color = TextPrimary,
                                        fontSize = 15.sp,
                                        fontWeight = FontWeight.Medium
                                    )
                                    Text(
                                        text = "${lang.nativeName} · ${lang.englishName}",
                                        color = TextMuted,
                                        fontSize = 12.sp
                                    )
                                }
                                if (isSelected) {
                                    Icon(
                                        imageVector = IvvoIcons.Check,
                                        contentDescription = "Выбрано",
                                        tint = AccentBlue,
                                        modifier = Modifier.size(20.dp)
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsAndLogSheet(
    state: IvvoUiState,
    onOriginalVolumeChange: (Float) -> Unit,
    onVoiceoverVolumeChange: (Float) -> Unit,
    onToggleStableAudioBuffer: (Boolean) -> Unit,
    onToggleHlsProxy: (Boolean) -> Unit,
    onSaveServerUrl: (String) -> Unit,
    onOpenAuth: () -> Unit,
    onOpenAddChannel: (initialTab: Int) -> Unit,
    onEnterPip: () -> Unit,
    onToggleFullscreen: () -> Unit,
    onClearLog: () -> Unit,
    onDismiss: () -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var serverInput by remember(state.serverUrl) { mutableStateOf(state.serverUrl) }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = SheetBg,
        contentColor = TextPrimary
    ) {
        LazyColumn(
            modifier = Modifier
                .fillMaxWidth()
                .fillMaxHeight(0.92f)
                .navigationBarsPadding()
                .imePadding()
                .padding(horizontal = 16.dp),
            contentPadding = PaddingValues(bottom = 36.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        text = "Меню и настройки IVVO",
                        color = TextPrimary,
                        fontSize = 19.sp,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier.weight(1f)
                    )
                    IconButton(onClick = onDismiss) {
                        Icon(
                            imageVector = IvvoIcons.Close,
                            contentDescription = "Закрыть",
                            tint = TextMuted,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                }
            }

            // Audio mixer card
            item {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(CardBg)
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text("Аудиомикшер и буфер речи", color = AccentBlue, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)

                    Text(
                        text = "Громкость оригинала: ${(state.originalVolume * 100).toInt()}%",
                        color = TextPrimary,
                        fontSize = 13.sp
                    )
                    Slider(
                        value = state.originalVolume,
                        onValueChange = onOriginalVolumeChange,
                        colors = SliderDefaults.colors(
                            thumbColor = AccentBlue,
                            activeTrackColor = AccentBlue
                        )
                    )

                    Text(
                        text = "Громкость перевода (озвучка): ${(state.voiceoverVolume * 100).toInt()}%",
                        color = TextPrimary,
                        fontSize = 13.sp
                    )
                    Slider(
                        value = state.voiceoverVolume,
                        onValueChange = onVoiceoverVolumeChange,
                        colors = SliderDefaults.colors(
                            thumbColor = AccentBlue,
                            activeTrackColor = AccentBlue
                        )
                    )

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("Стабильный буфер речи (без пауз)", color = TextPrimary, fontSize = 13.sp)
                            Text(
                                "Дополнительный буфер 450 мс сглаживает рывки 4G/VPN",
                                color = TextMuted,
                                fontSize = 11.sp
                            )
                        }
                        Switch(
                            checked = state.stableAudioBuffer,
                            onCheckedChange = onToggleStableAudioBuffer,
                            colors = SwitchDefaults.colors(checkedTrackColor = AccentBlue)
                        )
                    }
                }
            }

            // Screen & Playback controls
            item {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(CardBg)
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text("Экран и поток", color = AccentBlue, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("Проксировать HLS через сервер", color = TextPrimary, fontSize = 13.sp)
                            Text(
                                "Включите, если канал блокируется провайдером напрямую",
                                color = TextMuted,
                                fontSize = 11.sp
                            )
                        }
                        Switch(
                            checked = state.useHlsProxy,
                            onCheckedChange = onToggleHlsProxy,
                            colors = SwitchDefaults.colors(checkedTrackColor = AccentBlue)
                        )
                    }

                    OutlinedButton(
                        onClick = {
                            onDismiss()
                            onOpenAddChannel(0)
                        },
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp),
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Icon(
                            imageVector = IvvoIcons.PlaylistAdd,
                            contentDescription = null,
                            tint = AccentBlue,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = if (state.customChannelCount > 0) {
                                "Добавить канал / M3U (своих: ${state.customChannelCount})"
                            } else {
                                "Добавить свой канал или плейлист M3U"
                            },
                            color = TextPrimary,
                            fontSize = 13.sp
                        )
                    }

                    OutlinedButton(
                        onClick = {
                            onDismiss()
                            onToggleFullscreen()
                        },
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp),
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Icon(
                            imageVector = if (state.isFullscreen) IvvoIcons.FullscreenExit else IvvoIcons.Fullscreen,
                            contentDescription = null,
                            tint = AccentBlue,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = if (state.isFullscreen) "Выйти из полноэкранного режима" else "На весь экран (горизонтально)",
                            color = TextPrimary,
                            fontSize = 13.sp
                        )
                    }

                    OutlinedButton(
                        onClick = {
                            onDismiss()
                            onEnterPip()
                        },
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp),
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Icon(
                            imageVector = IvvoIcons.Pip,
                            contentDescription = null,
                            tint = AccentBlue,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Режим «Картинка в картинке» (PiP)", color = TextPrimary, fontSize = 13.sp)
                    }
                }
            }

            // Server endpoint config & Google Auth Bridge
            item {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(CardBg)
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text("Сервер перевода IVVO", color = AccentBlue, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                    Text(
                        text = "Укажите постоянный URL после Deploy в Cloud Run (без входа в Google) или используйте Dev-сервер:",
                        color = TextMuted,
                        fontSize = 11.sp
                    )
                    OutlinedTextField(
                        value = serverInput,
                        onValueChange = { serverInput = it },
                        singleLine = true,
                        shape = RoundedCornerShape(12.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = AccentBlue,
                            unfocusedBorderColor = BorderSubtle,
                            focusedTextColor = TextPrimary,
                            unfocusedTextColor = TextPrimary
                        ),
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        OutlinedButton(
                            onClick = {
                                val devUrl = "https://ais-dev-xvrwhhbunlnrrku4p2uq3b-153567838416.europe-west2.run.app"
                                serverInput = devUrl
                                onSaveServerUrl(devUrl)
                            },
                            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 8.dp),
                            modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(10.dp)
                        ) {
                            Text("Dev-сервер", color = AccentBlue, fontSize = 12.sp, maxLines = 1)
                        }
                        OutlinedButton(
                            onClick = {
                                val localUrl = "http://10.0.2.2:3000"
                                serverInput = localUrl
                                onSaveServerUrl(localUrl)
                            },
                            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 8.dp),
                            modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(10.dp)
                        ) {
                            Text("Эмулятор PC", color = TextPrimary, fontSize = 12.sp, maxLines = 1)
                        }
                    }
                    if (!state.catalogSyncMessage.isNullOrBlank()) {
                        Text(
                            text = state.catalogSyncMessage,
                            color = TextMuted,
                            fontSize = 12.sp
                        )
                    }
                    Button(
                        onClick = { onSaveServerUrl(serverInput) },
                        colors = ButtonDefaults.buttonColors(containerColor = AccentBlue, contentColor = Color(0xFF07090D)),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("Сохранить и обновить каталог", fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                    }
                    OutlinedButton(
                        onClick = onOpenAuth,
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp),
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Icon(
                            imageVector = IvvoIcons.LockOpen,
                            contentDescription = null,
                            tint = AccentBlue,
                            modifier = Modifier.size(17.dp)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Войти в Google (AI Studio Auth)", color = TextPrimary, fontSize = 13.sp)
                    }
                }
            }

            // Live Translation History
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        text = "История перевода (${state.subtitleLog.size})",
                        color = AccentBlue,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                    if (state.subtitleLog.isNotEmpty()) {
                        Text(
                            text = "Очистить",
                            color = TextMuted,
                            fontSize = 12.sp,
                            modifier = Modifier.clickable { onClearLog() }
                        )
                    }
                }
            }

            if (state.subtitleLog.isEmpty()) {
                item {
                    Text(
                        text = "Включите перевод, чтобы здесь появлялись переведённые фразы прямого эфира.",
                        color = TextMuted,
                        fontSize = 13.sp
                    )
                }
            } else {
                items(state.subtitleLog.asReversed(), key = { it.id }) { entry ->
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(CardBg)
                            .padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = "${entry.channelName} · ${entry.targetLanguageLabel}",
                                color = AccentBlue,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Medium
                            )
                            Text(
                                text = entry.timestamp,
                                color = TextMuted,
                                fontSize = 11.sp
                            )
                        }
                        Text(
                            text = entry.translatedText,
                            color = TextPrimary,
                            fontSize = 14.sp
                        )
                        if (entry.originalText.isNotBlank() && entry.originalText != entry.translatedText) {
                            HorizontalDivider(color = BorderSubtle, modifier = Modifier.padding(vertical = 2.dp))
                            Text(
                                text = entry.originalText,
                                color = TextMuted,
                                fontSize = 12.sp
                            )
                        }
                    }
                }
            }
        }
    }
}
