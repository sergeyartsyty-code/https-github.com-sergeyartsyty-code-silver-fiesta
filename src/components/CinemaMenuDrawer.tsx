import React, { useState } from 'react';
import {
  X,
  Play,
  Pause,
  RefreshCw,
  Maximize2,
  PictureInPicture2,
  RotateCcw,
  Volume2,
  VolumeX,
  Plus,
  Upload,
  Monitor,
  Download,
  Trash2,
  Send,
  Languages,
  FileText,
  SlidersHorizontal,
  MessageSquareText,
  Globe,
} from 'lucide-react';
import {
  IptvChannel,
  SubtitleEntry,
  TargetLanguageOption,
  SUPPORTED_LANGUAGES,
  RUSSIAN_VOICE_PROFILES,
  formatSubtitleSRT,
} from '../utils/iptvLogic';
import {
  UI_LANGUAGE_OPTIONS,
  UiLanguageSetting,
  UiStrings,
} from '../utils/i18n';

export interface HlsQualityLevel {
  index: number;
  height: number;
  bitrateKbps: number;
  label: string;
}

interface CinemaMenuDrawerProps {
  t: UiStrings;
  isUiRtl: boolean;
  uiLanguageSetting: UiLanguageSetting;
  onSelectUiLanguageSetting: (val: UiLanguageSetting) => void;
  isOpen: boolean;
  onClose: () => void;
  channel: IptvChannel;
  targetLanguage: TargetLanguageOption;
  // Playback & stream controls
  isVideoPlaying: boolean;
  onTogglePlayPause: () => void;
  onSyncLive: () => void;
  onReloadStream: () => void;
  onPictureInPicture: () => void;
  onFullscreen: () => void;
  isProcessingSegment: boolean;
  // Stream quality & proxy
  qualityLevels: HlsQualityLevel[];
  selectedLevel: number;
  decodedResolution: string;
  onQualityChange: (levelIdx: number) => void;
  useHlsProxy: boolean;
  onToggleHlsProxy: () => void;
  // Audio mixer
  originalVolume: number;
  onOriginalVolumeChange: (val: number) => void;
  voiceoverVolume: number;
  onVoiceoverVolumeChange: (val: number) => void;
  isMuted: boolean;
  onToggleMute: () => void;
  effectiveOriginalPct: number;
  isDucked: boolean;
  selectedVoiceId: string;
  onSelectVoiceId: (id: string) => void;
  // Modals
  onOpenAddChannel: () => void;
  onOpenImportM3u: () => void;
  onOpenWindowsModal: () => void;
  // Translation history & custom tester
  entries: SubtitleEntry[];
  onSpeakTranslatedEntry: (entry: SubtitleEntry) => void;
  onClearEntries: () => void;
  onTranslateCustomPhrase: (phrase: string, sourceLang: string) => Promise<void>;
  isTranslatingCustom: boolean;
}

export const CinemaMenuDrawer: React.FC<CinemaMenuDrawerProps> = ({
  t,
  isUiRtl,
  uiLanguageSetting,
  onSelectUiLanguageSetting,
  isOpen,
  onClose,
  channel,
  targetLanguage,
  isVideoPlaying,
  onTogglePlayPause,
  onSyncLive,
  onReloadStream,
  onPictureInPicture,
  onFullscreen,
  isProcessingSegment,
  qualityLevels,
  selectedLevel,
  decodedResolution,
  onQualityChange,
  useHlsProxy,
  onToggleHlsProxy,
  originalVolume,
  onOriginalVolumeChange,
  voiceoverVolume,
  onVoiceoverVolumeChange,
  isMuted,
  onToggleMute,
  effectiveOriginalPct,
  isDucked,
  selectedVoiceId,
  onSelectVoiceId,
  onOpenAddChannel,
  onOpenImportM3u,
  onOpenWindowsModal,
  entries,
  onSpeakTranslatedEntry,
  onClearEntries,
  onTranslateCustomPhrase,
  isTranslatingCustom,
}) => {
  const [activeTab, setActiveTab] = useState<'controls' | 'transcript'>('controls');
  const [customPhrase, setCustomPhrase] = useState('');
  const [customLang, setCustomLang] = useState(channel.languageCode || 'EN');
  const [phraseError, setPhraseError] = useState('');

  if (!isOpen) return null;

  const handleDownloadSrt = () => {
    if (entries.length === 0) return;
    const srtContent = formatSubtitleSRT(entries);
    const blob = new Blob([srtContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `subtitles_${targetLanguage.code}_${Date.now()}.srt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customPhrase.trim();
    if (!trimmed) {
      setPhraseError(t.testPhraseEmptyError);
      return;
    }
    setPhraseError('');
    await onTranslateCustomPhrase(trimmed, customLang);
    setCustomPhrase('');
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      {/* Subtle Backdrop */}
      <div
        onClick={onClose}
        aria-hidden="true"
        className="fixed inset-0 bg-black/55 backdrop-blur-[2px] transition-opacity"
      />

      {/* Right Frosted Glass Slide-Over Drawer */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t.dockMenuAria}
        dir={isUiRtl ? 'rtl' : 'ltr'}
        data-testid="cinema-menu-drawer"
        className="relative z-50 w-[380px] max-w-[92vw] h-full bg-[#0d1117]/95 backdrop-blur-2xl border-l border-white/10 shadow-[-16px_0_48px_rgba(0,0,0,0.75)] flex flex-col"
      >
        {/* Drawer Header + 2-Tab Switcher */}
        <div className="px-4 pt-4 pb-3 border-b border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-white truncate">
                {t.menuTitle}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {channel.name} · {channel.languageCode} → {targetLanguage.shortCode}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.closeMenuAria}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-full transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            role="tablist"
            className="grid grid-cols-2 gap-1 p-1 bg-black/45 rounded-lg border border-white/8"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'controls'}
              onClick={() => setActiveTab('controls')}
              className={`inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                activeTab === 'controls'
                  ? 'bg-white/14 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{t.tabAudioStream}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'transcript'}
              data-testid="menu-tab-transcript"
              onClick={() => setActiveTab('transcript')}
              className={`inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                activeTab === 'transcript'
                  ? 'bg-white/14 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <MessageSquareText className="w-3.5 h-3.5" />
              <span>{t.tabTranscript(entries.length)}</span>
            </button>
          </div>
        </div>

        {/* TAB 1: Interface Language, Volume Mixer, Playback, Quality & Tools */}
        {activeTab === 'controls' ? (
          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {/* Interface Language Selector */}
            <section className="space-y-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-sky-400" />
                <span>{t.sectionInterface}</span>
              </h3>
              <div className="p-3 bg-white/[0.03] border border-white/8 rounded-xl space-y-1.5">
                <label htmlFor="ui-language-select" className="block text-xs text-slate-300">
                  {t.interfaceLangLabel}
                </label>
                <select
                  id="ui-language-select"
                  data-testid="ui-language-select"
                  value={uiLanguageSetting}
                  onChange={(e) => onSelectUiLanguageSetting(e.target.value as UiLanguageSetting)}
                  className="w-full px-3 py-2 text-xs bg-black/50 border border-white/10 rounded-lg text-slate-100 focus:outline-none focus:border-sky-400 cursor-pointer"
                >
                  <option value="auto" className="bg-[#0d1117] text-slate-100">
                    {t.interfaceLangAuto}
                  </option>
                  {UI_LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code} className="bg-[#0d1117] text-slate-100">
                      {opt.shortCode} · {opt.nativeName}
                    </option>
                  ))}
                </select>
              </div>
            </section>

            {/* Volume Mixer */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {t.sectionVolumeMixer}
                </h3>
                <button
                  type="button"
                  onClick={onToggleMute}
                  className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white cursor-pointer"
                >
                  {isMuted ? (
                    <>
                      <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                      <span>{t.soundOff}</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{t.soundOn}</span>
                    </>
                  )}
                </button>
              </div>

              <div className="p-3.5 bg-white/[0.03] border border-white/8 rounded-xl space-y-3.5">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="orig-volume-slider" className="text-slate-200">
                      {t.originalAudioLabel(channel.languageCode)}
                    </label>
                    <span className="font-mono text-slate-400 tabular-nums">
                      {originalVolume}%
                      {isDucked && (
                        <span className="text-amber-400 ml-1">
                          → {effectiveOriginalPct}%
                        </span>
                      )}
                    </span>
                  </div>
                  <input
                    id="orig-volume-slider"
                    type="range"
                    min={0}
                    max={100}
                    value={originalVolume}
                    onChange={(e) => onOriginalVolumeChange(Number(e.target.value))}
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="rus-volume-slider" className="text-slate-200">
                      {t.voiceoverAudioLabel(targetLanguage.nativeName)}
                    </label>
                    <span className="font-mono text-sky-400 tabular-nums">
                      {voiceoverVolume}%
                    </span>
                  </div>
                  <input
                    id="rus-volume-slider"
                    type="range"
                    min={0}
                    max={100}
                    value={voiceoverVolume}
                    onChange={(e) => onVoiceoverVolumeChange(Number(e.target.value))}
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                </div>

                <div className="pt-2 border-t border-white/8 flex items-center justify-between text-[11px] text-slate-400 font-mono">
                  <span>{t.micDisabled}</span>
                  <span className="text-emerald-400/90">{t.directLiveBus}</span>
                </div>
              </div>
            </section>

            {/* Playback & Screen Actions */}
            <section className="space-y-2.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {t.sectionBroadcastControls}
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onTogglePlayPause}
                  className="inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-100 bg-white/[0.06] hover:bg-white/[0.12] border border-white/8 rounded-lg transition-colors cursor-pointer"
                >
                  {isVideoPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isVideoPlaying ? t.pauseVideo : t.playVideo}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onSyncLive();
                    onClose();
                  }}
                  className="inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-100 bg-white/[0.06] hover:bg-white/[0.12] border border-white/8 rounded-lg transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isProcessingSegment ? 'animate-spin text-sky-400' : ''}`} />
                  <span>{t.syncLive}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onFullscreen();
                    onClose();
                  }}
                  className="inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-100 bg-white/[0.06] hover:bg-white/[0.12] border border-white/8 rounded-lg transition-colors cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>{t.fullscreen}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onPictureInPicture();
                    onClose();
                  }}
                  className="inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-100 bg-white/[0.06] hover:bg-white/[0.12] border border-white/8 rounded-lg transition-colors cursor-pointer"
                >
                  <PictureInPicture2 className="w-3.5 h-3.5" />
                  <span>{t.pictureInPicture}</span>
                </button>
              </div>
            </section>

            {/* Stream Quality & Voice */}
            <section className="space-y-2.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {t.sectionStreamQuality}
              </h3>
              <div className="p-3.5 bg-white/[0.03] border border-white/8 rounded-xl space-y-3">
                <div className="space-y-1">
                  <label htmlFor="hls-quality-select" className="block text-xs text-slate-300">
                    {t.videoQualityLabel}
                  </label>
                  <select
                    id="hls-quality-select"
                    value={selectedLevel}
                    onChange={(e) => onQualityChange(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs font-mono bg-black/50 border border-white/10 rounded-lg text-slate-100 focus:outline-none focus:border-sky-400"
                  >
                    <option value={-1}>{t.autoHlsLabel(decodedResolution || 'HD')}</option>
                    {qualityLevels.map((lvl) => (
                      <option key={lvl.index} value={lvl.index}>
                        {lvl.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor="russian-voice-select" className="block text-xs text-slate-300">
                    {t.voiceProfileLabel}
                  </label>
                  <select
                    id="russian-voice-select"
                    value={selectedVoiceId}
                    onChange={(e) => onSelectVoiceId(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-black/50 border border-white/10 rounded-lg text-slate-100 focus:outline-none focus:border-sky-400"
                  >
                    {RUSSIAN_VOICE_PROFILES.map((voice) => (
                      <option key={voice.id} value={voice.id}>
                        {voice.geminiVoice}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onToggleHlsProxy}
                    className={`flex-1 px-3 py-1.5 text-xs font-mono rounded-lg border transition-colors cursor-pointer ${
                      useHlsProxy
                        ? 'bg-sky-500/15 border-sky-400/40 text-sky-300'
                        : 'bg-black/40 border-white/10 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {useHlsProxy ? t.hlsProxyOn : t.hlsProxyDirect}
                  </button>
                  <button
                    type="button"
                    onClick={onReloadStream}
                    title={t.reloadStream}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-200 bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 rounded-lg transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{t.reloadStream}</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Channels & Windows App */}
            <section className="space-y-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {t.sectionChannelsApp}
              </h3>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAddChannel();
                }}
                className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-medium text-white bg-white/[0.06] hover:bg-white/[0.12] border border-white/8 rounded-lg transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Plus className="w-4 h-4 text-sky-400" />
                  <span>{t.addChannelManual}</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenImportM3u();
                }}
                className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-medium text-white bg-white/[0.06] hover:bg-white/[0.12] border border-white/8 rounded-lg transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Upload className="w-4 h-4 text-sky-400" />
                  <span>{t.importM3uPlaylist}</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenWindowsModal();
                }}
                className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-medium text-slate-200 bg-white/[0.04] hover:bg-white/[0.1] border border-white/8 rounded-lg transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Monitor className="w-4 h-4 text-slate-400" />
                  <span>{t.windowsVersion}</span>
                </span>
              </button>
            </section>
          </div>
        ) : (
          /* TAB 2: Live Translation Transcript & Custom Phrase Tester */
          <div className="flex-1 flex flex-col min-h-0">
            <div className="px-4 py-2.5 border-b border-white/8 flex items-center justify-between">
              <span className="text-xs text-slate-400 font-mono tabular-nums">
                {t.translationDirectionLabel(targetLanguage.nativeName, targetLanguage.shortCode)}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleDownloadSrt}
                  disabled={entries.length === 0}
                  title={t.downloadSrtTitle(targetLanguage.shortCode)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-200 bg-white/8 hover:bg-white/14 disabled:opacity-35 rounded-md transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>.SRT</span>
                </button>
                {entries.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearEntries}
                    aria-label={t.clearLogTitle}
                    title={t.clearLogTitle}
                    className="p-1.5 text-slate-400 hover:text-rose-400 bg-white/6 rounded-md transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div
              data-testid="translation-log-list"
              className="flex-1 overflow-y-auto p-4 space-y-2.5"
            >
              {entries.length === 0 ? (
                <div className="p-6 text-center border border-white/8 rounded-xl bg-black/30 space-y-2">
                  <FileText className="w-6 h-6 text-slate-500 mx-auto" />
                  <p className="text-xs font-medium text-slate-300">{t.logEmptyTitle}</p>
                  <p className="text-xs text-slate-400 leading-relaxed">{t.logEmptyDesc}</p>
                </div>
              ) : (
                entries.map((item) => {
                  const targetShort = item.targetLanguageLabel || targetLanguage.shortCode;
                  const displayTranslated = item.translatedText || item.russianText;
                  return (
                    <article
                      key={item.id}
                      className="p-3 bg-white/[0.03] border border-white/8 rounded-xl space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                        <div className="flex items-center gap-1.5 font-mono tabular-nums min-w-0">
                          <span className="shrink-0">{item.timestamp}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-sky-400 shrink-0">
                            {item.languageCode} → {targetShort}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onSpeakTranslatedEntry(item)}
                          className="inline-flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300 font-medium shrink-0 cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>{t.speakAgainBtn}</span>
                        </button>
                      </div>

                      <p dir="auto" className="text-xs sm:text-sm font-medium text-slate-100 leading-snug">
                        {displayTranslated}
                      </p>
                      <p dir="auto" className="text-[11px] text-slate-400 leading-snug">
                        {t.originalPrefix}: «{item.originalText}»
                      </p>
                    </article>
                  );
                })
              )}
            </div>

            {/* Compact Custom Phrase Tester */}
            <form
              onSubmit={handleCustomSubmit}
              className="p-3.5 bg-black/40 border-t border-white/10 space-y-2"
            >
              <div className="flex items-center justify-between">
                <label
                  htmlFor="custom-stream-phrase-input"
                  className="text-xs font-medium text-slate-300 flex items-center gap-1.5"
                >
                  <Languages className="w-3.5 h-3.5 text-sky-400" />
                  <span>{t.testPhraseLabel(targetLanguage.shortCode)}</span>
                </label>
                <select
                  aria-label={t.sourceLangLabel}
                  value={customLang}
                  onChange={(e) => setCustomLang(e.target.value)}
                  className="px-2 py-0.5 text-[11px] font-mono bg-black/50 border border-white/10 rounded text-slate-200"
                >
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.code}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  id="custom-stream-phrase-input"
                  type="text"
                  value={customPhrase}
                  onChange={(e) => setCustomPhrase(e.target.value)}
                  placeholder={t.testPhrasePlaceholder(targetLanguage.nativeName)}
                  className="flex-1 min-w-0 px-3 py-1.5 text-xs bg-black/50 border border-white/10 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
                <button
                  type="submit"
                  disabled={isTranslatingCustom}
                  aria-label={t.dockTranslateStart}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-950 bg-sky-400 hover:bg-sky-300 disabled:opacity-50 rounded-lg transition-colors shrink-0 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
              {phraseError && (
                <p role="alert" className="text-xs text-rose-400">
                  {phraseError}
                </p>
              )}
            </form>
          </div>
        )}
      </aside>
    </div>
  );
};
