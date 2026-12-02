import React, { useMemo, useState } from 'react';
import {
  Plus,
  Upload,
  Trash2,
  Search,
  Volume2,
  X,
  ChevronDown,
  ChevronRight,
  Globe,
} from 'lucide-react';
import {
  CHANNEL_REGIONS,
  ChannelRegionId,
  IptvChannel,
  filterChannels,
  getCountrySummaryList,
  groupChannelsByCountry,
} from '../utils/iptvLogic';
import type { UiLanguageCode, UiStrings } from '../utils/i18n';

interface ChannelDirectoryProps {
  t: UiStrings;
  uiLanguage: UiLanguageCode;
  isUiRtl: boolean;
  isOpen: boolean;
  onClose: () => void;
  channels: IptvChannel[];
  activeChannelId: string;
  onSelectChannel: (channel: IptvChannel) => void;
  onDeleteCustomChannel: (channelId: string) => void;
  onOpenAddModal: () => void;
  onOpenM3uModal: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  languageFilter: string;
  onLanguageFilterChange: (lang: string) => void;
  countryFilter: string;
  onCountryFilterChange: (country: string) => void;
  regionFilter: 'ALL' | ChannelRegionId;
  onRegionFilterChange: (region: 'ALL' | ChannelRegionId) => void;
  isTranslationActive: boolean;
  targetLanguageShortCode?: string;
}

const NATIVE_BROADCAST_LANG: Record<string, string> = {
  RU: 'Русский',
  EN: 'English',
  DE: 'Deutsch',
  ES: 'Español',
  FR: 'Français',
  KO: '한국어',
  AR: 'العربية',
  IT: 'Italiano',
  PT: 'Português',
  TR: 'Türkçe',
  JA: '日本語',
  ZH: '中文',
  PL: 'Polski',
  UK: 'Українська',
  FA: 'فارسی',
  HE: 'עברית',
  VI: 'Tiếng Việt',
  HI: 'हिन्दी',
  UR: 'اردو',
  ID: 'Indonesia',
  TH: 'ไทย',
  NL: 'Nederlands',
  SV: 'Svenska',
  EL: 'Ελληνικά',
  CS: 'Čeština',
  RO: 'Română',
  HU: 'Magyar',
  SR: 'Srpski',
  BG: 'Български',
  FI: 'Suomi',
  KK: 'Қазақша',
  HY: 'Հայերեն',
  AZ: 'Azərbaycan',
  KA: 'ქართული',
  UZ: 'Oʻzbek',
};

export const ChannelDirectory: React.FC<ChannelDirectoryProps> = ({
  t,
  uiLanguage,
  isUiRtl,
  isOpen,
  onClose,
  channels,
  activeChannelId,
  onSelectChannel,
  onDeleteCustomChannel,
  onOpenAddModal,
  onOpenM3uModal,
  searchQuery,
  onSearchChange,
  languageFilter,
  onLanguageFilterChange,
  countryFilter,
  onCountryFilterChange,
  regionFilter,
  onRegionFilterChange,
  isTranslationActive,
  targetLanguageShortCode = 'RU',
}) => {
  const [collapsedCountries, setCollapsedCountries] = useState<Record<string, boolean>>({});
  const useRussianCountryNames = uiLanguage === 'ru' || uiLanguage === 'uk';

  const totalCountries = useMemo(
    () => getCountrySummaryList(channels, 'ALL').length,
    [channels]
  );

  const countryOptions = useMemo(
    () => getCountrySummaryList(channels, regionFilter),
    [channels, regionFilter]
  );

  const availableLanguages = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ch of channels) {
      counts.set(ch.languageCode, (counts.get(ch.languageCode) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([code, count]) => ({
        code,
        count,
        label: NATIVE_BROADCAST_LANG[code] || code,
      }));
  }, [channels]);

  const filteredChannels = useMemo(
    () => filterChannels(channels, searchQuery, languageFilter, countryFilter, regionFilter),
    [channels, searchQuery, languageFilter, countryFilter, regionFilter]
  );

  const groupedByCountry = useMemo(
    () => groupChannelsByCountry(filteredChannels),
    [filteredChannels]
  );

  if (!isOpen) return null;

  const toggleCountryCollapse = (countryKey: string) => {
    setCollapsedCountries((prev) => ({
      ...prev,
      [countryKey]: !prev[countryKey],
    }));
  };

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    languageFilter !== 'ALL' ||
    countryFilter !== 'ALL' ||
    regionFilter !== 'ALL';

  const resetAllFilters = () => {
    onSearchChange('');
    onLanguageFilterChange('ALL');
    onCountryFilterChange('ALL');
    onRegionFilterChange('ALL');
  };

  const subtitleText = useRussianCountryNames
    ? `${totalCountries} стран · Прямой эфир + свои потоки`
    : `${totalCountries} countries · Live TV + custom streams`;

  const allCountriesLabel = useRussianCountryNames
    ? `Все страны (${countryOptions.length})`
    : `All countries (${countryOptions.length})`;

  const allLanguagesLabel = useRussianCountryNames
    ? `Все языки`
    : `All languages`;

  return (
    <div className="fixed inset-0 z-40 flex">
      {/* Subtle Backdrop */}
      <div
        onClick={onClose}
        aria-hidden="true"
        className="fixed inset-0 bg-black/55 backdrop-blur-[2px] transition-opacity"
      />

      {/* Left Frosted Glass Slide-Over Drawer */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t.dockChannelsAria}
        dir={isUiRtl ? 'rtl' : 'ltr'}
        data-testid="channels-drawer"
        className="relative z-50 w-[390px] max-w-[92vw] h-full bg-[#0d1117]/95 backdrop-blur-2xl border-r border-white/10 shadow-[16px_0_48px_rgba(0,0,0,0.7)] flex flex-col select-none"
      >
        {/* Header */}
        <div className="p-4 border-b border-white/10 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white tracking-tight">
                {t.channelsTitle(channels.length)}
              </h2>
              <p className="text-[11px] text-slate-400">
                {subtitleText}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.closeChannelsAria}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-full transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAddModal();
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-950 bg-sky-400 hover:bg-sky-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t.addChannelBtn}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenM3uModal();
              }}
              title={t.importM3uPlaylist}
              aria-label={t.importM3uPlaylist}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-white/8 hover:bg-white/14 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{t.m3uShortBtn}</span>
            </button>
          </div>

          {/* Search Input */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t.searchChannelsPlaceholder}
              aria-label={t.searchChannelsPlaceholder}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-black/40 border border-white/10 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400/70 transition-colors"
            />
          </div>

          {/* Region Filter Bar */}
          <div
            role="group"
            aria-label={useRussianCountryNames ? 'Фильтр по региону' : 'Filter by region'}
            className="flex items-center gap-1 p-1 bg-black/40 rounded-lg border border-white/8 overflow-x-auto"
          >
            {CHANNEL_REGIONS.map((reg) => {
              const active = regionFilter === reg.id;
              const label =
                reg.id === 'ALL'
                  ? t.allLanguagesTab
                  : useRussianCountryNames
                  ? reg.labelRu
                  : reg.labelEn;
              return (
                <button
                  key={reg.id}
                  type="button"
                  onClick={() => {
                    onRegionFilterChange(reg.id);
                    onCountryFilterChange('ALL');
                  }}
                  className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-sky-500 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Country & Broadcast Language Selectors */}
          <div className="grid grid-cols-2 gap-2">
            <div className="relative">
              <Globe className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={countryFilter}
                onChange={(e) => onCountryFilterChange(e.target.value)}
                aria-label={useRussianCountryNames ? 'Выбрать страну' : 'Select country'}
                data-testid="country-filter-select"
                className="w-full pl-7 pr-2 py-1.5 text-xs bg-black/45 border border-white/10 rounded-lg text-slate-100 focus:outline-none focus:border-sky-400/70 transition-colors cursor-pointer truncate"
              >
                <option value="ALL" className="bg-slate-900 text-slate-100">
                  {allCountriesLabel}
                </option>
                {countryOptions.map((c) => (
                  <option
                    key={c.countryKey}
                    value={c.countryKey}
                    className="bg-slate-900 text-slate-100"
                  >
                    {c.countryCode} · {useRussianCountryNames ? c.countryName : c.countryNameEn} ({c.count})
                  </option>
                ))}
              </select>
            </div>

            <select
              value={languageFilter}
              onChange={(e) => onLanguageFilterChange(e.target.value)}
              aria-label={t.sourceLangLabel}
              data-testid="language-filter-select"
              className="w-full px-2.5 py-1.5 text-xs bg-black/45 border border-white/10 rounded-lg text-slate-100 focus:outline-none focus:border-sky-400/70 transition-colors cursor-pointer truncate"
            >
              <option value="ALL" className="bg-slate-900 text-slate-100">
                {allLanguagesLabel}
              </option>
              {availableLanguages.map((lang) => (
                <option
                  key={lang.code}
                  value={lang.code}
                  className="bg-slate-900 text-slate-100"
                >
                  {lang.code} · {lang.label} ({lang.count})
                </option>
              ))}
            </select>
          </div>

          {hasActiveFilters && (
            <div className="flex items-center justify-between text-[11px] text-slate-400 pt-0.5">
              <span>
                {useRussianCountryNames
                  ? `Найдено: ${filteredChannels.length} (${groupedByCountry.length} стр.)`
                  : `Showing: ${filteredChannels.length} (${groupedByCountry.length} countries)`}
              </span>
              <button
                type="button"
                onClick={resetAllFilters}
                className="text-sky-400 hover:text-sky-300 font-medium cursor-pointer"
              >
                {t.resetFilterBtn}
              </button>
            </div>
          )}
        </div>

        {/* Country-Grouped Channel List */}
        <div className="flex-1 overflow-y-auto" data-testid="channels-country-list">
          {groupedByCountry.length === 0 ? (
            <div className="p-6 text-center space-y-3">
              <p className="text-xs text-slate-400">
                {t.noChannelsFound}
              </p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="px-3 py-1.5 text-xs font-medium text-sky-400 hover:text-sky-300 bg-white/8 rounded-lg transition-colors cursor-pointer"
              >
                {t.resetFilterBtn}
              </button>
            </div>
          ) : (
            groupedByCountry.map((group) => {
              const isCollapsed = !hasActiveFilters && Boolean(collapsedCountries[group.countryKey]);
              const displayCountry = useRussianCountryNames
                ? group.countryName
                : group.countryNameEn;

              return (
                <section
                  key={group.countryKey}
                  data-country-code={group.countryCode}
                  className="border-b border-white/8"
                >
                  {/* Sticky Country Header */}
                  <button
                    type="button"
                    onClick={() => toggleCountryCollapse(group.countryKey)}
                    aria-expanded={!isCollapsed}
                    className="sticky top-0 z-10 w-full flex items-center justify-between gap-2 px-4 py-2 bg-[#11161f]/95 hover:bg-[#161d29] backdrop-blur-md border-b border-white/6 text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {isCollapsed ? (
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                      <span className="px-1.5 py-0.5 rounded bg-white/8 font-mono text-[10px] font-semibold text-sky-400 shrink-0">
                        {group.countryCode}
                      </span>
                      <span className="text-xs font-semibold text-slate-100 truncate">
                        {displayCountry}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                      {group.channels.length}
                    </span>
                  </button>

                  {/* Channels inside this country */}
                  {!isCollapsed && (
                    <div className="divide-y divide-white/5">
                      {group.channels.map((channel) => {
                        const isSelected = channel.id === activeChannelId;
                        const nativeLangLabel =
                          NATIVE_BROADCAST_LANG[channel.languageCode] || channel.languageName;
                        return (
                          <div
                            key={channel.id}
                            className={`group flex items-center justify-between gap-2 pl-5 pr-4 py-2.5 transition-colors ${
                              isSelected
                                ? 'bg-sky-500/14 text-white border-l-2 border-l-sky-400'
                                : 'hover:bg-white/5 text-slate-300'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                onSelectChannel(channel);
                                onClose();
                              }}
                              className="flex-1 text-left min-w-0 cursor-pointer focus:outline-none"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                                    {channel.number}
                                  </span>
                                  <span className="text-[13px] font-medium text-slate-100 truncate">
                                    {channel.name}
                                  </span>
                                </div>
                                {isSelected && isTranslationActive && (
                                  <span
                                    title={targetLanguageShortCode}
                                    className="inline-flex items-center gap-1 text-[11px] font-mono text-sky-400 shrink-0"
                                  >
                                    <Volume2 className="w-3.5 h-3.5" />
                                    <span>{targetLanguageShortCode}</span>
                                  </span>
                                )}
                              </div>

                              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400 truncate">
                                <span className="font-mono text-sky-400/90 font-medium">
                                  {channel.languageCode}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="truncate">{nativeLangLabel}</span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono text-[10px] text-slate-500 shrink-0">
                                  {channel.resolution || 'HLS'}
                                </span>
                              </div>
                            </button>

                            {channel.isCustom && (
                              <button
                                type="button"
                                onClick={() => onDeleteCustomChannel(channel.id)}
                                aria-label={`${t.deleteChannelTitle} ${channel.name}`}
                                title={t.deleteChannelTitle}
                                className="p-1.5 text-slate-400 hover:text-rose-400 rounded-md transition-colors shrink-0 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
};
