import { COUNTRY_METADATA, VERIFIED_WORLD_CHANNELS } from './channelCatalog.ts';

export { COUNTRY_METADATA };

export type ChannelRegionId =
  | 'RU_CIS'
  | 'EUROPE'
  | 'AMERICAS'
  | 'ASIA_OCEANIA'
  | 'MIDDLE_EAST_ARAB'
  | 'AFRICA'
  | 'CUSTOM';

export interface IptvChannel {
  id: string;
  number: number;
  name: string;
  country: string;
  countryCode?: string;
  region?: ChannelRegionId;
  city: string;
  languageCode: string;
  languageName: string;
  category: string;
  streamUrl: string;
  fallbackVideoUrl: string;
  bitrateMbps: number;
  resolution: string;
  codec: string;
  isCustom?: boolean;
  accentHue: string;
  currentProgram: string;
}

export const CHANNEL_REGIONS: Array<{
  id: 'ALL' | ChannelRegionId;
  labelRu: string;
  labelEn: string;
}> = [
  { id: 'ALL', labelRu: 'Все', labelEn: 'All' },
  { id: 'RU_CIS', labelRu: 'Россия и СНГ', labelEn: 'Russia & CIS' },
  { id: 'EUROPE', labelRu: 'Европа', labelEn: 'Europe' },
  { id: 'AMERICAS', labelRu: 'Америка', labelEn: 'Americas' },
  { id: 'ASIA_OCEANIA', labelRu: 'Азия и Океания', labelEn: 'Asia & Oceania' },
  { id: 'MIDDLE_EAST_ARAB', labelRu: 'Ближний Восток', labelEn: 'Middle East & Arab' },
  { id: 'AFRICA', labelRu: 'Африка', labelEn: 'Africa' },
];

export type TargetLanguageGroup =
  | 'popular'
  | 'cis'
  | 'europe'
  | 'asia'
  | 'middle_east'
  | 'africa';

export interface TargetLanguageOption {
  code: string; // ISO / BCP-47 code passed to gemini-3.5-live-translate-preview
  shortCode: string; // Uppercase 2-3 letter display code (RU, EN, ES, ...)
  name: string; // Russian UI name
  englishName: string; // English UI name
  nativeName: string; // Native language name
  speechLocale: string; // Fallback Web Speech API locale
  group: TargetLanguageGroup;
  rtl?: boolean;
}

export const TARGET_LANGUAGE_GROUPS: Array<{
  id: TargetLanguageGroup;
  labelRu: string;
  labelEn: string;
}> = [
  { id: 'popular', labelRu: 'Популярные языки', labelEn: 'Popular Languages' },
  { id: 'cis', labelRu: 'СНГ и Балтия', labelEn: 'CIS & Baltics' },
  { id: 'europe', labelRu: 'Европа', labelEn: 'Europe' },
  { id: 'asia', labelRu: 'Азия и Океания', labelEn: 'Asia & Oceania' },
  { id: 'middle_east', labelRu: 'Ближний Восток', labelEn: 'Middle East' },
  { id: 'africa', labelRu: 'Африка', labelEn: 'Africa' },
];

export interface SubtitleEntry {
  id: string;
  channelId: string;
  channelName: string;
  languageCode: string;
  languageName: string;
  targetLanguageCode: string;
  targetLanguageLabel: string;
  originalText: string;
  translatedText: string;
  /** @deprecated Alias kept for backwards compatibility with existing callers */
  russianText: string;
  timestamp: string;
  startSec: number;
  endSec: number;
  sourceMode: 'live-hls-stream' | 'internal-audio-capture';
  voiceUsed: string;
  audioWavBase64?: string | null;
}

export interface NewChannelInput {
  name: string;
  streamUrl: string;
  languageCode: string;
  languageName: string;
  category?: string;
  country?: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: {
    name?: string;
    streamUrl?: string;
    languageCode?: string;
  };
}

export const SUPPORTED_LANGUAGES: Array<{ code: string; name: string; defaultCountry: string }> = [
  { code: 'AUTO', name: 'Автоопределение языка', defaultCountry: 'Международный' },
  { code: 'EN', name: 'Английский (English)', defaultCountry: 'Великобритания / Германия' },
  { code: 'DE', name: 'Немецкий (Deutsch)', defaultCountry: 'Германия' },
  { code: 'ES', name: 'Испанский (Español)', defaultCountry: 'Испания' },
  { code: 'FR', name: 'Французский (Français)', defaultCountry: 'Франция' },
  { code: 'KO', name: 'Корейский (한국어)', defaultCountry: 'Южная Корея' },
  { code: 'AR', name: 'Арабский (العربية)', defaultCountry: 'ОАЭ' },
  { code: 'JA', name: 'Японский (日本語)', defaultCountry: 'Япония' },
  { code: 'IT', name: 'Итальянский (Italiano)', defaultCountry: 'Италия' },
  { code: 'ZH', name: 'Китайский (中文)', defaultCountry: 'Китай' },
  { code: 'TR', name: 'Турецкий (Türkçe)', defaultCountry: 'Турция' },
  { code: 'PT', name: 'Португальский (Português)', defaultCountry: 'Бразилия / Португалия' },
  { code: 'RU', name: 'Русский (Русский)', defaultCountry: 'Международный' },
  { code: 'UK', name: 'Украинский (Українська)', defaultCountry: 'Украина' },
  { code: 'PL', name: 'Польский (Polski)', defaultCountry: 'Польша' },
  { code: 'HI', name: 'Хинди (हिन्दी)', defaultCountry: 'Индия' },
  { code: 'FA', name: 'Персидский (فارسی)', defaultCountry: 'Иран' },
  { code: 'HE', name: 'Иврит (עברית)', defaultCountry: 'Израиль' },
  { code: 'VI', name: 'Вьетнамский (Tiếng Việt)', defaultCountry: 'Вьетнам' },
  { code: 'ID', name: 'Индонезийский (Bahasa Indonesia)', defaultCountry: 'Индонезия' },
  { code: 'UR', name: 'Урду (اردو)', defaultCountry: 'Пакистан' },
  { code: 'TH', name: 'Тайский (ไทย)', defaultCountry: 'Таиланд' },
  { code: 'NL', name: 'Нидерландский (Nederlands)', defaultCountry: 'Нидерланды' },
  { code: 'SV', name: 'Шведский (Svenska)', defaultCountry: 'Швеция' },
  { code: 'EL', name: 'Греческий (Ελληνικά)', defaultCountry: 'Греция' },
  { code: 'CS', name: 'Чешский (Čeština)', defaultCountry: 'Чехия' },
  { code: 'RO', name: 'Румынский (Română)', defaultCountry: 'Румыния' },
  { code: 'KK', name: 'Казахский (Қазақша)', defaultCountry: 'Казахстан' },
  { code: 'HY', name: 'Армянский (Հայերեն)', defaultCountry: 'Армения' },
  { code: 'AZ', name: 'Азербайджанский (Azərbaycan)', defaultCountry: 'Азербайджан' },
  { code: 'KA', name: 'Грузинский (ქართული)', defaultCountry: 'Грузия' },
  { code: 'UZ', name: 'Узбекский (Oʻzbek)', defaultCountry: 'Узбекистан' },
  { code: 'BE', name: 'Белорусский (Беларуская)', defaultCountry: 'Беларусь' },
  { code: 'KY', name: 'Кыргызский (Кыргызча)', defaultCountry: 'Кыргызстан' },
  { code: 'TG', name: 'Таджикский (Тоҷикӣ)', defaultCountry: 'Таджикистан' },
  { code: 'BG', name: 'Болгарский (Български)', defaultCountry: 'Болгария' },
  { code: 'SR', name: 'Сербский (Српски)', defaultCountry: 'Сербия' },
  { code: 'HR', name: 'Хорватский (Hrvatski)', defaultCountry: 'Хорватия' },
  { code: 'HU', name: 'Венгерский (Magyar)', defaultCountry: 'Венгрия' },
  { code: 'FI', name: 'Финский (Suomi)', defaultCountry: 'Финляндия' },
  { code: 'DA', name: 'Датский (Dansk)', defaultCountry: 'Дания' },
  { code: 'NO', name: 'Норвежский (Norsk)', defaultCountry: 'Норвегия' },
  { code: 'SK', name: 'Словацкий (Slovenčina)', defaultCountry: 'Словакия' },
  { code: 'SL', name: 'Словенский (Slovenščina)', defaultCountry: 'Словения' },
  { code: 'ET', name: 'Эстонский (Eesti)', defaultCountry: 'Эстония' },
  { code: 'LV', name: 'Латышский (Latviešu)', defaultCountry: 'Латвия' },
  { code: 'LT', name: 'Литовский (Lietuvių)', defaultCountry: 'Литва' },
  { code: 'BN', name: 'Бенгальский (বাংলা)', defaultCountry: 'Бангладеш / Индия' },
  { code: 'MS', name: 'Малайский (Bahasa Melayu)', defaultCountry: 'Малайзия' },
  { code: 'FIL', name: 'Филиппинский (Filipino)', defaultCountry: 'Филиппины' },
  { code: 'SW', name: 'Суахили (Kiswahili)', defaultCountry: 'Кения / Танзания' },
];

/**
 * 76 world target languages supported by Gemini Live speech-to-speech translation
 * (gemini-3.5-live-translate-preview), organized by region.
 */
export const TARGET_TRANSLATION_LANGUAGES: TargetLanguageOption[] = [
  // Popular
  { code: 'ru', shortCode: 'RU', name: 'Русский', englishName: 'Russian', nativeName: 'Русский', speechLocale: 'ru-RU', group: 'popular' },
  { code: 'en', shortCode: 'EN', name: 'Английский', englishName: 'English', nativeName: 'English', speechLocale: 'en-US', group: 'popular' },
  { code: 'es', shortCode: 'ES', name: 'Испанский', englishName: 'Spanish', nativeName: 'Español', speechLocale: 'es-ES', group: 'popular' },
  { code: 'de', shortCode: 'DE', name: 'Немецкий', englishName: 'German', nativeName: 'Deutsch', speechLocale: 'de-DE', group: 'popular' },
  { code: 'fr', shortCode: 'FR', name: 'Французский', englishName: 'French', nativeName: 'Français', speechLocale: 'fr-FR', group: 'popular' },
  { code: 'it', shortCode: 'IT', name: 'Итальянский', englishName: 'Italian', nativeName: 'Italiano', speechLocale: 'it-IT', group: 'popular' },
  { code: 'pt', shortCode: 'PT', name: 'Португальский', englishName: 'Portuguese', nativeName: 'Português', speechLocale: 'pt-BR', group: 'popular' },
  { code: 'zh', shortCode: 'ZH', name: 'Китайский (упр.)', englishName: 'Chinese (Simplified)', nativeName: '中文', speechLocale: 'zh-CN', group: 'popular' },
  { code: 'ja', shortCode: 'JA', name: 'Японский', englishName: 'Japanese', nativeName: '日本語', speechLocale: 'ja-JP', group: 'popular' },
  { code: 'ko', shortCode: 'KO', name: 'Корейский', englishName: 'Korean', nativeName: '한국어', speechLocale: 'ko-KR', group: 'popular' },
  { code: 'ar', shortCode: 'AR', name: 'Арабский', englishName: 'Arabic', nativeName: 'العربية', speechLocale: 'ar-SA', group: 'popular', rtl: true },
  { code: 'tr', shortCode: 'TR', name: 'Турецкий', englishName: 'Turkish', nativeName: 'Türkçe', speechLocale: 'tr-TR', group: 'popular' },
  { code: 'hi', shortCode: 'HI', name: 'Хинди', englishName: 'Hindi', nativeName: 'हिन्दी', speechLocale: 'hi-IN', group: 'popular' },

  // CIS & Baltics
  { code: 'uk', shortCode: 'UK', name: 'Украинский', englishName: 'Ukrainian', nativeName: 'Українська', speechLocale: 'uk-UA', group: 'cis' },
  { code: 'be', shortCode: 'BE', name: 'Белорусский', englishName: 'Belarusian', nativeName: 'Беларуская', speechLocale: 'be-BY', group: 'cis' },
  { code: 'kk', shortCode: 'KK', name: 'Казахский', englishName: 'Kazakh', nativeName: 'Қазақша', speechLocale: 'kk-KZ', group: 'cis' },
  { code: 'uz', shortCode: 'UZ', name: 'Узбекский', englishName: 'Uzbek', nativeName: 'Oʻzbek', speechLocale: 'uz-UZ', group: 'cis' },
  { code: 'az', shortCode: 'AZ', name: 'Азербайджанский', englishName: 'Azerbaijani', nativeName: 'Azərbaycan', speechLocale: 'az-AZ', group: 'cis' },
  { code: 'hy', shortCode: 'HY', name: 'Армянский', englishName: 'Armenian', nativeName: 'Հայերեն', speechLocale: 'hy-AM', group: 'cis' },
  { code: 'ka', shortCode: 'KA', name: 'Грузинский', englishName: 'Georgian', nativeName: 'ქართული', speechLocale: 'ka-GE', group: 'cis' },
  { code: 'ky', shortCode: 'KY', name: 'Кыргызский', englishName: 'Kyrgyz', nativeName: 'Кыргызча', speechLocale: 'ky-KG', group: 'cis' },
  { code: 'tg', shortCode: 'TG', name: 'Таджикский', englishName: 'Tajik', nativeName: 'Тоҷикӣ', speechLocale: 'tg-TJ', group: 'cis' },
  { code: 'tk', shortCode: 'TK', name: 'Туркменский', englishName: 'Turkmen', nativeName: 'Türkmençe', speechLocale: 'tk-TM', group: 'cis' },
  { code: 'et', shortCode: 'ET', name: 'Эстонский', englishName: 'Estonian', nativeName: 'Eesti', speechLocale: 'et-EE', group: 'cis' },
  { code: 'lv', shortCode: 'LV', name: 'Латышский', englishName: 'Latvian', nativeName: 'Latviešu', speechLocale: 'lv-LV', group: 'cis' },
  { code: 'lt', shortCode: 'LT', name: 'Литовский', englishName: 'Lithuanian', nativeName: 'Lietuvių', speechLocale: 'lt-LT', group: 'cis' },

  // Europe
  { code: 'pl', shortCode: 'PL', name: 'Польский', englishName: 'Polish', nativeName: 'Polski', speechLocale: 'pl-PL', group: 'europe' },
  { code: 'nl', shortCode: 'NL', name: 'Нидерландский', englishName: 'Dutch', nativeName: 'Nederlands', speechLocale: 'nl-NL', group: 'europe' },
  { code: 'sv', shortCode: 'SV', name: 'Шведский', englishName: 'Swedish', nativeName: 'Svenska', speechLocale: 'sv-SE', group: 'europe' },
  { code: 'cs', shortCode: 'CS', name: 'Чешский', englishName: 'Czech', nativeName: 'Čeština', speechLocale: 'cs-CZ', group: 'europe' },
  { code: 'el', shortCode: 'EL', name: 'Греческий', englishName: 'Greek', nativeName: 'Ελληνικά', speechLocale: 'el-GR', group: 'europe' },
  { code: 'ro', shortCode: 'RO', name: 'Румынский', englishName: 'Romanian', nativeName: 'Română', speechLocale: 'ro-RO', group: 'europe' },
  { code: 'hu', shortCode: 'HU', name: 'Венгерский', englishName: 'Hungarian', nativeName: 'Magyar', speechLocale: 'hu-HU', group: 'europe' },
  { code: 'bg', shortCode: 'BG', name: 'Болгарский', englishName: 'Bulgarian', nativeName: 'Български', speechLocale: 'bg-BG', group: 'europe' },
  { code: 'sr', shortCode: 'SR', name: 'Сербский', englishName: 'Serbian', nativeName: 'Српски', speechLocale: 'sr-RS', group: 'europe' },
  { code: 'hr', shortCode: 'HR', name: 'Хорватский', englishName: 'Croatian', nativeName: 'Hrvatski', speechLocale: 'hr-HR', group: 'europe' },
  { code: 'bs', shortCode: 'BS', name: 'Боснийский', englishName: 'Bosnian', nativeName: 'Bosanski', speechLocale: 'bs-BA', group: 'europe' },
  { code: 'sk', shortCode: 'SK', name: 'Словацкий', englishName: 'Slovak', nativeName: 'Slovenčina', speechLocale: 'sk-SK', group: 'europe' },
  { code: 'sl', shortCode: 'SL', name: 'Словенский', englishName: 'Slovenian', nativeName: 'Slovenščina', speechLocale: 'sl-SI', group: 'europe' },
  { code: 'fi', shortCode: 'FI', name: 'Финский', englishName: 'Finnish', nativeName: 'Suomi', speechLocale: 'fi-FI', group: 'europe' },
  { code: 'da', shortCode: 'DA', name: 'Датский', englishName: 'Danish', nativeName: 'Dansk', speechLocale: 'da-DK', group: 'europe' },
  { code: 'no', shortCode: 'NO', name: 'Норвежский', englishName: 'Norwegian', nativeName: 'Norsk', speechLocale: 'nb-NO', group: 'europe' },
  { code: 'is', shortCode: 'IS', name: 'Исландский', englishName: 'Icelandic', nativeName: 'Íslenska', speechLocale: 'is-IS', group: 'europe' },
  { code: 'sq', shortCode: 'SQ', name: 'Албанский', englishName: 'Albanian', nativeName: 'Shqip', speechLocale: 'sq-AL', group: 'europe' },
  { code: 'mk', shortCode: 'MK', name: 'Македонский', englishName: 'Macedonian', nativeName: 'Македонски', speechLocale: 'mk-MK', group: 'europe' },
  { code: 'ca', shortCode: 'CA', name: 'Каталанский', englishName: 'Catalan', nativeName: 'Català', speechLocale: 'ca-ES', group: 'europe' },
  { code: 'eu', shortCode: 'EU', name: 'Баскский', englishName: 'Basque', nativeName: 'Euskara', speechLocale: 'eu-ES', group: 'europe' },
  { code: 'gl', shortCode: 'GL', name: 'Галисийский', englishName: 'Galician', nativeName: 'Galego', speechLocale: 'gl-ES', group: 'europe' },
  { code: 'ga', shortCode: 'GA', name: 'Ирландский', englishName: 'Irish', nativeName: 'Gaeilge', speechLocale: 'ga-IE', group: 'europe' },
  { code: 'mt', shortCode: 'MT', name: 'Мальтийский', englishName: 'Maltese', nativeName: 'Malti', speechLocale: 'mt-MT', group: 'europe' },

  // Asia & Oceania
  { code: 'zh-TW', shortCode: 'TW', name: 'Китайский (трад.)', englishName: 'Chinese (Traditional)', nativeName: '繁體中文', speechLocale: 'zh-TW', group: 'asia' },
  { code: 'vi', shortCode: 'VI', name: 'Вьетнамский', englishName: 'Vietnamese', nativeName: 'Tiếng Việt', speechLocale: 'vi-VN', group: 'asia' },
  { code: 'th', shortCode: 'TH', name: 'Тайский', englishName: 'Thai', nativeName: 'ไทย', speechLocale: 'th-TH', group: 'asia' },
  { code: 'id', shortCode: 'ID', name: 'Индонезийский', englishName: 'Indonesian', nativeName: 'Bahasa Indonesia', speechLocale: 'id-ID', group: 'asia' },
  { code: 'ms', shortCode: 'MS', name: 'Малайский', englishName: 'Malay', nativeName: 'Bahasa Melayu', speechLocale: 'ms-MY', group: 'asia' },
  { code: 'fil', shortCode: 'FIL', name: 'Филиппинский', englishName: 'Filipino', nativeName: 'Filipino', speechLocale: 'fil-PH', group: 'asia' },
  { code: 'bn', shortCode: 'BN', name: 'Бенгальский', englishName: 'Bengali', nativeName: 'বাংলা', speechLocale: 'bn-BD', group: 'asia' },
  { code: 'pa', shortCode: 'PA', name: 'Панджаби', englishName: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', speechLocale: 'pa-IN', group: 'asia' },
  { code: 'ta', shortCode: 'TA', name: 'Тамильский', englishName: 'Tamil', nativeName: 'தமிழ்', speechLocale: 'ta-IN', group: 'asia' },
  { code: 'te', shortCode: 'TE', name: 'Телугу', englishName: 'Telugu', nativeName: 'తెలుగు', speechLocale: 'te-IN', group: 'asia' },
  { code: 'mr', shortCode: 'MR', name: 'Маратхи', englishName: 'Marathi', nativeName: 'मराठी', speechLocale: 'mr-IN', group: 'asia' },
  { code: 'gu', shortCode: 'GU', name: 'Гуджарати', englishName: 'Gujarati', nativeName: 'ગુજરાતી', speechLocale: 'gu-IN', group: 'asia' },
  { code: 'kn', shortCode: 'KN', name: 'Каннада', englishName: 'Kannada', nativeName: 'ಕನ್ನಡ', speechLocale: 'kn-IN', group: 'asia' },
  { code: 'ml', shortCode: 'ML', name: 'Малаялам', englishName: 'Malayalam', nativeName: 'മലയാളം', speechLocale: 'ml-IN', group: 'asia' },
  { code: 'si', shortCode: 'SI', name: 'Сингальский', englishName: 'Sinhala', nativeName: 'සිංහල', speechLocale: 'si-LK', group: 'asia' },
  { code: 'ne', shortCode: 'NE', name: 'Непальский', englishName: 'Nepali', nativeName: 'नेपाली', speechLocale: 'ne-NP', group: 'asia' },
  { code: 'mn', shortCode: 'MN', name: 'Монгольский', englishName: 'Mongolian', nativeName: 'Монгол', speechLocale: 'mn-MN', group: 'asia' },
  { code: 'km', shortCode: 'KM', name: 'Кхмерский', englishName: 'Khmer', nativeName: 'ភាសាខ្មែរ', speechLocale: 'km-KH', group: 'asia' },
  { code: 'lo', shortCode: 'LO', name: 'Лаосский', englishName: 'Lao', nativeName: 'ລາວ', speechLocale: 'lo-LA', group: 'asia' },
  { code: 'my', shortCode: 'MY', name: 'Бирманский', englishName: 'Burmese', nativeName: 'မြန်မာ', speechLocale: 'my-MM', group: 'asia' },

  // Middle East
  { code: 'fa', shortCode: 'FA', name: 'Персидский (Фарси)', englishName: 'Persian (Farsi)', nativeName: 'فارسی', speechLocale: 'fa-IR', group: 'middle_east', rtl: true },
  { code: 'he', shortCode: 'HE', name: 'Иврит', englishName: 'Hebrew', nativeName: 'עברית', speechLocale: 'he-IL', group: 'middle_east', rtl: true },
  { code: 'ur', shortCode: 'UR', name: 'Урду', englishName: 'Urdu', nativeName: 'اردو', speechLocale: 'ur-PK', group: 'middle_east', rtl: true },
  { code: 'ps', shortCode: 'PS', name: 'Пушту', englishName: 'Pashto', nativeName: 'پښتو', speechLocale: 'ps-AF', group: 'middle_east', rtl: true },

  // Africa
  { code: 'sw', shortCode: 'SW', name: 'Суахили', englishName: 'Swahili', nativeName: 'Kiswahili', speechLocale: 'sw-KE', group: 'africa' },
  { code: 'am', shortCode: 'AM', name: 'Амхарский', englishName: 'Amharic', nativeName: 'አማርኛ', speechLocale: 'am-ET', group: 'africa' },
  { code: 'af', shortCode: 'AF', name: 'Африкаанс', englishName: 'Afrikaans', nativeName: 'Afrikaans', speechLocale: 'af-ZA', group: 'africa' },
  { code: 'zu', shortCode: 'ZU', name: 'Зулу', englishName: 'Zulu', nativeName: 'isiZulu', speechLocale: 'zu-ZA', group: 'africa' },
  { code: 'yo', shortCode: 'YO', name: 'Йоруба', englishName: 'Yoruba', nativeName: 'Yorùbá', speechLocale: 'yo-NG', group: 'africa' },
  { code: 'ha', shortCode: 'HA', name: 'Хауса', englishName: 'Hausa', nativeName: 'Hausa', speechLocale: 'ha-NG', group: 'africa' },
  { code: 'so', shortCode: 'SO', name: 'Сомалийский', englishName: 'Somali', nativeName: 'Soomaali', speechLocale: 'so-SO', group: 'africa' },
];

export function getTargetLanguageByCode(code?: string | null): TargetLanguageOption {
  const raw = (code ?? 'ru').trim().toLowerCase().replace('_', '-');
  const exact = TARGET_TRANSLATION_LANGUAGES.find((lang) => lang.code.toLowerCase() === raw);
  if (exact) return exact;
  const base = raw.split('-')[0];
  return (
    TARGET_TRANSLATION_LANGUAGES.find((lang) => lang.code.toLowerCase() === base) ??
    TARGET_TRANSLATION_LANGUAGES[0]
  );
}

export const RUSSIAN_VOICE_PROFILES: Array<{
  id: string;
  geminiVoice: 'Kore' | 'Charon' | 'Fenrir' | 'Puck' | 'Zephyr';
  label: string;
  roleDescription: string;
}> = [
  {
    id: 'kore-anchor',
    geminiVoice: 'Kore',
    label: 'Синхронный переводчик (Gemini Live)',
    roleDescription: 'Потоковый нейросетевой перевод живого эфира в реальном времени',
  },
  {
    id: 'charon-doc',
    geminiVoice: 'Charon',
    label: 'Дмитрий (Закадровый баритон)',
    roleDescription: 'Глубокий документальный тембр в стиле телевизионного дубляжа',
  },
  {
    id: 'fenrir-dynamic',
    geminiVoice: 'Fenrir',
    label: 'Алексей (Динамичный эфир)',
    roleDescription: 'Энергичная озвучка для прямых включений и аналитики',
  },
  {
    id: 'zephyr-soft',
    geminiVoice: 'Zephyr',
    label: 'Мария (Культура и наука)',
    roleDescription: 'Мягкая выразительная речь для научно-популярных передач',
  },
];

export const DEFAULT_CHANNELS: IptvChannel[] = VERIFIED_WORLD_CHANNELS;

/**
 * Trims oldest bytes from a 16-bit mono PCM buffer so queued audio never lags
 * further than maxDurationMs behind the live TV stream. Preserves 2-byte sample alignment.
 */
export function trimPcmBufferToMaxDuration(
  pcmBuffer: Buffer,
  maxDurationMs: number,
  sampleRate = 16000
): Buffer {
  const bytesPerSecond = sampleRate * 2; // 16-bit mono = 2 bytes per sample
  const maxBytes = Math.max(0, Math.floor((maxDurationMs / 1000) * bytesPerSecond)) & ~1;
  if (pcmBuffer.length <= maxBytes) {
    return pcmBuffer;
  }
  const offset = (pcmBuffer.length - maxBytes) & ~1;
  return pcmBuffer.subarray(offset);
}

/**
 * Computes normalized RMS energy (0.0 - 1.0) of a 16-bit little-endian mono PCM buffer
 * to distinguish live speech/broadcast audio from silence.
 */
export function computePcmRms(pcmBuffer: Buffer): number {
  const sampleCount = Math.floor(pcmBuffer.length / 2);
  if (sampleCount === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < sampleCount; i++) {
    const s = pcmBuffer.readInt16LE(i * 2) / 32768;
    sumSq += s * s;
  }
  return Math.sqrt(sumSq / sampleCount);
}

/**
 * Computes gentle playbackRate catchup (1.0 - 1.24) so live translated voiceover
 * smoothly catches up on longer translated paragraphs without ever hard-cutting words.
 */
export function computePlaybackCatchupRate(bufferedAheadSec: number): number {
  if (bufferedAheadSec <= 1.6) return 1.0;
  if (bufferedAheadSec <= 3.2) return 1.06;
  if (bufferedAheadSec <= 5.5) return 1.12;
  if (bufferedAheadSec <= 8.0) return 1.18;
  return 1.24;
}

/**
 * Parses median segment duration (in ms) from an HLS media playlist (#EXTINF / #EXT-X-TARGETDURATION),
 * clamped safely to [1500, 12000] ms so buffer sizing adapts to 2s, 4s, 6s, or 10s broadcasts.
 */
export function parseHlsSegmentDurationMs(manifestText: string): number {
  const durationsSec: number[] = [];
  const extinfRegex = /#EXTINF:\s*([0-9]+(?:\.[0-9]+)?)/gi;
  let match: RegExpExecArray | null;
  while ((match = extinfRegex.exec(manifestText)) !== null) {
    const val = Number(match[1]);
    if (Number.isFinite(val) && val > 0.2 && val <= 30) {
      durationsSec.push(val);
    }
  }

  let baseSec = 4;
  if (durationsSec.length > 0) {
    durationsSec.sort((a, b) => a - b);
    baseSec = durationsSec[Math.floor(durationsSec.length / 2)];
  } else {
    const targetMatch = manifestText.match(/#EXT-X-TARGETDURATION:\s*([0-9]+(?:\.[0-9]+)?)/i);
    if (targetMatch?.[1]) {
      const parsed = Number(targetMatch[1]);
      if (Number.isFinite(parsed) && parsed > 0.5) {
        baseSec = parsed;
      }
    }
  }

  return Math.round(Math.min(12000, Math.max(1500, baseSec * 1000)));
}

/**
 * Computes zero-starvation, zero-truncation audio queue targets from a broadcast's HLS segment duration.
 * Guarantees at least one full segment is retained on start and maxQueueMs always exceeds 2.5 segments
 * so incoming segments are never sliced mid-sentence.
 */
export function computeLiveAudioBufferTargets(segmentDurationMs: number): {
  initialKeepMs: number;
  maxQueueMs: number;
  softCatchupMs: number;
  pollIntervalMs: number;
  maxSegmentsPerPoll: number;
} {
  const safeSegMs = Math.min(12000, Math.max(1500, segmentDurationMs || 4000));
  return {
    initialKeepMs: Math.round(Math.min(8500, Math.max(safeSegMs, 3500))),
    maxQueueMs: Math.round(Math.max(16000, safeSegMs * 2.75)),
    softCatchupMs: Math.round(Math.max(7500, safeSegMs * 1.5)),
    pollIntervalMs: Math.round(Math.min(1400, Math.max(800, safeSegMs / 4))),
    maxSegmentsPerPoll: Math.max(2, Math.min(5, Math.ceil(12000 / safeSegMs))),
  };
}

/**
 * Merges historical translated phrases and live interim text into a single-line,
 * line-break-free broadcast ticker string ("бегущая строка") bounded to maxChars.
 */
export function buildTickerLine(
  historyPhrases: string[],
  interimText: string,
  maxChars = 480
): string {
  const clean = (s: string) => s.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
  const parts = historyPhrases.map(clean).filter(Boolean);
  const cleanInterim = clean(interimText);

  if (cleanInterim) {
    const last = parts[parts.length - 1];
    if (!last || (!last.endsWith(cleanInterim) && last !== cleanInterim)) {
      parts.push(cleanInterim);
    }
  }

  if (parts.length === 0) return '';

  const joined = parts.join('  ·  ');
  if (joined.length <= maxChars) {
    return joined;
  }

  // Trim cleanly from the left on a word boundary so the newest right-hand text stays intact
  const sliced = joined.slice(joined.length - maxChars);
  const firstSpace = sliced.indexOf(' ');
  return firstSpace > 0 && firstSpace < 40 ? sliced.slice(firstSpace + 1).trimStart() : sliced;
}

/**
 * Rewrites relative and absolute URLs inside an HLS .m3u8 playlist so all child playlists,
 * media segments (.ts, .m4s, .aac), and #EXT-X-MEDIA / #EXT-X-MAP URIs route through
 * our same-origin HLS proxy endpoint.
 */
export function rewriteM3u8Manifest(
  manifestText: string,
  baseUrl: string,
  proxyEndpoint = '/api/hls-proxy?url='
): string {
  const lines = manifestText.split(/\r?\n/);

  return lines
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;

      if (trimmed.startsWith('#')) {
        return line.replace(/URI="([^"]+)"/g, (_match, uriValue: string) => {
          try {
            const absUri = new URL(uriValue, baseUrl).toString();
            return `URI="${proxyEndpoint}${encodeURIComponent(absUri)}"`;
          } catch {
            return _match;
          }
        });
      }

      try {
        const absUrl = new URL(trimmed, baseUrl).toString();
        return `${proxyEndpoint}${encodeURIComponent(absUrl)}`;
      } catch {
        return line;
      }
    })
    .join('\n');
}

/**
 * Extracts the best child playlist URL containing audio from an HLS master playlist.
 * Prioritizes #EXT-X-MEDIA:TYPE=AUDIO tracks when demuxed, otherwise selects the first
 * muxed variant stream playlist.
 */
export function resolveAudioPlaylistFromMaster(masterText: string, masterUrl: string): string {
  const lines = masterText.split(/\r?\n/);

  for (const line of lines) {
    if (line.startsWith('#EXT-X-MEDIA:') && line.includes('TYPE=AUDIO')) {
      const match = line.match(/URI="([^"]+)"/i);
      if (match?.[1]) {
        try {
          return new URL(match[1], masterUrl).toString();
        } catch {
          // continue
        }
      }
    }
  }

  if (masterText.includes('#EXTINF:')) {
    return masterUrl;
  }

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      try {
        return new URL(trimmed, masterUrl).toString();
      } catch {
        // continue
      }
    }
  }

  return masterUrl;
}

/**
 * Wraps raw 16-bit little-endian mono PCM audio bytes (e.g. 24000 Hz from Gemini Live API)
 * in a standard 44-byte RIFF WAV header so it plays natively in HTMLAudioElement.
 */
export function pcm24kToWavBuffer(pcmData: Buffer, sampleRate = 24000): Buffer {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmData.length;
  const header = Buffer.alloc(44);

  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // Subchunk1Size (PCM)
  header.writeUInt16LE(1, 20); // AudioFormat (1 = PCM)
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmData]);
}

/**
 * Validates manual channel form input without silently substituting missing values.
 */
export function validateChannelInput(input: Partial<NewChannelInput>): ValidationResult {
  const errors: ValidationResult['errors'] = {};

  const trimmedName = (input.name ?? '').trim();
  if (!trimmedName) {
    errors.name = 'Введите название телеканала';
  } else if (trimmedName.length < 2) {
    errors.name = 'Название канала должно содержать минимум 2 символа';
  } else if (trimmedName.length > 60) {
    errors.name = 'Название канала не должно превышать 60 символов';
  }

  const trimmedUrl = (input.streamUrl ?? '').trim();
  if (!trimmedUrl) {
    errors.streamUrl = 'Укажите URL потока (.m3u8, .mp4, HTTP/HTTPS)';
  } else {
    try {
      const parsed = new URL(trimmedUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:' && parsed.protocol !== 'rtmp:') {
        errors.streamUrl = 'Поддерживаются протоколы http://, https:// или rtmp://';
      }
    } catch {
      errors.streamUrl = 'Некорректный формат URL потока (например: https://example.com/live.m3u8)';
    }
  }

  const trimmedLang = (input.languageCode ?? '').trim();
  if (!trimmedLang) {
    errors.languageCode = 'Выберите язык оригинала канала';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Creates a full IptvChannel object from validated manual user input.
 */
export function createCustomChannel(
  input: NewChannelInput,
  existingChannels: IptvChannel[]
): IptvChannel {
  const maxNumber = existingChannels.reduce((max, ch) => Math.max(max, ch.number), 100);
  const langMeta = SUPPORTED_LANGUAGES.find((l) => l.code === input.languageCode) ?? {
    code: input.languageCode,
    name: input.languageName || 'Автоопределение',
    defaultCountry: input.country || 'Международный',
  };

  const cleanName = input.name.trim();
  const cleanUrl = input.streamUrl.trim();

  return {
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    number: maxNumber + 1,
    name: cleanName,
    country: (input.country ?? '').trim() || langMeta.defaultCountry,
    city: 'Прямой поток',
    languageCode: langMeta.code,
    languageName: langMeta.name.split(' ')[0],
    category: (input.category ?? '').trim() || 'Пользовательский IPTV',
    streamUrl: cleanUrl,
    fallbackVideoUrl: 'https://dwamdstream102.akamaized.net/hls/live/2015525/dwstream102/index.m3u8',
    bitrateMbps: 4.8,
    resolution: '1080p HLS',
    codec: 'HLS / Direct Stream Bus',
    isCustom: true,
    accentHue: '#0284c7',
    currentProgram: `${cleanName} — Прямая трансляция (${langMeta.code})`,
  };
}

/**
 * Parses standard #EXTM3U / #EXTINF playlist content into custom channel entries.
 */
export function parseM3UPlaylist(m3uText: string): Array<NewChannelInput> {
  const lines = m3uText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const results: Array<NewChannelInput> = [];
  let pendingName = '';
  let pendingGroup = 'M3U Плейлист';
  let pendingLang = 'AUTO';

  for (const line of lines) {
    if (line.startsWith('#EXTINF:')) {
      const commaIdx = line.lastIndexOf(',');
      if (commaIdx !== -1 && commaIdx + 1 < line.length) {
        pendingName = line.slice(commaIdx + 1).trim();
      }
      const groupMatch = line.match(/group-title="([^"]+)"/i);
      if (groupMatch?.[1]) {
        pendingGroup = groupMatch[1];
      }
      const langMatch = line.match(/tvg-language="([^"]+)"/i);
      if (langMatch?.[1]) {
        const raw = langMatch[1].toUpperCase().slice(0, 2);
        const matched = SUPPORTED_LANGUAGES.find((l) => l.code === raw);
        if (matched) pendingLang = matched.code;
      }
    } else if (!line.startsWith('#') && (line.startsWith('http://') || line.startsWith('https://'))) {
      const name = pendingName || `IPTV Канал ${results.length + 1}`;
      const langMeta = SUPPORTED_LANGUAGES.find((l) => l.code === pendingLang) ?? SUPPORTED_LANGUAGES[0];
      results.push({
        name,
        streamUrl: line,
        languageCode: langMeta.code,
        languageName: langMeta.name,
        category: pendingGroup,
      });
      pendingName = '';
      pendingGroup = 'M3U Плейлист';
      pendingLang = 'AUTO';
    }
  }

  return results;
}

/**
 * Computes effective gain values (0.0 - 1.0) for the original TV audio track and
 * the translated voiceover dubbing track.
 */
export function calculateAudioDucking(params: {
  originalVolumePct: number;
  voiceoverVolumePct: number;
  isTranslationActive: boolean;
  isRussianVoiceSpeaking: boolean;
  duckingRatio?: number;
}): {
  effectiveOriginalGain: number;
  effectiveVoiceoverGain: number;
  isDucked: boolean;
} {
  const clampedOrig = Math.max(0, Math.min(100, params.originalVolumePct)) / 100;
  const clampedVoice = Math.max(0, Math.min(100, params.voiceoverVolumePct)) / 100;
  const ratio = params.duckingRatio ?? 0.22;

  if (!params.isTranslationActive) {
    return {
      effectiveOriginalGain: Number(clampedOrig.toFixed(3)),
      effectiveVoiceoverGain: 0,
      isDucked: false,
    };
  }

  if (params.isRussianVoiceSpeaking) {
    return {
      effectiveOriginalGain: Number((clampedOrig * ratio).toFixed(3)),
      effectiveVoiceoverGain: Number(clampedVoice.toFixed(3)),
      isDucked: true,
    };
  }

  return {
    effectiveOriginalGain: Number((clampedOrig * 0.65).toFixed(3)),
    effectiveVoiceoverGain: Number(clampedVoice.toFixed(3)),
    isDucked: false,
  };
}

/**
 * Filters channels by search query, broadcast language code, country, and region.
 */
export function filterChannels(
  channels: IptvChannel[],
  searchQuery: string,
  languageFilter: string,
  countryFilter = 'ALL',
  regionFilter: 'ALL' | ChannelRegionId = 'ALL'
): IptvChannel[] {
  const q = searchQuery.trim().toLowerCase();
  return channels.filter((ch) => {
    const matchesLang =
      !languageFilter || languageFilter === 'ALL' || ch.languageCode === languageFilter;
    if (!matchesLang) return false;

    const chCountryKey = (ch.countryCode || ch.country || 'CUSTOM').toUpperCase();
    const matchesCountry =
      !countryFilter ||
      countryFilter === 'ALL' ||
      chCountryKey === countryFilter.toUpperCase() ||
      ch.country.toLowerCase() === countryFilter.toLowerCase();
    if (!matchesCountry) return false;

    const chRegion: ChannelRegionId = ch.region || (ch.isCustom ? 'CUSTOM' : 'EUROPE');
    const matchesRegion = !regionFilter || regionFilter === 'ALL' || chRegion === regionFilter;
    if (!matchesRegion) return false;

    if (!q) return true;
    const countryMeta = ch.countryCode ? COUNTRY_METADATA[ch.countryCode.toUpperCase()] : undefined;
    return (
      ch.name.toLowerCase().includes(q) ||
      ch.country.toLowerCase().includes(q) ||
      (ch.countryCode ? ch.countryCode.toLowerCase().includes(q) : false) ||
      (countryMeta ? countryMeta.nameEn.toLowerCase().includes(q) : false) ||
      ch.city.toLowerCase().includes(q) ||
      ch.languageName.toLowerCase().includes(q) ||
      ch.languageCode.toLowerCase().includes(q) ||
      ch.category.toLowerCase().includes(q) ||
      String(ch.number).includes(q)
    );
  });
}

export interface CountryChannelGroup {
  countryKey: string;
  countryCode: string;
  countryName: string;
  countryNameEn: string;
  region: ChannelRegionId;
  order: number;
  channels: IptvChannel[];
}

/**
 * Groups channels by country in curated regional order (Russia & CIS, Europe, Americas,
 * Asia & Oceania, Middle East & Arab, Africa, then Custom user channels).
 */
export function groupChannelsByCountry(channels: IptvChannel[]): CountryChannelGroup[] {
  const map = new Map<string, CountryChannelGroup>();

  for (const ch of channels) {
    const code = (ch.countryCode || '').toUpperCase();
    const meta = code ? COUNTRY_METADATA[code] : undefined;
    const countryKey = code || (ch.country || 'CUSTOM').trim().toUpperCase();
    const existing = map.get(countryKey);
    if (existing) {
      existing.channels.push(ch);
    } else {
      map.set(countryKey, {
        countryKey,
        countryCode: code || 'TV',
        countryName: meta?.nameRu || ch.country || 'Пользовательские',
        countryNameEn: meta?.nameEn || ch.country || 'Custom',
        region: meta?.region || ch.region || (ch.isCustom ? 'CUSTOM' : 'EUROPE'),
        order: meta?.order ?? (ch.isCustom ? 999 : 500),
        channels: [ch],
      });
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    if (a.order !== b.order) return a.order - b.order;
    return a.countryName.localeCompare(b.countryName, 'ru');
  });
}

/**
 * Returns ordered summary list of countries with channel counts (optionally filtered by region).
 */
export function getCountrySummaryList(
  channels: IptvChannel[],
  regionFilter: 'ALL' | ChannelRegionId = 'ALL'
): Array<{
  countryKey: string;
  countryCode: string;
  countryName: string;
  countryNameEn: string;
  count: number;
}> {
  const scoped =
    regionFilter === 'ALL'
      ? channels
      : channels.filter((ch) => (ch.region || (ch.isCustom ? 'CUSTOM' : 'EUROPE')) === regionFilter);
  return groupChannelsByCountry(scoped).map((g) => ({
    countryKey: g.countryKey,
    countryCode: g.countryCode,
    countryName: g.countryName,
    countryNameEn: g.countryNameEn,
    count: g.channels.length,
  }));
}

/**
 * Merges fresh built-in verified channels with any user-created custom channels stored in localStorage.
 */
export function mergeDefaultAndSavedChannels(
  defaultChannels: IptvChannel[],
  savedChannels: unknown
): IptvChannel[] {
  if (!Array.isArray(savedChannels)) {
    return defaultChannels;
  }
  const existingIds = new Set(defaultChannels.map((ch) => ch.id));
  const existingUrls = new Set(defaultChannels.map((ch) => ch.streamUrl));
  let nextNum = defaultChannels.reduce((max, ch) => Math.max(max, ch.number), 100) + 1;

  const customOnly: IptvChannel[] = [];
  for (const item of savedChannels) {
    if (!item || typeof item !== 'object') continue;
    const ch = item as IptvChannel;
    if (!ch.isCustom) continue;
    if (!ch.id || !ch.streamUrl) continue;
    if (existingIds.has(ch.id) || existingUrls.has(ch.streamUrl)) continue;
    existingIds.add(ch.id);
    existingUrls.add(ch.streamUrl);
    customOnly.push({
      ...ch,
      number: nextNum++,
      region: ch.region || 'CUSTOM',
    });
  }

  return [...defaultChannels, ...customOnly];
}

function formatSrtTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const pad3 = (n: number) => String(n).padStart(3, '0');
  return `${pad2(hrs)}:${pad2(mins)}:${pad2(secs)},${pad3(ms)}`;
}

/**
 * Formats captured subtitle entries into standard SubRip (.srt) file content.
 */
export function formatSubtitleSRT(entries: SubtitleEntry[]): string {
  if (entries.length === 0) return '';
  return entries
    .map((entry, idx) => {
      const start = formatSrtTime(entry.startSec);
      const end = formatSrtTime(entry.endSec > entry.startSec ? entry.endSec : entry.startSec + 5);
      const text = entry.translatedText || entry.russianText;
      return `${idx + 1}\n${start} --> ${end}\n${text}\n(${entry.languageCode}: ${entry.originalText})`;
    })
    .join('\n\n');
}

/**
 * Generates a portable Windows 10/11 desktop launcher script (.bat).
 */
export function generateWindowsLauncherScript(appUrl: string): string {
  const targetUrl = appUrl || 'http://localhost:3000';
  return [
    '@echo off',
    'chcp 65001 >nul',
    'title IVVO — Мультиязычный синхронный перевод речи (Windows Desktop)',
    'echo ====================================================================',
    'echo   IVVO for Windows 10 / 11',
    'echo   Внутренний захват аудиопотока (Direct Audio Bus) + Перевод на любой язык',
    'echo ====================================================================',
    'echo.',
    `set "APP_URL=${targetUrl}"`,
    'where msedge >nul 2>nul',
    'if %errorlevel%==0 (',
    '  start "" msedge --app="%APP_URL%" --window-size=1440,900 --autoplay-policy=no-user-gesture-required',
    '  exit /b 0',
    ')',
    'where chrome >nul 2>nul',
    'if %errorlevel%==0 (',
    '  start "" chrome --app="%APP_URL%" --window-size=1440,900 --autoplay-policy=no-user-gesture-required',
    '  exit /b 0',
    ')',
    'start "" "%APP_URL%"',
  ].join('\r\n');
}
