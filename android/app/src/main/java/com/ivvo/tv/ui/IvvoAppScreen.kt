package com.ivvo.tv.ui

import android.net.Uri
import android.view.ViewGroup
import androidx.annotation.OptIn
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.DefaultLoadControl
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import kotlinx.coroutines.delay

private val ObsidianBg = Color(0xFF07090D)
private val GlassSurface = Color(0xD40D121C)
private val AccentSky = Color(0xFF38BDF8)
private val LiveRed = Color(0xFFEF4444)
private val TextMain = Color(0xFFF8FAFC)
private val TextDim = Color(0xFF94A3B8)

@OptIn(UnstableApi::class)
@Composable
fun IvvoAppScreen(
    viewModel: IvvoViewModel,
    isInPipMode: Boolean,
    onRequestPip: () -> Unit
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val context = LocalContext.current

    var showChannelsSheet by remember { mutableStateOf(false) }
    var showLanguagesSheet by remember { mutableStateOf(false) }
    var showSettingsSheet by remember { mutableStateOf(false) }
    var showAddChannelSheet by remember { mutableStateOf(false) }
    var addChannelInitialTab by remember { mutableIntStateOf(0) }
    var showAuthDialog by remember { mutableStateOf(false) }
    var isVideoBuffering by remember { mutableStateOf(true) }
    var videoError by remember { mutableStateOf<String?>(null) }
    var hudVisible by remember { mutableStateOf(true) }

    val exoPlayer = remember {
        val loadControl = DefaultLoadControl.Builder()
            .setBufferDurationsMs(
                6_000,   // minBufferMs
                24_000,  // maxBufferMs
                1_200,   // bufferForPlaybackMs (fast live startup)
                2_200    // bufferForPlaybackAfterRebufferMs (smooth mobile rebuffer)
            )
            .build()

        ExoPlayer.Builder(context)
            .setLoadControl(loadControl)
            .build()
            .apply {
                playWhenReady = true
            }
    }

    DisposableEffect(exoPlayer) {
        val listener = object : Player.Listener {
            override fun onPlaybackStateChanged(playbackState: Int) {
                isVideoBuffering = playbackState == Player.STATE_BUFFERING
                if (playbackState == Player.STATE_READY) {
                    videoError = null
                }
            }

            override fun onPlayerError(error: PlaybackException) {
                videoError = "Ошибка видеопотока: ${error.errorCodeName}"
                isVideoBuffering = false
            }
        }
        exoPlayer.addListener(listener)
        onDispose {
            exoPlayer.removeListener(listener)
            exoPlayer.release()
        }
    }

    val playbackUrl = remember(state.activeChannel.streamUrl, state.useHlsProxy, state.serverUrl) {
        viewModel.getPlaybackUrl(state.activeChannel)
    }

    // Load or stop ExoPlayer media cleanly
    LaunchedEffect(playbackUrl, state.isPlaybackStopped) {
        if (state.isPlaybackStopped) {
            exoPlayer.pause()
            exoPlayer.stop()
            exoPlayer.clearMediaItems()
            isVideoBuffering = false
            videoError = null
        } else {
            videoError = null
            isVideoBuffering = true
            val builder = MediaItem.Builder().setUri(Uri.parse(playbackUrl))
            if (playbackUrl.contains(".m3u8", ignoreCase = true) ||
                playbackUrl.contains("/api/hls-proxy", ignoreCase = true)
            ) {
                builder.setMimeType(MimeTypes.APPLICATION_M3U8)
            }
            exoPlayer.setMediaItem(builder.build())
            exoPlayer.prepare()
            exoPlayer.playWhenReady = !state.isVideoPaused
        }
    }

    // Sync Pause / Resume without losing live edge
    LaunchedEffect(state.isVideoPaused, state.isPlaybackStopped) {
        if (!state.isPlaybackStopped) {
            if (state.isVideoPaused) {
                exoPlayer.pause()
            } else {
                if (exoPlayer.playbackState == Player.STATE_IDLE) {
                    exoPlayer.prepare()
                } else if (exoPlayer.isCurrentMediaItemLive) {
                    exoPlayer.seekToDefaultPosition()
                }
                exoPlayer.play()
            }
        }
    }

    // Smoothly duck / mute background ExoPlayer audio
    LaunchedEffect(state.effectiveVideoVolume) {
        exoPlayer.volume = state.effectiveVideoVolume
    }

    // Auto-hide HUD in fullscreen after 5s of inactivity unless sheet/pause/stop/error is active
    LaunchedEffect(hudVisible, state.isFullscreen, state.isVideoPaused, state.isPlaybackStopped, showChannelsSheet, showLanguagesSheet, showSettingsSheet, showAddChannelSheet) {
        if (state.isFullscreen &&
            hudVisible &&
            !state.isVideoPaused &&
            !state.isPlaybackStopped &&
            !showChannelsSheet &&
            !showLanguagesSheet &&
            !showSettingsSheet &&
            !showAddChannelSheet &&
            !isInPipMode
        ) {
            delay(5000L)
            hudVisible = false
        } else if (!state.isFullscreen) {
            hudVisible = true
        }
    }

    val resizeMode = if (state.isFullscreen && state.videoZoomFill) {
        AspectRatioFrameLayout.RESIZE_MODE_ZOOM
    } else {
        AspectRatioFrameLayout.RESIZE_MODE_FIT
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(ObsidianBg)
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null
            ) {
                hudVisible = !hudVisible
            }
    ) {
        // Recessed / Fullscreen Cinema Focus stage
        Box(
            modifier = Modifier
                .fillMaxSize()
                .align(Alignment.Center),
            contentAlignment = Alignment.Center
        ) {
            AndroidView(
                factory = { ctx ->
                    PlayerView(ctx).apply {
                        player = exoPlayer
                        useController = false
                        this.resizeMode = resizeMode
                        keepScreenOn = true
                        layoutParams = ViewGroup.LayoutParams(
                            ViewGroup.LayoutParams.MATCH_PARENT,
                            ViewGroup.LayoutParams.MATCH_PARENT
                        )
                    }
                },
                update = { view ->
                    if (view.player != exoPlayer) {
                        view.player = exoPlayer
                    }
                    if (view.resizeMode != resizeMode) {
                        view.resizeMode = resizeMode
                    }
                },
                modifier = if (isInPipMode || state.isFullscreen) {
                    Modifier.fillMaxSize()
                } else {
                    Modifier
                        .fillMaxWidth()
                        .aspectRatio(16f / 9f)
                }
            )

            if (isVideoBuffering && videoError == null && !state.isPlaybackStopped && !state.isVideoPaused) {
                CircularProgressIndicator(
                    color = AccentSky,
                    strokeWidth = 2.5.dp,
                    modifier = Modifier.size(36.dp)
                )
            }

            if (state.isPlaybackStopped && !isInPipMode) {
                Column(
                    modifier = Modifier
                        .padding(24.dp)
                        .clip(RoundedCornerShape(18.dp))
                        .background(GlassSurface)
                        .border(1.dp, Color(0x28FFFFFF), RoundedCornerShape(18.dp))
                        .padding(horizontal = 22.dp, vertical = 18.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text(
                        text = "Трансляция остановлена",
                        color = TextMain,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                    Button(
                        onClick = { viewModel.resumePlayback() },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = AccentSky,
                            contentColor = ObsidianBg
                        ),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Icon(
                            imageVector = IvvoIcons.PlayArrow,
                            contentDescription = null,
                            tint = ObsidianBg,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Включить эфир", fontWeight = FontWeight.Bold)
                    }
                }
            } else if (state.isVideoPaused && !isInPipMode) {
                Box(
                    modifier = Modifier
                        .size(64.dp)
                        .clip(CircleShape)
                        .background(GlassSurface)
                        .border(1.5.dp, AccentSky, CircleShape)
                        .clickable { viewModel.toggleVideoPause() },
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = IvvoIcons.PlayArrow,
                        contentDescription = "Продолжить",
                        tint = AccentSky,
                        modifier = Modifier.size(32.dp)
                    )
                }
            }

            if (videoError != null && !isInPipMode && !state.isPlaybackStopped) {
                Column(
                    modifier = Modifier
                        .padding(24.dp)
                        .clip(RoundedCornerShape(16.dp))
                        .background(GlassSurface)
                        .border(1.dp, Color(0x33EF4444), RoundedCornerShape(16.dp))
                        .padding(16.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Text(
                        text = videoError ?: "",
                        color = Color(0xFFFCA5A5),
                        fontSize = 13.sp
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = "Попробуйте другой канал или включите HLS-прокси в Меню",
                        color = TextDim,
                        fontSize = 12.sp
                    )
                }
            }
        }

        // Subtle vignette gradients for HUD legibility
        if (!isInPipMode && hudVisible) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(100.dp)
                    .align(Alignment.TopCenter)
                    .background(
                        Brush.verticalGradient(
                            colors = listOf(Color(0xCC07090D), Color.Transparent)
                        )
                    )
            )
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(220.dp)
                    .align(Alignment.BottomCenter)
                    .background(
                        Brush.verticalGradient(
                            colors = listOf(Color.Transparent, Color(0xEA07090D))
                        )
                    )
            )
        }

        // Top-left IVVO channel pill + top-right Fullscreen / Zoom controls
        AnimatedVisibility(
            visible = !isInPipMode && hudVisible,
            enter = fadeIn(),
            exit = fadeOut(),
            modifier = Modifier
                .align(Alignment.TopCenter)
                .fillMaxWidth()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .then(if (state.isFullscreen) Modifier else Modifier.statusBarsPadding())
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    modifier = Modifier
                        .weight(1f, fill = false)
                        .clip(RoundedCornerShape(14.dp))
                        .background(GlassSurface)
                        .border(1.dp, Color(0x22FFFFFF), RoundedCornerShape(14.dp))
                        .clickable { showChannelsSheet = true }
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "IVVO",
                        color = AccentSky,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 1.sp
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = state.activeChannel.name,
                        color = TextMain,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Medium,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f, fill = false)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Box(
                        modifier = Modifier
                            .size(7.dp)
                            .clip(CircleShape)
                            .background(
                                when {
                                    state.isPlaybackStopped -> TextDim
                                    state.isTranslating -> AccentSky
                                    else -> LiveRed
                                }
                            )
                    )
                    Spacer(modifier = Modifier.width(5.dp))
                    Text(
                        text = when {
                            state.isPlaybackStopped -> "СТОП"
                            state.isVideoPaused -> "ПАУЗА"
                            state.isTranslating -> "${state.activeChannel.languageCode} → ${state.activeTargetLanguage.shortCode}"
                            else -> "LIVE"
                        },
                        color = if (state.isTranslating) AccentSky else TextDim,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }

                Spacer(modifier = Modifier.width(8.dp))

                Row(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    if (state.isFullscreen) {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(12.dp))
                                .background(GlassSurface)
                                .border(1.dp, Color(0x26FFFFFF), RoundedCornerShape(12.dp))
                                .clickable { viewModel.toggleVideoZoom() }
                                .padding(horizontal = 10.dp, vertical = 8.dp)
                        ) {
                            Text(
                                text = if (state.videoZoomFill) "16:9" else "Во весь",
                                color = AccentSky,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold
                            )
                        }
                    }

                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(12.dp))
                            .background(GlassSurface)
                            .border(1.dp, Color(0x26FFFFFF), RoundedCornerShape(12.dp))
                            .clickable { viewModel.toggleFullscreen() }
                            .padding(9.dp)
                    ) {
                        Icon(
                            imageVector = if (state.isFullscreen) IvvoIcons.FullscreenExit else IvvoIcons.Fullscreen,
                            contentDescription = "На весь экран",
                            tint = TextMain,
                            modifier = Modifier.size(19.dp)
                        )
                    }
                }
            }
        }

        // Bottom live subtitle ticker + unclipped responsive controls
        Column(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .fillMaxWidth()
                .then(if (state.isFullscreen) Modifier else Modifier.navigationBarsPadding())
                .padding(horizontal = 12.dp, vertical = if (isInPipMode) 6.dp else 10.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            // Error / Auth notice card
            if ((state.needsServerAuth || !state.translationError.isNullOrBlank()) && !isInPipMode && hudVisible) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(if (state.needsServerAuth) Color(0xDD101C2E) else Color(0xCC2A0F14))
                        .border(
                            1.dp,
                            if (state.needsServerAuth) AccentSky.copy(alpha = 0.5f) else Color(0x55EF4444),
                            RoundedCornerShape(12.dp)
                        )
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.Top,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = state.translationError
                                ?: "Сервер IVVO просит вход в Google-аккаунт (один раз).",
                            color = if (state.needsServerAuth) TextMain else Color(0xFFFCA5A5),
                            fontSize = 12.sp,
                            maxLines = 4,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f)
                        )
                        Icon(
                            imageVector = IvvoIcons.Close,
                            contentDescription = "Скрыть",
                            tint = TextDim,
                            modifier = Modifier
                                .size(18.dp)
                                .clickable { viewModel.dismissTranslationError() }
                        )
                    }
                    if (state.needsServerAuth) {
                        Button(
                            onClick = { showAuthDialog = true },
                            colors = ButtonDefaults.buttonColors(
                                containerColor = AccentSky,
                                contentColor = ObsidianBg
                            ),
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Icon(
                                imageVector = IvvoIcons.LockOpen,
                                contentDescription = null,
                                tint = ObsidianBg,
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("Войти в Google и включить перевод", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        }
                    }
                }
            }

            // Single-line smooth-scrolling live subtitle ticker (always visible if enabled, even when HUD hides in fullscreen)
            if (state.showSubtitles) {
                val hasTranslatedText = state.tickerLine.isNotBlank()
                val displayText = when {
                    hasTranslatedText -> state.tickerLine
                    state.isTranslating && state.translationStatus.isNotBlank() -> state.translationStatus
                    state.isTranslating -> "Слушаю эфир «${state.activeChannel.name}»..."
                    else -> "Нажмите «Перевод» для синхронной озвучки (${state.activeTargetLanguage.name})"
                }
                val isRtlTicker = hasTranslatedText && state.activeTargetLanguage.rtl
                val tickerScroll = rememberScrollState()

                LaunchedEffect(displayText) {
                    if (tickerScroll.maxValue > 0) {
                        tickerScroll.animateScrollTo(tickerScroll.maxValue)
                    }
                }

                CompositionLocalProvider(
                    LocalLayoutDirection provides if (isRtlTicker) LayoutDirection.Rtl else LayoutDirection.Ltr
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(Color(0xC2090D14))
                            .border(1.dp, Color(0x1FFFFFFF), RoundedCornerShape(12.dp))
                            .padding(horizontal = 12.dp, vertical = if (isInPipMode) 5.dp else 8.dp)
                    ) {
                        Text(
                            text = displayText,
                            color = if (hasTranslatedText) TextMain else TextDim,
                            fontSize = if (isInPipMode) 11.sp else 14.sp,
                            fontWeight = if (hasTranslatedText) FontWeight.Medium else FontWeight.Normal,
                            maxLines = 1,
                            softWrap = false,
                            modifier = Modifier.horizontalScroll(tickerScroll)
                        )
                    }
                }
            }

            // Unclipped 2-row responsive playback + translation control bars (hidden in PiP or auto-hidden in fullscreen)
            AnimatedVisibility(
                visible = !isInPipMode && hudVisible,
                enter = fadeIn(),
                exit = fadeOut()
            ) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    // Row 1: Playback transport bar (Prev, Pause/Play, Stop, Next, Mute, Fullscreen, PiP)
                    Row(
                        modifier = Modifier
                            .horizontalScroll(rememberScrollState())
                            .clip(RoundedCornerShape(16.dp))
                            .background(GlassSurface)
                            .border(1.dp, Color(0x22FFFFFF), RoundedCornerShape(16.dp))
                            .padding(horizontal = 6.dp, vertical = 4.dp),
                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        TransportIconBtn(
                            icon = IvvoIcons.SkipPrevious,
                            label = "Предыдущий канал",
                            onClick = { viewModel.previousChannel() }
                        )
                        TransportIconBtn(
                            icon = if (state.isVideoPaused || state.isPlaybackStopped) IvvoIcons.PlayArrow else IvvoIcons.Pause,
                            label = if (state.isVideoPaused || state.isPlaybackStopped) "Пуск" else "Пауза",
                            active = state.isVideoPaused,
                            onClick = { viewModel.toggleVideoPause() }
                        )
                        TransportIconBtn(
                            icon = IvvoIcons.Stop,
                            label = "Стоп эфир",
                            active = state.isPlaybackStopped,
                            activeTint = LiveRed,
                            onClick = { viewModel.stopAllPlayback() }
                        )
                        TransportIconBtn(
                            icon = IvvoIcons.SkipNext,
                            label = "Следующий канал",
                            onClick = { viewModel.nextChannel() }
                        )
                        TransportIconBtn(
                            icon = if (state.isMuted) IvvoIcons.VolumeOff else IvvoIcons.VolumeUp,
                            label = if (state.isMuted) "Включить звук" else "Без звука",
                            active = state.isMuted,
                            activeTint = LiveRed,
                            onClick = { viewModel.toggleMute() }
                        )
                        TransportIconBtn(
                            icon = if (state.isFullscreen) IvvoIcons.FullscreenExit else IvvoIcons.Fullscreen,
                            label = "На весь экран",
                            active = state.isFullscreen,
                            onClick = { viewModel.toggleFullscreen() }
                        )
                        TransportIconBtn(
                            icon = IvvoIcons.Pip,
                            label = "Картинка в картинке",
                            onClick = onRequestPip
                        )
                    }

                    // Row 2: Main IVVO Dock (Channels, Translate/Stop, Language, Subtitles, Menu)
                    Row(
                        modifier = Modifier
                            .horizontalScroll(rememberScrollState())
                            .clip(RoundedCornerShape(18.dp))
                            .background(GlassSurface)
                            .border(1.dp, Color(0x26FFFFFF), RoundedCornerShape(18.dp))
                            .padding(horizontal = 8.dp, vertical = 6.dp),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        DockButton(
                            icon = IvvoIcons.Tv,
                            label = "Каналы",
                            active = false,
                            onClick = { showChannelsSheet = true }
                        )

                        DockButton(
                            icon = IvvoIcons.PlaylistAdd,
                            label = "Добавить канал / M3U",
                            active = false,
                            onClick = {
                                addChannelInitialTab = 0
                                showAddChannelSheet = true
                            }
                        )

                        val translateBg by animateColorAsState(
                            targetValue = if (state.isTranslating) Color(0xFFDC2626) else AccentSky,
                            label = "translateBtnBg"
                        )
                        Row(
                            modifier = Modifier
                                .clip(RoundedCornerShape(13.dp))
                                .background(translateBg)
                                .clickable { viewModel.toggleTranslation() }
                                .padding(horizontal = 14.dp, vertical = 9.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(
                                imageVector = if (state.isTranslating) IvvoIcons.Stop else IvvoIcons.Translate,
                                contentDescription = if (state.isTranslating) "Стоп перевода" else "Перевод",
                                tint = if (state.isTranslating) Color.White else ObsidianBg,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = if (state.isTranslating) "Стоп" else "Перевод",
                                color = if (state.isTranslating) Color.White else ObsidianBg,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Bold,
                                maxLines = 1,
                                softWrap = false
                            )
                        }

                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(13.dp))
                                .background(Color(0x18FFFFFF))
                                .border(1.dp, Color(0x28FFFFFF), RoundedCornerShape(13.dp))
                                .clickable { showLanguagesSheet = true }
                                .padding(horizontal = 12.dp, vertical = 9.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = state.activeTargetLanguage.shortCode,
                                color = AccentSky,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Bold,
                                maxLines = 1
                            )
                        }

                        DockButton(
                            icon = if (state.showSubtitles) IvvoIcons.Subtitles else IvvoIcons.SubtitlesOff,
                            label = "Субтитры",
                            active = state.showSubtitles,
                            onClick = { viewModel.toggleSubtitles() }
                        )

                        DockButton(
                            icon = IvvoIcons.Tune,
                            label = "Меню",
                            active = false,
                            onClick = { showSettingsSheet = true }
                        )
                    }
                }
            }
        }
    }

    if (showChannelsSheet) {
        ChannelsSheet(
            state = state,
            onSelectChannel = { viewModel.selectChannel(it) },
            onRefreshCatalog = { viewModel.refreshCatalogAndLanguages() },
            onOpenAddChannel = { tab ->
                addChannelInitialTab = tab
                showAddChannelSheet = true
            },
            onDeleteCustomChannel = { viewModel.deleteCustomChannel(it) },
            onClearCustomChannels = { viewModel.clearCustomChannels() },
            onDismiss = { showChannelsSheet = false }
        )
    }

    if (showLanguagesSheet) {
        LanguagesSheet(
            state = state,
            onSelectLanguage = { viewModel.selectTargetLanguage(it.code) },
            onDismiss = { showLanguagesSheet = false }
        )
    }

    if (showSettingsSheet) {
        SettingsAndLogSheet(
            state = state,
            onOriginalVolumeChange = { viewModel.setOriginalVolume(it) },
            onVoiceoverVolumeChange = { viewModel.setVoiceoverVolume(it) },
            onToggleStableAudioBuffer = { viewModel.setStableAudioBuffer(it) },
            onToggleHlsProxy = { viewModel.setUseHlsProxy(it) },
            onSaveServerUrl = { viewModel.updateServerUrl(it) },
            onOpenAuth = {
                showSettingsSheet = false
                showAuthDialog = true
            },
            onOpenAddChannel = { tab ->
                addChannelInitialTab = tab
                showAddChannelSheet = true
            },
            onEnterPip = onRequestPip,
            onToggleFullscreen = { viewModel.toggleFullscreen() },
            onClearLog = { viewModel.clearSubtitleLog() },
            onDismiss = { showSettingsSheet = false }
        )
    }

    if (showAddChannelSheet) {
        AddChannelSheet(
            initialTab = addChannelInitialTab,
            onAddManualChannel = { name, url, langCode, country, category ->
                viewModel.addCustomChannel(name, url, langCode, country, category)
            },
            onImportM3uText = { text -> viewModel.importM3uText(text) },
            onImportM3uUrl = { url, onDone -> viewModel.importM3uFromUrl(url, onDone) },
            onDismiss = { showAddChannelSheet = false }
        )
    }

    if (showAuthDialog) {
        AuthWebViewDialog(
            serverUrl = state.serverUrl,
            onAuthenticated = {
                showAuthDialog = false
                viewModel.onGoogleAuthCompleted()
            },
            onDismiss = { showAuthDialog = false }
        )
    }
}

@Composable
private fun TransportIconBtn(
    icon: ImageVector,
    label: String,
    active: Boolean = false,
    activeTint: Color = AccentSky,
    onClick: () -> Unit
) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(11.dp))
            .background(if (active) activeTint.copy(alpha = 0.16f) else Color.Transparent)
            .clickable(onClick = onClick)
            .padding(horizontal = 9.dp, vertical = 7.dp),
        contentAlignment = Alignment.Center
    ) {
        Icon(
            imageVector = icon,
            contentDescription = label,
            tint = if (active) activeTint else TextMain,
            modifier = Modifier.size(18.dp)
        )
    }
}

@Composable
private fun DockButton(
    icon: ImageVector,
    label: String,
    active: Boolean,
    onClick: () -> Unit
) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(13.dp))
            .background(if (active) AccentSky.copy(alpha = 0.16f) else Color.Transparent)
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp, vertical = 9.dp),
        contentAlignment = Alignment.Center
    ) {
        Icon(
            imageVector = icon,
            contentDescription = label,
            tint = if (active) AccentSky else TextMain,
            modifier = Modifier.size(20.dp)
        )
    }
}
