import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import Hls from 'hls.js';
import {
  ListVideo,
  Subtitles,
  MoreHorizontal,
  Volume2,
  RefreshCw,
  ChevronDown,
  Square,
  Sparkles,
} from 'lucide-react';
import {
  IptvChannel,
  TargetLanguageOption,
  TARGET_LANGUAGE_GROUPS,
  TARGET_TRANSLATION_LANGUAGES,
  calculateAudioDucking,
} from '../utils/iptvLogic';
import { isUiLanguageRtl, type UiLanguageCode, type UiStrings } from '../utils/i18n';
import type { HlsQualityLevel } from './CinemaMenuDrawer';

export interface BroadcastStageHandle {
  togglePlayPause: () => void;
  setQualityLevel: (levelIdx: number) => void;
  reloadStream: () => void;
  togglePictureInPicture: () => void;
  toggleFullscreen: () => void;
  syncLiveEdge: () => void;
  unmuteBrowserAutoplay: () => void;
}

export interface BroadcastStageMeta {
  isVideoPlaying: boolean;
  qualityLevels: HlsQualityLevel[];
  selectedLevel: number;
  decodedResolution: string;
  effectiveOriginalPct: number;
  isDucked: boolean;
}

interface BroadcastStageProps {
  t: UiStrings;
  uiLanguage: UiLanguageCode;
  channel: IptvChannel;
  targetLanguage: TargetLanguageOption;
  onSelectTargetLanguage: (code: string) => void;
  isTranslationActive: boolean;
  onToggleTranslation: () => void;
  subtitlesEnabled: boolean;
  onToggleSubtitles: () => void;
  tickerText: string;
  liveStatusMessage?: string;
  isRussianSpeaking: boolean;
  originalVolume: number;
  voiceoverVolume: number;
  isMuted: boolean;
  onClearMuted: () => void;
  useHlsProxy: boolean;
  onOpenChannelsDrawer: () => void;
  onOpenMenuDrawer: () => void;
  onMetaChange: (meta: BroadcastStageMeta) => void;
  onLiveAudioChunkCaptured?: (audioBase64: string, mimeType: string) => void;
}

export const BroadcastStage = forwardRef<BroadcastStageHandle, BroadcastStageProps>(
  (
    {
      t,
      uiLanguage,
      channel,
      targetLanguage,
      onSelectTargetLanguage,
      isTranslationActive,
      onToggleTranslation,
      subtitlesEnabled,
      onToggleSubtitles,
      tickerText,
      liveStatusMessage,
      isRussianSpeaking,
      originalVolume,
      voiceoverVolume,
      isMuted,
      onClearMuted,
      useHlsProxy,
      onOpenChannelsDrawer,
      onOpenMenuDrawer,
      onMetaChange,
      onLiveAudioChunkCaptured,
    },
    ref
  ) => {
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const hlsRef = useRef<Hls | null>(null);
    const stageContainerRef = useRef<HTMLDivElement | null>(null);

    // Single-line scrolling ticker refs
    const tickerViewportRef = useRef<HTMLDivElement | null>(null);
    const tickerSpanRef = useRef<HTMLSpanElement | null>(null);
    const tickerOffsetRef = useRef<number>(0);

    const [isVideoPlaying, setIsVideoPlaying] = useState(true);
    const [streamStatus, setStreamStatus] = useState<'connecting' | 'playing' | 'fallback'>(
      'connecting'
    );
    const [reloadCounter, setReloadCounter] = useState(0);
    const [browserAutoplayMuted, setBrowserAutoplayMuted] = useState(false);

    const [qualityLevels, setQualityLevels] = useState<HlsQualityLevel[]>([]);
    const [selectedLevel, setSelectedLevel] = useState<number>(-1);
    const [decodedResolution, setDecodedResolution] = useState<string>('');

    const duckingState = calculateAudioDucking({
      originalVolumePct: isMuted ? 0 : originalVolume,
      voiceoverVolumePct: isMuted ? 0 : voiceoverVolume,
      isTranslationActive,
      isRussianVoiceSpeaking: isRussianSpeaking,
    });

    // Notify parent whenever playback/stream metadata updates for the slide-over menu
    useEffect(() => {
      onMetaChange({
        isVideoPlaying,
        qualityLevels,
        selectedLevel,
        decodedResolution,
        effectiveOriginalPct: Math.round(duckingState.effectiveOriginalGain * 100),
        isDucked: duckingState.isDucked,
      });
    }, [
      isVideoPlaying,
      qualityLevels,
      selectedLevel,
      decodedResolution,
      duckingState.effectiveOriginalGain,
      duckingState.isDucked,
      onMetaChange,
    ]);

    // Reset scrolling ticker position when switching channel or target language
    useEffect(() => {
      tickerOffsetRef.current = 0;
      if (tickerSpanRef.current) {
        tickerSpanRef.current.style.transform = 'translate3d(0px, 0, 0)';
      }
    }, [channel.id, targetLanguage.code]);

    const isTickerRtl = tickerText ? Boolean(targetLanguage.rtl) : isUiLanguageRtl(uiLanguage);

    // Smooth single-line horizontal broadcast ticker animation ("бегущая строка")
    useEffect(() => {
      if (!subtitlesEnabled) return;

      let rafId = 0;
      let lastTs = performance.now();

      const animateTicker = (now: number) => {
        const dtSec = Math.min(0.1, (now - lastTs) / 1000);
        lastTs = now;

        const viewport = tickerViewportRef.current;
        const span = tickerSpanRef.current;

        if (viewport && span) {
          const viewportW = viewport.clientWidth;
          const textW = span.scrollWidth;
          const targetOffset = Math.max(0, textW - viewportW + 24);

          if (targetOffset <= 0) {
            tickerOffsetRef.current = 0;
          } else if (tickerOffsetRef.current > targetOffset) {
            tickerOffsetRef.current = targetOffset;
          } else if (tickerOffsetRef.current < targetOffset) {
            const remaining = targetOffset - tickerOffsetRef.current;
            const speedPxPerSec = Math.min(280, Math.max(85, remaining * 1.45));
            tickerOffsetRef.current = Math.min(
              targetOffset,
              tickerOffsetRef.current + speedPxPerSec * dtSec
            );
          }

          const dirSign = isTickerRtl ? 1 : -1;
          span.style.transform = `translate3d(${dirSign * tickerOffsetRef.current}px, 0, 0)`;
        }

        rafId = window.requestAnimationFrame(animateTicker);
      };

      rafId = window.requestAnimationFrame(animateTicker);
      return () => {
        window.cancelAnimationFrame(rafId);
      };
    }, [subtitlesEnabled, isTickerRtl]);

    const buildPlaybackUrl = useCallback((rawUrl: string, proxyEnabled: boolean) => {
      if (!proxyEnabled) return rawUrl;
      if (rawUrl.startsWith('/api/hls-proxy')) return rawUrl;
      return `/api/hls-proxy?url=${encodeURIComponent(rawUrl)}`;
    }, []);

    // Connect live HLS (.m3u8) or direct HTTP stream to HTML5 <video> locked closely to live edge
    useEffect(() => {
      const video = videoRef.current;
      if (!video) return;

      setStreamStatus('connecting');
      setQualityLevels([]);
      setSelectedLevel(-1);
      setDecodedResolution('');

      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }

      let isCancelled = false;
      let triedFallbackUrl = false;
      let triedDirectWithoutProxy = false;

      const attachStream = (sourceRawUrl: string, useProxyNow: boolean) => {
        if (isCancelled || !videoRef.current) return;
        const finalUrl = buildPlaybackUrl(sourceRawUrl, useProxyNow);
        const isM3u8 =
          sourceRawUrl.toLowerCase().includes('.m3u8') ||
          sourceRawUrl.toLowerCase().includes('.m3u');

        const attemptPlay = () => {
          if (!video) return;
          video.volume = Math.max(0, Math.min(1, duckingState.effectiveOriginalGain));
          video.muted = isMuted;
          video
            .play()
            .then(() => {
              if (!isCancelled) {
                setIsVideoPlaying(true);
                setStreamStatus('playing');
                setBrowserAutoplayMuted(false);
              }
            })
            .catch(() => {
              if (!video || isCancelled) return;
              video.muted = true;
              setBrowserAutoplayMuted(true);
              video
                .play()
                .then(() => {
                  if (!isCancelled) {
                    setIsVideoPlaying(true);
                    setStreamStatus('playing');
                  }
                })
                .catch(() => {
                  if (!isCancelled) {
                    setStreamStatus('playing');
                  }
                });
            });
        };

        if (isM3u8 && Hls.isSupported()) {
          const hls = new Hls({
            enableWorker: true,
            lowLatencyMode: true,
            liveSyncDurationCount: 2,
            liveMaxLatencyDurationCount: 5,
            liveDurationInfinity: true,
            backBufferLength: 20,
            maxBufferLength: 15,
            manifestLoadingTimeOut: 10000,
            levelLoadingTimeOut: 10000,
            fragLoadingTimeOut: 12000,
          });
          hlsRef.current = hls;

          hls.loadSource(finalUrl);
          hls.attachMedia(video);

          hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
            if (isCancelled) return;
            const mappedLevels: HlsQualityLevel[] = data.levels.map((lvl, idx) => ({
              index: idx,
              height: lvl.height || 0,
              bitrateKbps: Math.round((lvl.bitrate || 0) / 1000),
              label: lvl.height
                ? `${lvl.height}p (${Math.round((lvl.bitrate || 0) / 1000)} kbps)`
                : `HLS #${idx + 1} (${Math.round((lvl.bitrate || 0) / 1000)} kbps)`,
            }));
            setQualityLevels(mappedLevels);
            attemptPlay();
          });

          hls.on(Hls.Events.FRAG_LOADED, () => {
            if (!isCancelled) {
              setStreamStatus('playing');
            }
          });

          hls.on(Hls.Events.ERROR, (_event, data) => {
            if (isCancelled || !data.fatal) return;
            if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
              hls.recoverMediaError();
              return;
            }
            hls.destroy();
            hlsRef.current = null;

            if (!triedDirectWithoutProxy) {
              triedDirectWithoutProxy = true;
              attachStream(sourceRawUrl, !useProxyNow);
              return;
            }

            if (
              !triedFallbackUrl &&
              channel.fallbackVideoUrl &&
              channel.fallbackVideoUrl !== sourceRawUrl
            ) {
              triedFallbackUrl = true;
              setStreamStatus('fallback');
              attachStream(channel.fallbackVideoUrl, true);
            }
          });
        } else {
          video.src = finalUrl;
          attemptPlay();
        }
      };

      attachStream(channel.streamUrl, useHlsProxy);

      return () => {
        isCancelled = true;
        if (hlsRef.current) {
          hlsRef.current.destroy();
          hlsRef.current = null;
        }
      };
    }, [
      channel.id,
      channel.streamUrl,
      channel.fallbackVideoUrl,
      useHlsProxy,
      reloadCounter,
      buildPlaybackUrl,
    ]);

    // Keep HTMLVideoElement volume synced with Audio Ducking mixer
    useEffect(() => {
      const video = videoRef.current;
      if (!video) return;
      video.volume = Math.max(0, Math.min(1, duckingState.effectiveOriginalGain));
      if (!browserAutoplayMuted) {
        video.muted = isMuted;
      }
    }, [duckingState.effectiveOriginalGain, isMuted, browserAutoplayMuted]);

    // Unmute video automatically when user starts translation
    useEffect(() => {
      if (isTranslationActive && browserAutoplayMuted && videoRef.current) {
        videoRef.current.muted = isMuted;
        setBrowserAutoplayMuted(false);
      }
    }, [isTranslationActive, browserAutoplayMuted, isMuted]);

    // Capture live internal audio chunks from <video> for non-HLS MP4/WebM streams
    useEffect(() => {
      if (!isTranslationActive || !onLiveAudioChunkCaptured) return;
      const isHlsStream =
        channel.streamUrl.toLowerCase().includes('.m3u8') ||
        channel.streamUrl.toLowerCase().includes('.m3u');
      if (isHlsStream) return;

      const video = videoRef.current as
        | (HTMLVideoElement & {
            captureStream?: () => MediaStream;
            mozCaptureStream?: () => MediaStream;
          })
        | null;
      if (!video) return;

      let recorder: MediaRecorder | null = null;
      let intervalId: number | null = null;

      const startInternalCapture = () => {
        try {
          const stream =
            typeof video.captureStream === 'function'
              ? video.captureStream()
              : typeof video.mozCaptureStream === 'function'
              ? video.mozCaptureStream()
              : null;
          if (!stream) return;

          const audioTracks = stream.getAudioTracks();
          if (audioTracks.length === 0) return;

          const audioOnlyStream = new MediaStream(audioTracks);
          const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
            ? 'audio/webm;codecs=opus'
            : 'audio/webm';

          recorder = new MediaRecorder(audioOnlyStream, { mimeType });
          recorder.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 1000) {
              const reader = new FileReader();
              reader.onloadend = () => {
                const res = reader.result;
                if (typeof res === 'string') {
                  const base64 = res.split(',')[1];
                  if (base64) {
                    onLiveAudioChunkCaptured(base64, 'audio/webm');
                  }
                }
              };
              reader.readAsDataURL(ev.data);
            }
          };

          recorder.start();
          intervalId = window.setInterval(() => {
            if (recorder && recorder.state === 'recording') {
              recorder.stop();
              recorder.start();
            }
          }, 5000);
        } catch {
          // Ignore if captureStream is unsupported
        }
      };

      const timer = window.setTimeout(startInternalCapture, 1000);
      return () => {
        window.clearTimeout(timer);
        if (intervalId) window.clearInterval(intervalId);
        if (recorder && recorder.state !== 'inactive') {
          try {
            recorder.stop();
          } catch {
            // ignore
          }
        }
      };
    }, [isTranslationActive, channel.id, channel.streamUrl, onLiveAudioChunkCaptured]);

    const handleTogglePlayPause = useCallback(() => {
      const video = videoRef.current;
      if (!video) return;
      if (browserAutoplayMuted) {
        video.muted = false;
        setBrowserAutoplayMuted(false);
      }
      if (video.paused) {
        video.play().catch(() => {});
        setIsVideoPlaying(true);
      } else {
        video.pause();
        setIsVideoPlaying(false);
      }
    }, [browserAutoplayMuted]);

    const handleQualityChange = useCallback((levelIdx: number) => {
      setSelectedLevel(levelIdx);
      if (hlsRef.current) {
        hlsRef.current.currentLevel = levelIdx;
      }
    }, []);

    const handlePictureInPicture = useCallback(async () => {
      const video = videoRef.current;
      if (!video) return;
      try {
        if (document.pictureInPictureElement) {
          await document.exitPictureInPicture();
        } else if (document.pictureInPictureEnabled) {
          await video.requestPictureInPicture();
        }
      } catch {
        // ignore
      }
    }, []);

    const handleFullscreen = useCallback(() => {
      const el = stageContainerRef.current;
      if (!el) return;
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      } else {
        el.requestFullscreen?.().catch(() => {});
      }
    }, []);

    const handleUnmuteAutoplay = useCallback(() => {
      const video = videoRef.current;
      if (!video) return;
      video.muted = false;
      onClearMuted();
      setBrowserAutoplayMuted(false);
      video.play().catch(() => {});
    }, [onClearMuted]);

    const handleSyncLiveEdge = useCallback(() => {
      const video = videoRef.current;
      const hls = hlsRef.current;
      if (video && hls && typeof hls.liveSyncPosition === 'number' && hls.liveSyncPosition > 0) {
        try {
          video.currentTime = hls.liveSyncPosition;
        } catch {
          // ignore
        }
      }
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        togglePlayPause: handleTogglePlayPause,
        setQualityLevel: handleQualityChange,
        reloadStream: () => setReloadCounter((c) => c + 1),
        togglePictureInPicture: handlePictureInPicture,
        toggleFullscreen: handleFullscreen,
        syncLiveEdge: handleSyncLiveEdge,
        unmuteBrowserAutoplay: handleUnmuteAutoplay,
      }),
      [
        handleTogglePlayPause,
        handleQualityChange,
        handlePictureInPicture,
        handleFullscreen,
        handleSyncLiveEdge,
        handleUnmuteAutoplay,
      ]
    );

    const displayTickerContent = tickerText
      ? tickerText
      : isTranslationActive
      ? liveStatusMessage ||
        t.tickerActiveConnecting(channel.name, channel.languageCode, targetLanguage.shortCode)
      : t.tickerIdlePrompt(channel.name, channel.languageCode, targetLanguage.nativeName);

    return (
      <main
        aria-label={t.appTitle}
        className="relative flex-1 w-full h-full flex flex-col items-center justify-center px-4 sm:px-8 pt-4 pb-5 gap-4 overflow-hidden"
      >
        {/* Subtle Cinema Ambient Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(56,189,248,0.07)_0%,rgba(148,163,184,0.03)_42%,rgba(7,9,13,0)_70%)]"
        />

        {/* Pleasant, Unobtrusive Satin-Graphite Screen Frame (Nested Radius: 22px outer / 12px inner) */}
        <div
          data-testid="iptv-screen-frame"
          className="relative z-10 w-full max-w-[min(1280px,calc((100vh-140px)*16/9))] p-2 sm:p-2.5 rounded-[20px] sm:rounded-[22px] bg-gradient-to-b from-[#232a36] via-[#151a24] to-[#0e1219] border border-white/[0.11] ring-1 ring-inset ring-white/[0.06] shadow-[0_28px_84px_rgba(0,0,0,0.88),0_1px_0_rgba(255,255,255,0.08)_inset]"
        >
          {/* Subtle top metallic highlight hairline along the top edge of the bezel */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent"
          />

          {/* Edge-to-Edge 16:9 Cinema Broadcast Stage inside the recessed bezel */}
          <div
            ref={stageContainerRef}
            data-testid="iptv-video-stage"
            className="relative w-full aspect-video bg-black rounded-[12px] overflow-hidden ring-1 ring-black/95 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.04)] flex items-center justify-center"
          >
            {/* Full-Opacity Real HTML5 IPTV Video Element */}
            <video
              ref={videoRef}
              crossOrigin="anonymous"
              playsInline
              autoPlay
              onClick={handleTogglePlayPause}
              onDoubleClick={handleFullscreen}
              onPlaying={() => {
                setIsVideoPlaying(true);
                setStreamStatus('playing');
                if (videoRef.current?.videoWidth) {
                  setDecodedResolution(
                    `${videoRef.current.videoWidth}×${videoRef.current.videoHeight}`
                  );
                }
              }}
              onLoadedMetadata={() => {
                if (videoRef.current?.videoWidth) {
                  setDecodedResolution(
                    `${videoRef.current.videoWidth}×${videoRef.current.videoHeight}`
                  );
                }
              }}
              className="w-full h-full object-contain bg-black z-10 cursor-pointer"
            />

            {/* Connecting Indicator */}
            {streamStatus === 'connecting' && (
              <div className="absolute inset-0 z-15 flex flex-col items-center justify-center bg-[#07090d]/80 pointer-events-none space-y-2.5">
                <RefreshCw className="w-7 h-7 text-sky-400 animate-spin" />
                <p className="text-xs font-mono text-slate-300">
                  {t.connectingStream(channel.name)}
                </p>
              </div>
            )}

            {/* Minimal Translucent Top-Left Broadcast Label */}
            <button
              type="button"
              onClick={onOpenChannelsDrawer}
              title={t.switchChannelTitle}
              className="absolute top-3.5 left-3.5 z-20 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#07090d]/65 hover:bg-[#07090d]/85 backdrop-blur-md border border-white/10 text-xs text-slate-200 transition-colors cursor-pointer"
            >
              <span className="font-semibold tracking-tight text-white">IVVO</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="font-medium text-slate-100 truncate max-w-[200px] sm:max-w-[300px]">
                {channel.name}
              </span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-rose-400">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                LIVE
              </span>
            </button>

            {/* Top-Right Unmute Autoplay Button (Only shown when browser muted autoplay) */}
            {browserAutoplayMuted && (
              <button
                type="button"
                onClick={handleUnmuteAutoplay}
                className="absolute top-3.5 right-3.5 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-950 bg-sky-400 hover:bg-sky-300 rounded-lg shadow-lg transition-colors cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>{t.unmuteAudio}</span>
              </button>
            )}

            {/* Single-Line Scrolling Subtitle Ticker ("Бегущая строка") — strictly 1 line, 40px height */}
            {subtitlesEnabled && (
              <div
                data-testid="russian-subtitles-overlay"
                aria-live="polite"
                className="absolute bottom-0 inset-x-0 z-20 h-10 bg-[#07090d]/85 backdrop-blur-md border-t border-white/10 flex items-center overflow-hidden pointer-events-none select-none"
              >
                <div className="h-full px-3.5 bg-white/[0.04] border-r border-white/10 flex items-center font-mono text-[11px] font-semibold text-sky-400 whitespace-nowrap shrink-0">
                  {channel.languageCode} → {targetLanguage.shortCode}
                </div>

                <div
                  ref={tickerViewportRef}
                  className="relative flex-1 h-full overflow-hidden flex items-center px-3.5"
                >
                  <span
                    ref={tickerSpanRef}
                    data-testid="subtitle-ticker-line"
                    dir={isTickerRtl ? 'rtl' : 'ltr'}
                    className="inline-block whitespace-nowrap text-sm sm:text-[15px] font-medium text-white/95 leading-none will-change-transform"
                  >
                    {displayTickerContent}
                  </span>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-[#07090d]/90 to-transparent"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-[#07090d]/95 to-transparent"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Centered Cinema Focus Floating Glass Dock — ONLY 5 essential controls */}
        <nav
          aria-label={t.menuTitle}
          data-testid="cinema-floating-dock"
          className="relative z-20 inline-flex items-center gap-2 px-2.5 py-2 rounded-full bg-[#11151d]/90 backdrop-blur-xl border border-white/10 shadow-[0_12px_40px_rgba(0,0,0,0.75)]"
        >
          {/* 1. Channels Drawer Trigger */}
          <button
            type="button"
            onClick={onOpenChannelsDrawer}
            data-testid="open-channels-drawer-btn"
            aria-label={t.dockChannelsAria}
            title={t.dockChannelsTitle}
            className="w-10 h-10 inline-flex items-center justify-center rounded-full text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <ListVideo className="w-[18px] h-[18px]" />
          </button>

          {/* 2. Primary Start / Stop Translation Pill Button */}
          <button
            type="button"
            onClick={onToggleTranslation}
            data-testid="start-stop-translation-btn"
            className={`h-10 px-5 inline-flex items-center gap-2 rounded-full text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              isTranslationActive
                ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-[0_0_24px_rgba(225,29,72,0.35)]'
                : 'bg-sky-400 hover:bg-sky-300 text-slate-950 shadow-[0_0_24px_rgba(56,189,248,0.3)]'
            }`}
          >
            {isTranslationActive ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>{t.dockTranslateStop}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>{t.dockTranslateStart}</span>
              </>
            )}
          </button>

          {/* 3. Compact Target Translation Language Selector (EN -> RU / EN / ES ...) */}
          <div className="relative h-10 inline-flex items-center rounded-full bg-white/[0.06] hover:bg-white/[0.11] border border-white/8 transition-colors">
            <label htmlFor="target-language-select" className="sr-only">
              {t.dockTargetLangAria}
            </label>
            <span className="pl-3.5 pr-1 text-xs font-mono text-slate-400 pointer-events-none select-none whitespace-nowrap">
              {channel.languageCode} →
            </span>
            <select
              id="target-language-select"
              data-testid="target-language-select"
              value={targetLanguage.code}
              onChange={(e) => onSelectTargetLanguage(e.target.value)}
              aria-label={t.dockTargetLangAria}
              className="appearance-none bg-transparent pl-0.5 pr-7 py-2 text-xs font-semibold text-white focus:outline-none cursor-pointer max-w-[190px] truncate"
            >
              {TARGET_LANGUAGE_GROUPS.map((grp) => {
                const useRuLabels = uiLanguage === 'ru' || uiLanguage === 'uk';
                const groupLangs = TARGET_TRANSLATION_LANGUAGES.filter(
                  (lang) => lang.group === grp.id
                );
                if (groupLangs.length === 0) return null;
                return (
                  <optgroup
                    key={grp.id}
                    label={useRuLabels ? grp.labelRu : grp.labelEn}
                    className="bg-[#0d1117] text-slate-400 font-semibold"
                  >
                    {groupLangs.map((lang) => {
                      const localizedName = useRuLabels ? lang.name : lang.englishName;
                      const optionText =
                        localizedName.toLowerCase() === lang.nativeName.toLowerCase()
                          ? `${lang.shortCode} · ${lang.nativeName}`
                          : `${lang.shortCode} · ${localizedName} (${lang.nativeName})`;
                      return (
                        <option
                          key={lang.code}
                          value={lang.code}
                          className="bg-[#11151d] text-slate-100 font-normal"
                        >
                          {optionText}
                        </option>
                      );
                    })}
                  </optgroup>
                );
              })}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 pointer-events-none" />
          </div>

          {/* 4. Subtitles Single-Line Ticker Toggle */}
          <button
            type="button"
            onClick={onToggleSubtitles}
            aria-pressed={subtitlesEnabled}
            data-testid="toggle-subtitles-btn"
            aria-label={subtitlesEnabled ? t.dockSubtitlesHide : t.dockSubtitlesShow}
            title={subtitlesEnabled ? t.dockSubtitlesOn : t.dockSubtitlesOff}
            className={`w-10 h-10 inline-flex items-center justify-center rounded-full border transition-colors cursor-pointer shrink-0 ${
              subtitlesEnabled
                ? 'bg-sky-400/15 border-sky-400/40 text-sky-300 hover:bg-sky-400/25'
                : 'bg-transparent border-transparent text-slate-400 hover:text-white hover:bg-white/10'
            }`}
          >
            <Subtitles className="w-[18px] h-[18px]" />
          </button>

          {/* 5. Slide-Over Menu Trigger ("⋯") */}
          <button
            type="button"
            onClick={onOpenMenuDrawer}
            data-testid="open-menu-drawer-btn"
            aria-label={t.dockMenuAria}
            title={t.dockMenuTitle}
            className="w-10 h-10 inline-flex items-center justify-center rounded-full bg-white/[0.06] hover:bg-white/[0.14] text-slate-200 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <MoreHorizontal className="w-[18px] h-[18px]" />
          </button>
        </nav>
      </main>
    );
  }
);

BroadcastStage.displayName = 'BroadcastStage';
