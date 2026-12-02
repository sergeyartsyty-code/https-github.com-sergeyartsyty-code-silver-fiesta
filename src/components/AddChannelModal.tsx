import React, { useEffect, useState } from 'react';
import { X, PlusCircle, Upload, AlertCircle } from 'lucide-react';
import {
  IptvChannel,
  NewChannelInput,
  SUPPORTED_LANGUAGES,
  validateChannelInput,
  parseM3UPlaylist,
} from '../utils/iptvLogic';
import type { UiStrings } from '../utils/i18n';

interface AddChannelModalProps {
  t: UiStrings;
  isUiRtl: boolean;
  isOpen: boolean;
  initialTab?: 'manual' | 'm3u';
  onClose: () => void;
  onAddChannel: (input: NewChannelInput) => IptvChannel;
  onImportChannels: (inputs: NewChannelInput[]) => number;
}

const SAMPLE_TEST_STREAMS = [
  {
    name: 'Red Bull TV Global HD',
    url: 'https://rbmn-live.akamaized.net/hls/live/590964/BoRB-AT/master.m3u8',
    lang: 'EN',
    country: 'AT',
    category: 'Sports',
  },
  {
    name: 'Sky News Arabia Live',
    url: 'https://stream.skynewsarabia.com/hls/sna.m3u8',
    lang: 'AR',
    country: 'UAE',
    category: 'News',
  },
  {
    name: 'Bavaria BR Fernsehen HD',
    url: 'https://mcdn.br.de/br/fs/bfs_sued/hls/de/master.m3u8',
    lang: 'DE',
    country: 'DE',
    category: 'Live TV',
  },
];

export const AddChannelModal: React.FC<AddChannelModalProps> = ({
  t,
  isUiRtl,
  isOpen,
  initialTab = 'manual',
  onClose,
  onAddChannel,
  onImportChannels,
}) => {
  const [activeTab, setActiveTab] = useState<'manual' | 'm3u'>(initialTab);
  const [name, setName] = useState('');
  const [streamUrl, setStreamUrl] = useState('');
  const [languageCode, setLanguageCode] = useState('EN');
  const [country, setCountry] = useState('');
  const [category, setCategory] = useState('Live TV');
  const [errors, setErrors] = useState<{ name?: string; streamUrl?: string; languageCode?: string }>({});

  const [m3uText, setM3uText] = useState('');
  const [m3uError, setM3uError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setErrors({});
      setM3uError('');
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const langMeta =
      SUPPORTED_LANGUAGES.find((l) => l.code === languageCode) ?? SUPPORTED_LANGUAGES[0];

    const input: NewChannelInput = {
      name,
      streamUrl,
      languageCode,
      languageName: langMeta.name,
      country: country || langMeta.defaultCountry,
      category,
    };

    const validation = validateChannelInput(input);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    onAddChannel(input);
    setName('');
    setStreamUrl('');
    setCountry('');
    onClose();
  };

  const handleM3uSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!m3uText.trim()) {
      setM3uError(t.m3uEmptyError);
      return;
    }
    const parsed = parseM3UPlaylist(m3uText);
    if (parsed.length === 0) {
      setM3uError(t.m3uParseError);
      return;
    }
    setM3uError('');
    onImportChannels(parsed);
    setM3uText('');
    onClose();
  };

  const fillPreset = (preset: (typeof SAMPLE_TEST_STREAMS)[number]) => {
    setName(preset.name);
    setStreamUrl(preset.url);
    setLanguageCode(preset.lang);
    setCountry(preset.country);
    setCategory(preset.category);
    setErrors({});
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-channel-modal-title"
      dir={isUiRtl ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-lg shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div>
            <h2 id="add-channel-modal-title" className="text-base font-semibold text-white">
              {t.addModalTitle}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {t.addModalSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeBtn}
            className="p-1.5 text-slate-400 hover:text-white rounded-md transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="flex items-center gap-1 px-5 pt-3 bg-slate-950/50 border-b border-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab('manual')}
            className={`px-4 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'manual'
                ? 'border-sky-500 text-sky-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {t.addModalTabManual}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('m3u')}
            className={`px-4 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'm3u'
                ? 'border-sky-500 text-sky-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {t.addModalTabM3u}
          </button>
        </div>

        {activeTab === 'manual' ? (
          <form onSubmit={handleManualSubmit} noValidate className="p-5 space-y-4">
            {/* Quick Fill Test Presets */}
            <div className="space-y-1.5">
              <span className="block text-xs text-slate-400">
                {t.quickFillLabel}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {SAMPLE_TEST_STREAMS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => fillPreset(preset)}
                    className="px-2.5 py-1 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 rounded transition-colors cursor-pointer"
                  >
                    + {preset.name} ({preset.lang})
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="channel-name-input" className="block text-xs font-medium text-slate-200 mb-1">
                {t.channelNameLabel}
              </label>
              <input
                id="channel-name-input"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.channelNamePlaceholder}
                className="w-full px-3 py-2 text-sm bg-slate-950 border border-slate-700 rounded-md text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
              />
              {errors.name && (
                <p role="alert" className="mt-1 text-xs text-rose-400 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{errors.name}</span>
                </p>
              )}
            </div>

            <div>
              <label htmlFor="channel-url-input" className="block text-xs font-medium text-slate-200 mb-1">
                {t.streamUrlLabel}
              </label>
              <input
                id="channel-url-input"
                type="url"
                value={streamUrl}
                onChange={(e) => setStreamUrl(e.target.value)}
                placeholder="https://example.com/live/stream.m3u8"
                className="w-full px-3 py-2 text-sm font-mono bg-slate-950 border border-slate-700 rounded-md text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
              />
              {errors.streamUrl && (
                <p role="alert" className="mt-1 text-xs text-rose-400 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{errors.streamUrl}</span>
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="channel-lang-select" className="block text-xs font-medium text-slate-200 mb-1">
                  {t.sourceLangLabel}
                </label>
                <select
                  id="channel-lang-select"
                  value={languageCode}
                  onChange={(e) => setLanguageCode(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-950 border border-slate-700 rounded-md text-white focus:outline-none focus:border-sky-500"
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.code}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="channel-country-input" className="block text-xs font-medium text-slate-200 mb-1">
                  {t.countryCategoryLabel}
                </label>
                <input
                  id="channel-country-input"
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder={t.countryPlaceholder}
                  className="w-full px-3 py-2 text-sm bg-slate-950 border border-slate-700 rounded-md text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 rounded-md transition-colors cursor-pointer"
              >
                {t.cancelBtn}
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded-md transition-colors cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                <span>{t.connectChannelBtn}</span>
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleM3uSubmit} className="p-5 space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="m3u-textarea" className="block text-xs font-medium text-slate-200">
                  {t.m3uContentLabel}
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setM3uText(
                      `#EXTM3U\n#EXTINF:-1 tvg-language="DE" group-title="Science",ZDF Wissen HD\nhttps://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8\n#EXTINF:-1 tvg-language="FR" group-title="News",Arte Direct Français\nhttps://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoy.mp4`
                    )
                  }
                  className="text-xs text-sky-400 hover:text-sky-300 cursor-pointer"
                >
                  {t.insertM3uSample}
                </button>
              </div>
              <textarea
                id="m3u-textarea"
                rows={5}
                value={m3uText}
                onChange={(e) => setM3uText(e.target.value)}
                placeholder={'#EXTM3U\n#EXTINF:-1 tvg-language="EN",BBC World\nhttps://example.com/stream.m3u8'}
                className="w-full p-3 text-xs font-mono bg-slate-950 border border-slate-700 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
              />
              {m3uError && (
                <p role="alert" className="mt-1 text-xs text-rose-400 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{m3uError}</span>
                </p>
              )}
            </div>

            <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 rounded-md transition-colors cursor-pointer"
              >
                {t.cancelBtn}
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded-md transition-colors cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>{t.importChannelsBtn}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
