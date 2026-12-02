import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChannelRegionId,
  DEFAULT_CHANNELS,
  IptvChannel,
  NewChannelInput,
  RUSSIAN_VOICE_PROFILES,
  SubtitleEntry,
  buildTickerLine,
  computePlaybackCatchupRate,
  createCustomChannel,
  getTargetLanguageByCode,
  mergeDefaultAndSavedChannels,
} from './utils/iptvLogic';
import {
  UiLanguageSetting,
  getUiStrings,
  isSupportedUiLanguage,
  isUiLanguageRtl,
  resolveUiLanguage,
} from './utils/i18n';
import { ChannelDirectory } from './components/ChannelDirectory';
import {
  BroadcastStage,
  BroadcastStageHandle,
  BroadcastStageMeta,
} from './components/BroadcastStage';
import { CinemaMenuDrawer } from './components/CinemaMenuDrawer';
import { AddChannelModal } from './components/AddChannelModal';
import { WindowsDesktopModal } from './components/WindowsDesktopModal';

const STORAGE_KEY_CHANNELS = 'telemost_iptv_channels_v4';
const STORAGE_KEY_TARGET_LANG = 'telemost_iptv_target_lang_v1';
const STORAGE_KEY_UI_LANG = 'telemost_iptv_ui_lang_v1';

export default function App() {
  const [channels, setChannels] = useState<IptvChannel[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_CHANNELS);
      if (saved) {
        const parsed = JSON.parse(saved);
        return mergeDefaultAndSavedChannels(DEFAULT_CHANNELS, parsed);
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_CHANNELS;
  });

  const [targetLanguageCode, setTargetLanguageCode] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_TARGET_LANG);
      if (saved) return getTargetLanguageByCode(saved).code;
    } catch {
      // ignore
    }
    return 'ru';
  });

  const targetLanguage = useMemo(
    () => getTargetLanguageByCode(targetLanguageCode),
    [targetLanguageCode]
  );

  const [uiLanguageSetting, setUiLanguageSetting] = useState<UiLanguageSetting>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_UI_LANG);
      if (saved === 'auto') return 'auto';
      if (saved && isSupportedUiLanguage(saved)) return saved;
    } catch {
      // ignore
    }
    return 'auto';
  });

  const uiLanguage = useMemo(
    () => resolveUiLanguage(uiLanguageSetting, targetLanguage.code),
    [uiLanguageSetting, targetLanguage.code]
  );
  const t = useMemo(() => getUiStrings(uiLanguage), [uiLanguage]);
  const isUiRtl = useMemo(() => isUiLanguageRtl(uiLanguage), [uiLanguage]);

  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
    document.documentElement.lang = uiLanguage;
    document.title = t.appTitle;
  }, [t, uiLanguage]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_UI_LANG, uiLanguageSetting);
    } catch {
      // ignore
    }
  }, [uiLanguageSetting]);

  const [activeChannelId, setActiveChannelId] = useState<string>(() => DEFAULT_CHANNELS[0].id);
  const [searchQuery, setSearchQuery] = useState('');
  const [languageFilter, setLanguageFilter] = useState('ALL');
  const [countryFilter, setCountryFilter] = useState('ALL');
  const [regionFilter, setRegionFilter] = useState<'ALL' | ChannelRegionId>('ALL');

  const [isTranslationActive, setIsTranslationActive] = useState(false);
  const [subtitlesEnabled, setSubtitlesEnabled] = useState(true);
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>(RUSSIAN_VOICE_PROFILES[0].id);

  const [originalVolume, setOriginalVolume] = useState(75);
  const [voiceoverVolume, setVoiceoverVolume] = useState(95);
  const [isMuted, setIsMuted] = useState(false);
  const [useHlsProxy, setUseHlsProxy] = useState(true);

  const [subtitleLog, setSubtitleLog] = useState<SubtitleEntry[]>([]);
  const [tickerHistory, setTickerHistory] = useState<string[]>([]);
  const [interimTranslatedText, setInterimTranslatedText] = useState<string>('');
  const [liveStatusMessage, setLiveStatusMessage] = useState<string>('');
  const [isRussianSpeaking, setIsRussianSpeaking] = useState(false);
  const [isProcessingSegment, setIsProcessingSegment] = useState(false);
  const [isTranslatingCustom, setIsTranslatingCustom] = useState(false);
  const [resyncCounter, setResyncCounter] = useState(0);

  // Slide-over drawers & modals (hidden by default for Cinema Focus minimalism)
  const [isChannelsDrawerOpen, setIsChannelsDrawerOpen] = useState(false);
  const [isMenuDrawerOpen, setIsMenuDrawerOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addModalTab, setAddModalTab] = useState<'manual' | 'm3u'>('manual');
  const [isWindowsModalOpen, setIsWindowsModalOpen] = useState(false);

  const [stageMeta, setStageMeta] = useState<BroadcastStageMeta>({
    isVideoPlaying: true,
    qualityLevels: [],
    selectedLevel: -1,
    decodedResolution: '',
    effectiveOriginalPct: 75,
    isDucked: false,
  });

  const stageRef = useRef<BroadcastStageHandle | null>(null);

  // Dedicated 24kHz WebAudio streaming player for gapless low-latency live voiceover
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeWebAudioSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  // One-shot HTMLAudioElement for replaying historical log entries or custom phrases
  const replayAudioRef = useRef<HTMLAudioElement | null>(null);
  const streamStartSecRef = useRef<number>(0);
  const voiceoverVolumeRef = useRef<number>(voiceoverVolume);
  const isMutedRef = useRef<boolean>(isMuted);
  const targetLanguageRef = useRef(targetLanguage);
  const selectedVoiceIdRef = useRef<string>(selectedVoiceId);

  useEffect(() => {
    selectedVoiceIdRef.current = selectedVoiceId;
  }, [selectedVoiceId]);

  useEffect(() => {
    targetLanguageRef.current = targetLanguage;
    try {
      localStorage.setItem(STORAGE_KEY_TARGET_LANG, targetLanguage.code);
    } catch {
      // ignore
    }
  }, [targetLanguage]);

  useEffect(() => {
    voiceoverVolumeRef.current = voiceoverVolume;
    isMutedRef.current = isMuted;
    const gain = isMuted ? 0 : Math.max(0, Math.min(1, voiceoverVolume / 100));
    if (gainNodeRef.current && audioCtxRef.current) {
      gainNodeRef.current.gain.setTargetAtTime(gain, audioCtxRef.current.currentTime, 0.03);
    }
    if (replayAudioRef.current) {
      replayAudioRef.current.volume = gain;
    }
  }, [voiceoverVolume, isMuted]);

  // Escape key closes open drawers/modals smoothly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsChannelsDrawerOpen(false);
        setIsMenuDrawerOpen(false);
        setIsAddModalOpen(false);
        setIsWindowsModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeChannel =
    channels.find((ch) => ch.id === activeChannelId) ?? channels[0] ?? DEFAULT_CHANNELS[0];

  const tickerText = useMemo(
    () => buildTickerLine(tickerHistory, interimTranslatedText, 480),
    [tickerHistory, interimTranslatedText]
  );

  // Persist channels when custom channels are added/removed
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_CHANNELS, JSON.stringify(channels));
    } catch {
      // ignore
    }
  }, [channels]);

  const ensureWebAudioContext = useCallback(() => {
    if (typeof window === 'undefined') return null;
    if (!audioCtxRef.current) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      let ctx: AudioContext;
      try {
        ctx = new AudioCtx({ sampleRate: 24000 });
      } catch {
        ctx = new AudioCtx();
      }
      const gain = ctx.createGain();
      gain.gain.value = isMutedRef.current
        ? 0
        : Math.max(0, Math.min(1, voiceoverVolumeRef.current / 100));
      gain.connect(ctx.destination);
      audioCtxRef.current = ctx;
      gainNodeRef.current = gain;
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  }, []);

  const stopActiveVoiceover = useCallback(() => {
    for (const src of activeWebAudioSourcesRef.current) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // ignore already stopped source
      }
    }
    activeWebAudioSourcesRef.current.clear();
    nextStartTimeRef.current = 0;

    if (replayAudioRef.current) {
      replayAudioRef.current.pause();
      replayAudioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsRussianSpeaking(false);
  }, []);

  /**
   * Gaplessly schedules incoming raw 24kHz 16-bit LE mono PCM chunks from Gemini Live
   * using AudioBufferSourceNode.start(nextStartTime), with smooth catchup playbackRate
   * and a hard drift clamp so translated voiceover stays locked to live video.
   */
  const scheduleLivePcm24kChunk = useCallback(
    (pcm24kBase64: string, sampleRate = 24000) => {
      const ctx = ensureWebAudioContext();
      const gainNode = gainNodeRef.current;
      if (!ctx || !gainNode) return;

      try {
        const binaryStr = window.atob(pcm24kBase64);
        const byteLen = binaryStr.length & ~1;
        if (byteLen < 2) return;

        const bytes = new Uint8Array(byteLen);
        for (let i = 0; i < byteLen; i++) {
          bytes[i] = binaryStr.charCodeAt(i);
        }

        const int16 = new Int16Array(bytes.buffer);
        const float32 = new Float32Array(int16.length);
        for (let i = 0; i < int16.length; i++) {
          float32[i] = int16[i] / 32768;
        }

        const audioBuffer = ctx.createBuffer(1, float32.length, sampleRate);
        audioBuffer.copyToChannel(float32, 0);

        const now = ctx.currentTime;
        const bufferedAheadSec = Math.max(0, nextStartTimeRef.current - now);

        // Only hard-reset if audio fell > 14s behind (e.g. tab backgrounded/frozen);
        // normal long translated paragraphs smoothly catch up via playbackRate without cutting words.
        if (bufferedAheadSec > 14.0) {
          for (const oldSrc of activeWebAudioSourcesRef.current) {
            try {
              oldSrc.stop();
              oldSrc.disconnect();
            } catch {
              // ignore
            }
          }
          activeWebAudioSourcesRef.current.clear();
          nextStartTimeRef.current = now + 0.12;
        }

        const effectiveBuffered = Math.max(0, nextStartTimeRef.current - now);
        const catchupRate = computePlaybackCatchupRate(effectiveBuffered);

        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.playbackRate.value = catchupRate;
        source.connect(gainNode);

        // Give fresh utterances a 120ms jitter cushion over HTTPS SSE to prevent micro-stutters
        const isFreshUtterance = nextStartTimeRef.current <= now + 0.01;
        const startAt = isFreshUtterance ? now + 0.12 : nextStartTimeRef.current;
        nextStartTimeRef.current = startAt + audioBuffer.duration / catchupRate;

        activeWebAudioSourcesRef.current.add(source);
        setIsRussianSpeaking(true);

        source.onended = () => {
          activeWebAudioSourcesRef.current.delete(source);
          if (activeWebAudioSourcesRef.current.size === 0) {
            setIsRussianSpeaking(false);
          }
        };

        source.start(startAt);
      } catch {
        // ignore decode error
      }
    },
    [ensureWebAudioContext]
  );

  /**
   * Plays a completed WAV audio entry (from history replay, non-HLS video chunk, or custom test phrase).
   */
  const playOneShotVoiceover = useCallback(
    (translatedText: string, audioWavBase64?: string | null, langLocale?: string) => {
      stopActiveVoiceover();
      setIsRussianSpeaking(true);
      const effectiveVol = isMutedRef.current
        ? 0
        : Math.max(0, Math.min(1, voiceoverVolumeRef.current / 100));

      if (audioWavBase64) {
        const audio = new Audio(`data:audio/wav;base64,${audioWavBase64}`);
        audio.volume = effectiveVol;
        replayAudioRef.current = audio;

        const finish = () => {
          replayAudioRef.current = null;
          setIsRussianSpeaking(false);
        };
        audio.onended = finish;
        audio.onerror = finish;
        audio.play().catch(finish);
        return;
      }

      if (typeof window !== 'undefined' && 'speechSynthesis' in window && translatedText) {
        try {
          const utterance = new SpeechSynthesisUtterance(translatedText);
          utterance.lang = langLocale || targetLanguageRef.current.speechLocale;
          utterance.rate = 1.04;
          utterance.volume = effectiveVol;

          let done = false;
          const finish = () => {
            if (done) return;
            done = true;
            setIsRussianSpeaking(false);
          };
          utterance.onend = finish;
          utterance.onerror = finish;
          window.speechSynthesis.speak(utterance);
          window.setTimeout(finish, 4500);
          return;
        } catch {
          // fallback below
        }
      }

      window.setTimeout(() => setIsRussianSpeaking(false), 1800);
    },
    [stopActiveVoiceover]
  );

  // Connect to continuous, auto-rotating, multilingual live HLS audio translation SSE stream
  useEffect(() => {
    if (!isTranslationActive) {
      stopActiveVoiceover();
      setIsProcessingSegment(false);
      setLiveStatusMessage('');
      setInterimTranslatedText('');
      return;
    }

    const isHlsStream =
      activeChannel.streamUrl.toLowerCase().includes('.m3u8') ||
      activeChannel.streamUrl.toLowerCase().includes('.m3u');

    if (!isHlsStream) {
      setLiveStatusMessage(
        tRef.current.tickerActiveConnecting(
          activeChannel.name,
          activeChannel.languageCode,
          targetLanguage.shortCode
        )
      );
      return;
    }

    let isDisposed = false;
    let reconnectTimer: number | null = null;
    let es: EventSource | null = null;

    setIsProcessingSegment(true);
    setInterimTranslatedText('');
    setLiveStatusMessage(
      tRef.current.tickerActiveConnecting(
        activeChannel.name,
        activeChannel.languageCode,
        targetLanguage.shortCode
      )
    );

    const connectSse = (attempt: number) => {
      if (isDisposed) return;

      const sseUrl = `/api/live-translation/stream?streamUrl=${encodeURIComponent(
        activeChannel.streamUrl
      )}&channelName=${encodeURIComponent(
        activeChannel.name
      )}&languageCode=${encodeURIComponent(
        activeChannel.languageCode
      )}&targetLanguageCode=${encodeURIComponent(
        targetLanguage.code
      )}&t=${resyncCounter}-${attempt}`;

      es = new EventSource(sseUrl);

      es.onmessage = (event) => {
        if (isDisposed) return;
        try {
          const data = JSON.parse(event.data);
          const voiceProfile =
            RUSSIAN_VOICE_PROFILES.find((v) => v.id === selectedVoiceIdRef.current) ??
            RUSSIAN_VOICE_PROFILES[0];

          if (data.type === 'status') {
            setLiveStatusMessage(
              tRef.current.tickerActiveConnecting(
                activeChannel.name,
                activeChannel.languageCode,
                targetLanguage.shortCode
              )
            );
            return;
          }

          if (data.type === 'audio_chunk' && data.pcm24kBase64) {
            scheduleLivePcm24kChunk(data.pcm24kBase64, data.sampleRate || 24000);
            return;
          }

          if (data.type === 'interim') {
            const liveText = data.translatedText || data.russianText || '';
            if (liveText) {
              setInterimTranslatedText(liveText);
            } else if (data.originalText) {
              setLiveStatusMessage(
                tRef.current.tickerTranslatingLive(
                  activeChannel.languageCode,
                  targetLanguage.shortCode
                )
              );
            }
            return;
          }

          if (data.type === 'error') {
            if (typeof data.message === 'string' && data.message.trim()) {
              setLiveStatusMessage(data.message.trim());
            }
            if (data.fatal) {
              setIsProcessingSegment(false);
              if (es) {
                es.close();
                es = null;
              }
            }
            return;
          }

          if (data.type === 'segment') {
            const finalTranslated = data.translatedText || data.russianText || '';
            if (!finalTranslated) return;

            const startSec = streamStartSecRef.current;
            const endSec = startSec + 6;
            streamStartSecRef.current = endSec;

            const completedEntry: SubtitleEntry = {
              id:
                data.id ||
                `live-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              channelId: activeChannel.id,
              channelName: activeChannel.name,
              languageCode: activeChannel.languageCode,
              languageName: activeChannel.languageName,
              targetLanguageCode: data.targetLanguageCode || targetLanguage.code,
              targetLanguageLabel: data.targetLanguageLabel || targetLanguage.shortCode,
              originalText: data.originalText || 'Прямая речь из эфира',
              translatedText: finalTranslated,
              russianText: finalTranslated,
              timestamp:
                data.timestamp ||
                new Date().toLocaleTimeString('ru-RU', { hour12: false }),
              startSec,
              endSec,
              sourceMode: 'live-hls-stream',
              voiceUsed: voiceProfile.label,
              audioWavBase64: data.audioWavBase64 || null,
            };

            setInterimTranslatedText('');
            setTickerHistory((prev) => [...prev.slice(-10), finalTranslated]);
            setSubtitleLog((prev) => [completedEntry, ...prev.slice(0, 59)]);
          }
        } catch {
          // ignore malformed SSE payload
        }
      };

      es.onerror = () => {
        if (isDisposed || !es) return;
        if (es.readyState === EventSource.CLOSED) {
          es.close();
          es = null;
          reconnectTimer = window.setTimeout(() => {
            connectSse(attempt + 1);
          }, Math.min(5000, 1500 + attempt * 500));
        }
      };
    };

    connectSse(0);

    return () => {
      isDisposed = true;
      if (reconnectTimer) {
        window.clearTimeout(reconnectTimer);
      }
      if (es) {
        es.close();
      }
      setIsProcessingSegment(false);
    };
  }, [
    isTranslationActive,
    activeChannel.id,
    activeChannel.streamUrl,
    activeChannel.name,
    activeChannel.languageCode,
    activeChannel.languageName,
    targetLanguage.code,
    targetLanguage.shortCode,
    resyncCounter,
    scheduleLivePcm24kChunk,
    stopActiveVoiceover,
  ]);

  /**
   * Callback for non-HLS custom video streams where BroadcastStage captures internal <video> audio chunks
   */
  const handleLiveAudioChunkCaptured = useCallback(
    async (audioBase64: string, mimeType: string) => {
      const isHlsStream =
        activeChannel.streamUrl.toLowerCase().includes('.m3u8') ||
        activeChannel.streamUrl.toLowerCase().includes('.m3u');
      if (isHlsStream || !isTranslationActive) {
        return;
      }

      setIsProcessingSegment(true);
      try {
        const resp = await fetch('/api/translate-audio', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            audioBase64,
            mimeType,
            sourceLanguage: activeChannel.languageCode,
            targetLanguageCode: targetLanguage.code,
            channelName: activeChannel.name,
          }),
        });
        if (!resp.ok) return;
        const data = await resp.json();
        const translatedText = data.translatedText || data.russianText || '';
        if (!translatedText) return;

        const voiceProfile =
          RUSSIAN_VOICE_PROFILES.find((v) => v.id === selectedVoiceId) ??
          RUSSIAN_VOICE_PROFILES[0];

        const startSec = streamStartSecRef.current;
        const endSec = startSec + 6;
        streamStartSecRef.current = endSec;

        const entry: SubtitleEntry = {
          id: `vid-sub-${Date.now()}`,
          channelId: activeChannel.id,
          channelName: activeChannel.name,
          languageCode: activeChannel.languageCode,
          languageName: activeChannel.languageName,
          targetLanguageCode: targetLanguage.code,
          targetLanguageLabel: targetLanguage.shortCode,
          originalText: data.originalText || 'Прямой эфир',
          translatedText,
          russianText: translatedText,
          timestamp:
            data.timestamp ||
            new Date().toLocaleTimeString('ru-RU', { hour12: false }),
          startSec,
          endSec,
          sourceMode: 'internal-audio-capture',
          voiceUsed: voiceProfile.label,
          audioWavBase64: data.audioWavBase64 || null,
        };

        setTickerHistory((prev) => [...prev.slice(-10), translatedText]);
        setSubtitleLog((prev) => [entry, ...prev.slice(0, 59)]);
        playOneShotVoiceover(translatedText, entry.audioWavBase64, targetLanguage.speechLocale);
      } catch {
        // ignore
      } finally {
        setIsProcessingSegment(false);
      }
    },
    [activeChannel, isTranslationActive, targetLanguage, selectedVoiceId, playOneShotVoiceover]
  );

  const handleToggleTranslation = () => {
    ensureWebAudioContext();
    setIsTranslationActive((prev) => {
      const next = !prev;
      if (!next) {
        stopActiveVoiceover();
        setInterimTranslatedText('');
      }
      return next;
    });
  };

  const handleSelectTargetLanguage = (code: string) => {
    const nextLang = getTargetLanguageByCode(code);
    if (nextLang.code === targetLanguage.code) return;
    ensureWebAudioContext();
    stopActiveVoiceover();
    setTickerHistory([]);
    setInterimTranslatedText('');
    setTargetLanguageCode(nextLang.code);
  };

  const handleSelectChannel = (channel: IptvChannel) => {
    if (channel.id === activeChannelId) return;
    stopActiveVoiceover();
    setTickerHistory([]);
    setInterimTranslatedText('');
    setActiveChannelId(channel.id);
  };

  const handleResyncStreamTranslation = () => {
    ensureWebAudioContext();
    stageRef.current?.syncLiveEdge();
    stopActiveVoiceover();
    setInterimTranslatedText('');
    if (!isTranslationActive) {
      setIsTranslationActive(true);
    } else {
      setResyncCounter((c) => c + 1);
    }
  };

  const handleAddCustomChannel = (input: NewChannelInput): IptvChannel => {
    const newCh = createCustomChannel(input, channels);
    setChannels((prev) => [...prev, newCh]);
    stopActiveVoiceover();
    setTickerHistory([]);
    setInterimTranslatedText('');
    setActiveChannelId(newCh.id);
    return newCh;
  };

  const handleImportM3uChannels = (inputs: NewChannelInput[]): number => {
    let currentList = [...channels];
    const added: IptvChannel[] = [];
    for (const item of inputs) {
      const created = createCustomChannel(item, currentList);
      currentList.push(created);
      added.push(created);
    }
    if (added.length > 0) {
      setChannels(currentList);
      stopActiveVoiceover();
      setTickerHistory([]);
      setInterimTranslatedText('');
      setActiveChannelId(added[0].id);
    }
    return added.length;
  };

  const handleDeleteCustomChannel = (channelId: string) => {
    setChannels((prev) => {
      const remaining = prev.filter((ch) => ch.id !== channelId);
      if (activeChannelId === channelId && remaining.length > 0) {
        setActiveChannelId(remaining[0].id);
      }
      return remaining;
    });
  };

  const handleTranslateCustomPhrase = async (phrase: string, sourceLang: string) => {
    ensureWebAudioContext();
    setIsTranslatingCustom(true);
    const voiceProfile =
      RUSSIAN_VOICE_PROFILES.find((v) => v.id === selectedVoiceId) ??
      RUSSIAN_VOICE_PROFILES[0];

    try {
      const response = await fetch('/api/translate-custom-text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          originalText: phrase,
          sourceLanguage: sourceLang,
          targetLanguageCode: targetLanguage.code,
          channelName: activeChannel.name,
          voiceName: voiceProfile.geminiVoice,
        }),
      });

      if (!response.ok) {
        throw new Error('Request failed');
      }

      const data = await response.json();
      const translatedText = data.translatedText || data.russianText || phrase;

      const startSec = streamStartSecRef.current;
      const endSec = startSec + 5;
      streamStartSecRef.current = endSec;

      const entry: SubtitleEntry = {
        id: `custom-sub-${Date.now()}`,
        channelId: activeChannel.id,
        channelName: activeChannel.name,
        languageCode: sourceLang,
        languageName: sourceLang,
        targetLanguageCode: targetLanguage.code,
        targetLanguageLabel: targetLanguage.shortCode,
        originalText: phrase,
        translatedText,
        russianText: translatedText,
        timestamp: new Date().toLocaleTimeString('ru-RU', { hour12: false }),
        startSec,
        endSec,
        sourceMode: 'internal-audio-capture',
        voiceUsed: voiceProfile.label,
        audioWavBase64: data.audioWavBase64 || null,
      };

      setTickerHistory((prev) => [...prev.slice(-10), translatedText]);
      setSubtitleLog((prev) => [entry, ...prev]);
      playOneShotVoiceover(translatedText, data.audioWavBase64, targetLanguage.speechLocale);
    } catch {
      // ignore
    } finally {
      setIsTranslatingCustom(false);
    }
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#07090d] text-slate-100">
      {/* Main Cinema Focus Stage + Centered 5-Control Floating Glass Dock */}
      <BroadcastStage
        ref={stageRef}
        t={t}
        uiLanguage={uiLanguage}
        channel={activeChannel}
        targetLanguage={targetLanguage}
        onSelectTargetLanguage={handleSelectTargetLanguage}
        isTranslationActive={isTranslationActive}
        onToggleTranslation={handleToggleTranslation}
        subtitlesEnabled={subtitlesEnabled}
        onToggleSubtitles={() => setSubtitlesEnabled((s) => !s)}
        tickerText={tickerText}
        liveStatusMessage={liveStatusMessage}
        isRussianSpeaking={isRussianSpeaking}
        originalVolume={originalVolume}
        voiceoverVolume={voiceoverVolume}
        isMuted={isMuted}
        onClearMuted={() => setIsMuted(false)}
        useHlsProxy={useHlsProxy}
        onOpenChannelsDrawer={() => {
          setIsMenuDrawerOpen(false);
          setIsChannelsDrawerOpen(true);
        }}
        onOpenMenuDrawer={() => {
          setIsChannelsDrawerOpen(false);
          setIsMenuDrawerOpen(true);
        }}
        onMetaChange={setStageMeta}
        onLiveAudioChunkCaptured={handleLiveAudioChunkCaptured}
      />

      {/* Left Slide-Over Glass Drawer: Channels Directory */}
      <ChannelDirectory
        t={t}
        uiLanguage={uiLanguage}
        isUiRtl={isUiRtl}
        isOpen={isChannelsDrawerOpen}
        onClose={() => setIsChannelsDrawerOpen(false)}
        channels={channels}
        activeChannelId={activeChannel.id}
        onSelectChannel={handleSelectChannel}
        onDeleteCustomChannel={handleDeleteCustomChannel}
        onOpenAddModal={() => {
          setAddModalTab('manual');
          setIsAddModalOpen(true);
        }}
        onOpenM3uModal={() => {
          setAddModalTab('m3u');
          setIsAddModalOpen(true);
        }}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        languageFilter={languageFilter}
        onLanguageFilterChange={setLanguageFilter}
        countryFilter={countryFilter}
        onCountryFilterChange={setCountryFilter}
        regionFilter={regionFilter}
        onRegionFilterChange={setRegionFilter}
        isTranslationActive={isTranslationActive}
        targetLanguageShortCode={targetLanguage.shortCode}
      />

      {/* Right Slide-Over Glass Drawer: Volume Mixer, Stream Controls, Transcript Log & Tools */}
      <CinemaMenuDrawer
        t={t}
        isUiRtl={isUiRtl}
        uiLanguageSetting={uiLanguageSetting}
        onSelectUiLanguageSetting={setUiLanguageSetting}
        isOpen={isMenuDrawerOpen}
        onClose={() => setIsMenuDrawerOpen(false)}
        channel={activeChannel}
        targetLanguage={targetLanguage}
        isVideoPlaying={stageMeta.isVideoPlaying}
        onTogglePlayPause={() => stageRef.current?.togglePlayPause()}
        onSyncLive={handleResyncStreamTranslation}
        onReloadStream={() => stageRef.current?.reloadStream()}
        onPictureInPicture={() => stageRef.current?.togglePictureInPicture()}
        onFullscreen={() => stageRef.current?.toggleFullscreen()}
        isProcessingSegment={isProcessingSegment}
        qualityLevels={stageMeta.qualityLevels}
        selectedLevel={stageMeta.selectedLevel}
        decodedResolution={stageMeta.decodedResolution}
        onQualityChange={(lvl) => stageRef.current?.setQualityLevel(lvl)}
        useHlsProxy={useHlsProxy}
        onToggleHlsProxy={() => setUseHlsProxy((p) => !p)}
        originalVolume={originalVolume}
        onOriginalVolumeChange={(val) => {
          setOriginalVolume(val);
          stageRef.current?.unmuteBrowserAutoplay();
        }}
        voiceoverVolume={voiceoverVolume}
        onVoiceoverVolumeChange={setVoiceoverVolume}
        isMuted={isMuted}
        onToggleMute={() => setIsMuted((m) => !m)}
        effectiveOriginalPct={stageMeta.effectiveOriginalPct}
        isDucked={stageMeta.isDucked}
        selectedVoiceId={selectedVoiceId}
        onSelectVoiceId={setSelectedVoiceId}
        onOpenAddChannel={() => {
          setAddModalTab('manual');
          setIsAddModalOpen(true);
        }}
        onOpenImportM3u={() => {
          setAddModalTab('m3u');
          setIsAddModalOpen(true);
        }}
        onOpenWindowsModal={() => setIsWindowsModalOpen(true)}
        entries={subtitleLog}
        onSpeakTranslatedEntry={(entry) =>
          playOneShotVoiceover(
            entry.translatedText || entry.russianText,
            entry.audioWavBase64,
            getTargetLanguageByCode(entry.targetLanguageCode).speechLocale
          )
        }
        onClearEntries={() => {
          setSubtitleLog([]);
          setTickerHistory([]);
        }}
        onTranslateCustomPhrase={handleTranslateCustomPhrase}
        isTranslatingCustom={isTranslatingCustom}
      />

      {/* Add Channel / M3U Modal */}
      <AddChannelModal
        t={t}
        isUiRtl={isUiRtl}
        isOpen={isAddModalOpen}
        initialTab={addModalTab}
        onClose={() => setIsAddModalOpen(false)}
        onAddChannel={handleAddCustomChannel}
        onImportChannels={handleImportM3uChannels}
      />

      {/* Windows 10/11 Desktop Client Modal */}
      <WindowsDesktopModal
        t={t}
        isUiRtl={isUiRtl}
        isOpen={isWindowsModalOpen}
        onClose={() => setIsWindowsModalOpen(false)}
      />
    </div>
  );
}
