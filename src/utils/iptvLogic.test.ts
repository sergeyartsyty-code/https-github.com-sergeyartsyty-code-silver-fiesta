import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CHANNELS,
  TARGET_TRANSLATION_LANGUAGES,
  getTargetLanguageByCode,
  trimPcmBufferToMaxDuration,
  computePcmRms,
  computePlaybackCatchupRate,
  parseHlsSegmentDurationMs,
  computeLiveAudioBufferTargets,
  buildTickerLine,
  validateChannelInput,
  createCustomChannel,
  parseM3UPlaylist,
  calculateAudioDucking,
  filterChannels,
  groupChannelsByCountry,
  getCountrySummaryList,
  mergeDefaultAndSavedChannels,
  formatSubtitleSRT,
  rewriteM3u8Manifest,
  resolveAudioPlaylistFromMaster,
  pcm24kToWavBuffer,
  generateWindowsLauncherScript,
} from './iptvLogic';
import {
  UI_LANGUAGE_OPTIONS,
  getUiStrings,
  isUiLanguageRtl,
  resolveUiLanguage,
} from './i18n';

test('DEFAULT_CHANNELS includes >= 100 verified live HLS channels covering all requested countries', () => {
  assert.ok(DEFAULT_CHANNELS.length >= 100, `Expected >= 100 channels, got ${DEFAULT_CHANNELS.length}`);

  const countryCodes = new Set(DEFAULT_CHANNELS.map((c) => c.countryCode));
  const requiredCountries = [
    // Russia & CIS
    'RU', 'BY', 'KZ', 'AM', 'AZ', 'GE', 'UZ', 'MD', 'KG', 'UA',
    // Americas
    'US', 'CA', 'MX', 'BR', 'AR', 'CO', 'CL', 'PE',
    // Asia & Oceania
    'JP', 'VN', 'AU', 'IN', 'PK', 'KR', 'CN', 'ID',
    // Arab countries, Turkey, Iran, Israel
    'AE', 'SA', 'QA', 'EG', 'KW', 'JO', 'MA', 'TR', 'IR', 'IL',
    // Europe
    'DE', 'GB', 'ES', 'PL', 'IT', 'FR', 'NL', 'AT', 'CH', 'PT', 'SE', 'GR', 'CZ', 'RO',
  ];
  for (const cc of requiredCountries) {
    assert.ok(countryCodes.has(cc), `Missing required country code: ${cc}`);
  }

  const ids = new Set<string>();
  const nums = new Set<number>();
  for (const ch of DEFAULT_CHANNELS) {
    assert.ok(ch.streamUrl.includes('.m3u8'), `${ch.name} streamUrl must be HLS .m3u8`);
    assert.ok(!ids.has(ch.id), `Duplicate channel id: ${ch.id}`);
    assert.ok(!nums.has(ch.number), `Duplicate channel number: ${ch.number}`);
    ids.add(ch.id);
    nums.add(ch.number);
  }
});

test('TARGET_TRANSLATION_LANGUAGES supports 75+ grouped world languages with exact & base BCP-47 lookup', () => {
  assert.ok(
    TARGET_TRANSLATION_LANGUAGES.length >= 75,
    `Expected >= 75 target languages, got ${TARGET_TRANSLATION_LANGUAGES.length}`
  );
  const codes = new Set<string>();
  for (const lang of TARGET_TRANSLATION_LANGUAGES) {
    const key = lang.code.toLowerCase();
    assert.ok(!codes.has(key), `Duplicate target language code: ${lang.code}`);
    codes.add(key);
    assert.ok(lang.name.trim().length > 0);
    assert.ok(lang.englishName.trim().length > 0);
    assert.ok(lang.nativeName.trim().length > 0);
  }

  assert.equal(getTargetLanguageByCode('es').shortCode, 'ES');
  assert.equal(getTargetLanguageByCode('EN-US').code, 'en');
  assert.equal(getTargetLanguageByCode('zh-TW').code, 'zh-TW');
  assert.equal(getTargetLanguageByCode('zh_tw').shortCode, 'TW');
  assert.equal(getTargetLanguageByCode('fa').rtl, true);
  assert.equal(getTargetLanguageByCode('ur').rtl, true);
  assert.equal(getTargetLanguageByCode('ps').rtl, true);
  assert.equal(getTargetLanguageByCode('ar').rtl, true);
  assert.equal(getTargetLanguageByCode('he').rtl, true);
  assert.equal(getTargetLanguageByCode('be').code, 'be');
  assert.equal(getTargetLanguageByCode('uz').code, 'uz');
  assert.equal(getTargetLanguageByCode('el').code, 'el');
  assert.equal(getTargetLanguageByCode('ro').code, 'ro');
  assert.equal(getTargetLanguageByCode('bn').code, 'bn');
  assert.equal(getTargetLanguageByCode('sw').code, 'sw');
  assert.equal(getTargetLanguageByCode('unknown-lang').code, 'ru');
  assert.equal(getTargetLanguageByCode(undefined).code, 'ru');
});

test('trimPcmBufferToMaxDuration keeps only the newest audio bytes and preserves 16-bit alignment', () => {
  // 16kHz 16-bit mono = 32,000 bytes/sec -> 5 sec = 160,000 bytes
  const fiveSec = Buffer.alloc(160000);
  fiveSec.writeInt16LE(12345, 160000 - 2);
  const trimmed = trimPcmBufferToMaxDuration(fiveSec, 2000, 16000);
  assert.equal(trimmed.length, 64000);
  assert.equal(trimmed.length % 2, 0);
  // Last sample must be preserved (newest audio kept)
  assert.equal(trimmed.readInt16LE(trimmed.length - 2), 12345);
});

test('computePcmRms distinguishes silence from active speech signal', () => {
  const silence = Buffer.alloc(3200);
  assert.equal(computePcmRms(silence), 0);

  const loud = Buffer.alloc(3200);
  for (let i = 0; i < 1600; i++) {
    loud.writeInt16LE(i % 2 === 0 ? 12000 : -12000, i * 2);
  }
  const rms = computePcmRms(loud);
  assert.ok(rms > 0.3 && rms < 0.45);
});

test('computePlaybackCatchupRate accelerates gently across multi-step thresholds without hard cuts', () => {
  assert.equal(computePlaybackCatchupRate(0.8), 1.0);
  assert.equal(computePlaybackCatchupRate(2.2), 1.06);
  assert.equal(computePlaybackCatchupRate(4.0), 1.12);
  assert.equal(computePlaybackCatchupRate(6.5), 1.18);
  assert.equal(computePlaybackCatchupRate(9.0), 1.24);
});

test('parseHlsSegmentDurationMs and computeLiveAudioBufferTargets prevent truncation and starvation on 6s HLS streams', () => {
  const dwManifest = `#EXTM3U
#EXT-X-VERSION:3
#EXT-X-TARGETDURATION:6
#EXTINF:6.000,
seg1.ts
#EXTINF:6.000,
seg2.ts`;
  const durMs = parseHlsSegmentDurationMs(dwManifest);
  assert.equal(durMs, 6000);

  const targets = computeLiveAudioBufferTargets(durMs);
  assert.ok(targets.initialKeepMs >= durMs, 'initialKeepMs must hold at least 1 full segment');
  assert.ok(targets.maxQueueMs >= durMs * 2.5, 'maxQueueMs must never truncate incoming 6s segments');
  assert.ok(targets.pollIntervalMs <= 1400, 'pollIntervalMs must be fast enough to avoid jitter gaps');

  const shortManifest = `#EXTM3U\n#EXTINF:2.000,\ns1.ts\n#EXTINF:2.000,\ns2.ts`;
  const shortDur = parseHlsSegmentDurationMs(shortManifest);
  assert.equal(shortDur, 2000);
  const shortTargets = computeLiveAudioBufferTargets(shortDur);
  assert.ok(shortTargets.maxSegmentsPerPoll >= 4);
});

test('buildTickerLine produces a strictly single-line bounded ticker without line breaks', () => {
  const line = buildTickerLine(
    ['First line\nwith newline', 'Second sentence here.'],
    'Current live phrase\r\nin progress',
    120
  );
  assert.ok(!line.includes('\n'));
  assert.ok(!line.includes('\r'));
  assert.ok(line.includes('First line with newline'));
  assert.ok(line.endsWith('Current live phrase in progress'));

  const longLine = buildTickerLine(
    ['A'.repeat(200), 'B'.repeat(200)],
    'Newest tail phrase',
    100
  );
  assert.ok(longLine.length <= 100);
  assert.ok(longLine.endsWith('Newest tail phrase'));
});

test('resolveAudioPlaylistFromMaster prioritizes #EXT-X-MEDIA:TYPE=AUDIO track when present', () => {
  const demuxedMaster = `#EXTM3U
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="audio",NAME="French",DEFAULT=YES,URI="audio/fr_track.m3u8"
#EXT-X-STREAM-INF:BANDWIDTH=2000000,AUDIO="audio"
video/1080p.m3u8`;

  const resolved = resolveAudioPlaylistFromMaster(
    demuxedMaster,
    'https://ott.tv5monde.com/Content/HLS/Live/channel(info)/variant.m3u8'
  );
  assert.equal(
    resolved,
    'https://ott.tv5monde.com/Content/HLS/Live/channel(info)/audio/fr_track.m3u8'
  );
});

test('pcm24kToWavBuffer wraps raw PCM bytes with valid 44-byte RIFF WAVE header', () => {
  const samplePcm = Buffer.alloc(4800); // 0.1s at 24kHz 16-bit mono
  const wav = pcm24kToWavBuffer(samplePcm, 24000);
  assert.equal(wav.length, 4844);
  assert.equal(wav.subarray(0, 4).toString('ascii'), 'RIFF');
  assert.equal(wav.subarray(8, 12).toString('ascii'), 'WAVE');
  assert.equal(wav.readUInt32LE(24), 24000);
  assert.equal(wav.readUInt32LE(40), 4800);
});

test('rewriteM3u8Manifest rewrites relative segments and URI attributes to proxy URLs', () => {
  const sampleManifest = `#EXTM3U
#EXT-X-VERSION:3
#EXT-X-MEDIA:TYPE=SUBTITLES,GROUP-ID="subs",NAME="eng",URI="subs/en.m3u8"
#EXT-X-STREAM-INF:BANDWIDTH=1200000,RESOLUTION=1280x720
stream01/playlist.m3u8`;

  const rewritten = rewriteM3u8Manifest(
    sampleManifest,
    'https://dwamdstream102.akamaized.net/hls/live/2015525/dwstream102/index.m3u8'
  );

  assert.ok(
    rewritten.includes(
      'URI="/api/hls-proxy?url=https%3A%2F%2Fdwamdstream102.akamaized.net%2Fhls%2Flive%2F2015525%2Fdwstream102%2Fsubs%2Fen.m3u8"'
    )
  );
  assert.ok(
    rewritten.includes(
      '/api/hls-proxy?url=https%3A%2F%2Fdwamdstream102.akamaized.net%2Fhls%2Flive%2F2015525%2Fdwstream102%2Fstream01%2Fplaylist.m3u8'
    )
  );
});

test('validateChannelInput rejects empty name or invalid stream URL', () => {
  const emptyResult = validateChannelInput({ name: '', streamUrl: '', languageCode: 'EN' });
  assert.equal(emptyResult.valid, false);
  assert.ok(emptyResult.errors.name);
  assert.ok(emptyResult.errors.streamUrl);

  const badUrlResult = validateChannelInput({
    name: 'Test TV',
    streamUrl: 'not-a-valid-url',
    languageCode: 'EN',
  });
  assert.equal(badUrlResult.valid, false);
  assert.ok(badUrlResult.errors.streamUrl);

  const validResult = validateChannelInput({
    name: 'Euronews Español',
    streamUrl: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    languageCode: 'ES',
  });
  assert.equal(validResult.valid, true);
  assert.deepEqual(validResult.errors, {});
});

test('createCustomChannel assigns incremented channel number and preserves input', () => {
  const maxExisting = DEFAULT_CHANNELS.reduce((max, c) => Math.max(max, c.number), 100);
  const custom = createCustomChannel(
    {
      name: 'Arte Français HD',
      streamUrl: 'https://example.com/arte.m3u8',
      languageCode: 'FR',
      languageName: 'Французский',
      country: 'Франция',
    },
    DEFAULT_CHANNELS
  );
  assert.equal(custom.number, maxExisting + 1);
  assert.equal(custom.name, 'Arte Français HD');
  assert.equal(custom.languageCode, 'FR');
  assert.equal(custom.isCustom, true);
});

test('parseM3UPlaylist extracts channels from #EXTINF M3U playlist', () => {
  const sampleM3u = `#EXTM3U
#EXTINF:-1 tvg-language="DE" group-title="News",ZDF Info HD
https://example.com/zdf.m3u8
#EXTINF:-1 tvg-language="ES" group-title="Cultura",Antena 3 Internacional
https://example.com/antena3.m3u8`;

  const parsed = parseM3UPlaylist(sampleM3u);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].name, 'ZDF Info HD');
  assert.equal(parsed[0].languageCode, 'DE');
  assert.equal(parsed[0].streamUrl, 'https://example.com/zdf.m3u8');
  assert.equal(parsed[1].name, 'Antena 3 Internacional');
  assert.equal(parsed[1].languageCode, 'ES');
});

test('calculateAudioDucking ducks original channel audio when voiceover is speaking', () => {
  const inactive = calculateAudioDucking({
    originalVolumePct: 80,
    voiceoverVolumePct: 95,
    isTranslationActive: false,
    isRussianVoiceSpeaking: false,
  });
  assert.equal(inactive.effectiveOriginalGain, 0.8);
  assert.equal(inactive.effectiveVoiceoverGain, 0);
  assert.equal(inactive.isDucked, false);

  const activeSpeaking = calculateAudioDucking({
    originalVolumePct: 80,
    voiceoverVolumePct: 95,
    isTranslationActive: true,
    isRussianVoiceSpeaking: true,
    duckingRatio: 0.25,
  });
  assert.equal(activeSpeaking.effectiveOriginalGain, 0.2);
  assert.equal(activeSpeaking.effectiveVoiceoverGain, 0.95);
  assert.equal(activeSpeaking.isDucked, true);
});

test('filterChannels filters by search query, language, country, and region', () => {
  const esOnly = filterChannels(DEFAULT_CHANNELS, '', 'ES');
  assert.ok(esOnly.length >= 10);
  assert.ok(esOnly.every((c) => c.languageCode === 'ES'));

  const ktvMatch = filterChannels(DEFAULT_CHANNELS, 'KTV Korea', 'ALL');
  assert.equal(ktvMatch.length, 1);
  assert.equal(ktvMatch[0].languageCode, 'KO');

  const ruOnly = filterChannels(DEFAULT_CHANNELS, '', 'ALL', 'RU');
  assert.ok(ruOnly.length >= 8);
  assert.ok(ruOnly.every((c) => c.countryCode === 'RU'));

  const ruCis = filterChannels(DEFAULT_CHANNELS, '', 'ALL', 'ALL', 'RU_CIS');
  assert.ok(ruCis.length >= 20);
  assert.ok(ruCis.every((c) => c.region === 'RU_CIS'));

  // Search by English country name also works
  const japanSearch = filterChannels(DEFAULT_CHANNELS, 'Japan', 'ALL');
  assert.ok(japanSearch.length >= 3);
  assert.ok(japanSearch.some((c) => c.countryCode === 'JP'));
});

test('groupChannelsByCountry orders Russia & CIS first and preserves all channels', () => {
  const groups = groupChannelsByCountry(DEFAULT_CHANNELS);
  assert.ok(groups.length >= 50);
  assert.equal(groups[0].countryCode, 'RU');
  const totalGrouped = groups.reduce((sum, g) => sum + g.channels.length, 0);
  assert.equal(totalGrouped, DEFAULT_CHANNELS.length);

  const asiaSummary = getCountrySummaryList(DEFAULT_CHANNELS, 'ASIA_OCEANIA');
  assert.ok(asiaSummary.some((c) => c.countryCode === 'JP'));
  assert.ok(asiaSummary.some((c) => c.countryCode === 'VN'));
  assert.ok(asiaSummary.some((c) => c.countryCode === 'AU'));
  assert.ok(asiaSummary.some((c) => c.countryCode === 'IN'));
  assert.ok(asiaSummary.some((c) => c.countryCode === 'PK'));
  assert.ok(asiaSummary.some((c) => c.countryCode === 'ID'));
});

test('mergeDefaultAndSavedChannels upgrades built-in catalog while preserving custom user channels', () => {
  const custom = createCustomChannel(
    {
      name: 'My Private Stream',
      streamUrl: 'https://example.com/private.m3u8',
      languageCode: 'EN',
      languageName: 'Английский',
      country: 'Канада',
    },
    DEFAULT_CHANNELS
  );
  // Simulate old localStorage with 1 stale default + 1 custom channel
  const oldStorage = [DEFAULT_CHANNELS[0], custom];
  const merged = mergeDefaultAndSavedChannels(DEFAULT_CHANNELS, oldStorage);
  assert.equal(merged.length, DEFAULT_CHANNELS.length + 1);
  assert.ok(merged.some((c) => c.name === 'My Private Stream' && c.isCustom === true));
});

test('formatSubtitleSRT formats valid SubRip blocks in target language', () => {
  const srt = formatSubtitleSRT([
    {
      id: '1',
      channelId: 'ch-1',
      channelName: 'DW English HD',
      languageCode: 'EN',
      languageName: 'Английский',
      targetLanguageCode: 'es',
      targetLanguageLabel: 'ES',
      originalText: 'Good evening from Berlin.',
      translatedText: 'Buenas noches desde Berlín.',
      russianText: 'Buenas noches desde Berlín.',
      timestamp: '18:00:05',
      startSec: 0,
      endSec: 5.5,
      sourceMode: 'live-hls-stream',
      voiceUsed: 'Синхронный переводчик (Gemini Live)',
    },
  ]);
  assert.ok(srt.includes('00:00:00,000 --> 00:00:05,500'));
  assert.ok(srt.includes('Buenas noches desde Berlín.'));
});

test('resolveUiLanguage follows target language in auto mode and honors pinned override', () => {
  assert.equal(resolveUiLanguage('auto', 'ru'), 'ru');
  assert.equal(resolveUiLanguage('auto', 'es'), 'es');
  assert.equal(resolveUiLanguage('auto', 'de-DE'), 'de');
  assert.equal(resolveUiLanguage('auto', 'ja'), 'ja');
  // Target language without dedicated UI dictionary cleanly falls back to English
  assert.equal(resolveUiLanguage('auto', 'vi'), 'en');
  assert.equal(resolveUiLanguage('auto', 'th'), 'en');
  // Explicit pinned UI language overrides target translation language
  assert.equal(resolveUiLanguage('fr', 'ru'), 'fr');
  assert.equal(resolveUiLanguage('ar', 'en'), 'ar');
  assert.equal(isUiLanguageRtl('ar'), true);
  assert.equal(isUiLanguageRtl('en'), false);
});

test('all 14 UI_LANGUAGE_OPTIONS return complete non-empty localized menu and button labels', () => {
  assert.equal(UI_LANGUAGE_OPTIONS.length, 14);
  for (const opt of UI_LANGUAGE_OPTIONS) {
    const strings = getUiStrings(opt.code);
    assert.ok(strings.dockTranslateStart.trim().length > 0, `${opt.code} missing dockTranslateStart`);
    assert.ok(strings.dockTranslateStop.trim().length > 0, `${opt.code} missing dockTranslateStop`);
    assert.ok(strings.menuTitle.trim().length > 0, `${opt.code} missing menuTitle`);
    assert.ok(strings.tabAudioStream.trim().length > 0, `${opt.code} missing tabAudioStream`);
    assert.ok(strings.tabTranscript(3).includes('3'), `${opt.code} tabTranscript should include count`);
    assert.ok(strings.channelsTitle(8).includes('8'), `${opt.code} channelsTitle should include count`);
    assert.ok(
      strings.tickerIdlePrompt('DW English HD', 'EN', opt.nativeName).includes('DW English HD'),
      `${opt.code} tickerIdlePrompt should include channel name`
    );
    assert.ok(strings.appTitle.includes('IVVO'), `${opt.code} appTitle should include IVVO`);
    assert.ok(strings.winModalTitle.includes('IVVO'), `${opt.code} winModalTitle should include IVVO`);
    assert.ok(!strings.appTitle.includes('TeleMost'), `${opt.code} appTitle must not include TeleMost`);
    assert.ok(!strings.winModalTitle.includes('TeleMost'), `${opt.code} winModalTitle must not include TeleMost`);
    assert.ok(!strings.winHowItWorksDesc.includes('TeleMost'), `${opt.code} winHowItWorksDesc must not include TeleMost`);
  }
});

test('generateWindowsLauncherScript uses IVVO branding and target URL', () => {
  const script = generateWindowsLauncherScript('https://example.app');
  assert.ok(script.includes('title IVVO'));
  assert.ok(script.includes('IVVO for Windows 10 / 11'));
  assert.ok(!script.includes('TeleMost'));
  assert.ok(script.includes('set "APP_URL=https://example.app"'));
});


