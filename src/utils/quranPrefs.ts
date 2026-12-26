import {
  DEFAULT_ARABIC_VOICE_ID,
  DEFAULT_TRANSLATION_VOICE_ID,
  getPreferredVoiceForLanguage,
  getTextEdition,
  getTextLanguage,
  getVoice,
  getVoicePair,
} from './quranLanguages';

export type QuranArabicFontId =
  | 'amiri-quran'
  | 'scheherazade'
  | 'noto-naskh'
  | 'noto-sans-arabic'
  | 'amiri'
  | 'lateef'
  | 'cairo'
  | 'tajawal'
  | 'ibm-plex-arabic'
  | 'noto-kufi-arabic';

export const QURAN_ARABIC_FONTS: { id: QuranArabicFontId; label: string; css: string }[] = [
  { id: 'amiri-quran', label: 'Amiri Quran (Mushaf)', css: '"Amiri Quran","Scheherazade New","Noto Naskh Arabic",serif' },
  { id: 'scheherazade', label: 'Scheherazade New', css: '"Scheherazade New","Amiri Quran","Noto Naskh Arabic",serif' },
  { id: 'noto-naskh', label: 'Noto Naskh Arabic', css: '"Noto Naskh Arabic","Scheherazade New",serif' },
  { id: 'noto-sans-arabic', label: 'Noto Sans Arabic', css: '"Noto Sans Arabic","Cairo",sans-serif' },
  { id: 'amiri', label: 'Amiri (Classic)', css: '"Amiri","Scheherazade New",serif' },
  { id: 'lateef', label: 'Lateef', css: '"Lateef","Scheherazade New",serif' },
  { id: 'cairo', label: 'Cairo', css: '"Cairo","Noto Sans Arabic",sans-serif' },
  { id: 'tajawal', label: 'Tajawal', css: '"Tajawal","Noto Sans Arabic",sans-serif' },
  { id: 'ibm-plex-arabic', label: 'IBM Plex Arabic', css: '"IBM Plex Sans Arabic","Noto Sans Arabic",sans-serif' },
  { id: 'noto-kufi-arabic', label: 'Noto Kufi Arabic', css: '"Noto Kufi Arabic","Noto Sans Arabic",sans-serif' },
];

export function getQuranArabicFontCss(id?: string): string {
  return (QURAN_ARABIC_FONTS.find((f) => f.id === id) ?? QURAN_ARABIC_FONTS[0]).css;
}

export type QuranPrefs = {
  /** Arabic reciter voice ID (e.g. 'ar.alafasy', 'every.ghamadi'). */
  arabicVoiceId: string;
  /** Spoken translation voice ID; '' means text-only (no translation audio). */
  translationVoiceId: string;
  /** When false, plays Arabic only even if a translation voice exists. */
  withTranslation: boolean;
  /** Selected translation text language (e.g. 'en', 'ur', 'bn', 'fil', 'zh'). */
  textLanguage: string;
  /** Selected translation edition ID from TRANSLATION_LANGUAGES. */
  textEdition: string;
  showTranslationText: boolean;
  autoAdvance: boolean;
  continueAllSurahs: boolean;
  /** Arabic Quran text font (free Google Fonts). */
  arabicFontId: QuranArabicFontId;
  /** Legacy fields kept for older saved preferences / backup compatibility. */
  voicePairId?: string;
  showUrduText?: boolean;
  showEnglishText?: boolean;
  audioMode?: string;
};

export const QURAN_PREFS_KEY = 'mydesk_quran_prefs_v1';
const LEGACY_AUTONEXT_KEY = 'arooj_quran_autonext_v1';

const LEGACY_MODE: Record<string, { arabic: string; translation: string }> = {
  'ar-ur': { arabic: 'ar.alafasy', translation: 'ur.khan' },
  'ar-en': { arabic: 'ar.alafasy', translation: 'en.walk' },
  ar: { arabic: 'ar.alafasy', translation: '' },
  ur: { arabic: 'ar.alafasy', translation: 'ur.khan' },
  en: { arabic: 'ar.alafasy', translation: 'en.walk' },
};

export function defaultQuranPrefs(): QuranPrefs {
  return {
    arabicVoiceId: DEFAULT_ARABIC_VOICE_ID,
    translationVoiceId: DEFAULT_TRANSLATION_VOICE_ID,
    withTranslation: true,
    textLanguage: 'en',
    textEdition: 'en.sahih',
    showTranslationText: true,
    autoAdvance: true,
    continueAllSurahs: true,
    arabicFontId: 'amiri-quran',
    showUrduText: false,
    showEnglishText: true,
  };
}

export function loadQuranPrefs(): QuranPrefs {
  const defaults = defaultQuranPrefs();
  try {
    const raw = window.localStorage.getItem(QURAN_PREFS_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<QuranPrefs>;
      let arabicVoiceId = p.arabicVoiceId ?? defaults.arabicVoiceId;
      let translationVoiceId = p.translationVoiceId ?? '';
      let withTranslation =
        typeof p.withTranslation === 'boolean' ? p.withTranslation : defaults.withTranslation;

      // Migrate from earlier voice-pair / audioMode preference format
      if (p.arabicVoiceId === undefined && p.translationVoiceId === undefined) {
        const pair = p.voicePairId
          ? getVoicePair(p.voicePairId)
          : p.audioMode
            ? getVoicePair(
                Object.entries(LEGACY_MODE).find(([k]) => k === p.audioMode)?.[1]
                  ? `${LEGACY_MODE[p.audioMode as string].arabic}+${LEGACY_MODE[p.audioMode as string].translation || 'none'}`
                  : ''
              )
            : null;
        if (pair) {
          const arabic = pair.tracks.find((id) => getVoice(id)?.kind === 'arabic');
          const translation = pair.tracks.find((id) => getVoice(id)?.kind !== 'arabic');
          arabicVoiceId = arabic ?? defaults.arabicVoiceId;
          translationVoiceId = translation ?? '';
          withTranslation = Boolean(translation);
        }
      }

      if (getVoice(arabicVoiceId)?.kind !== 'arabic') arabicVoiceId = defaults.arabicVoiceId;
      const trVoice = getVoice(translationVoiceId);
      if (translationVoiceId && (!trVoice || trVoice.kind === 'arabic')) translationVoiceId = '';

      const langId = getTextLanguage(
        p.textLanguage ?? (trVoice ? trVoice.language : 'en')
      ).id;
      const edition = getTextEdition(p.textEdition ?? getTextLanguage(langId).defaultEdition);

      // Strict safety: translation voice must match selected text language; otherwise use no translation audio.
      const safeTrVoice = getVoice(translationVoiceId);
      const safeTranslationVoiceId =
        safeTrVoice && safeTrVoice.language === langId ? safeTrVoice.id : '';
      const safeWithTranslation = safeTranslationVoiceId ? withTranslation : false;

      const arabicFontId = (QURAN_ARABIC_FONTS.find((f) => f.id === p.arabicFontId)?.id ?? defaults.arabicFontId) as QuranArabicFontId;
      return {
        arabicVoiceId,
        translationVoiceId: safeTranslationVoiceId,
        withTranslation: safeWithTranslation,
        textLanguage: langId,
        textEdition: edition.id,
        showTranslationText:
          typeof p.showTranslationText === 'boolean'
            ? p.showTranslationText
            : typeof p.showEnglishText === 'boolean'
              ? p.showEnglishText
              : defaults.showTranslationText,
        autoAdvance: typeof p.autoAdvance === 'boolean' ? p.autoAdvance : defaults.autoAdvance,
        continueAllSurahs:
          typeof p.continueAllSurahs === 'boolean'
            ? p.continueAllSurahs
            : defaults.continueAllSurahs,
        arabicFontId,
        showUrduText: p.showUrduText,
        showEnglishText: p.showEnglishText,
        audioMode: p.audioMode,
        voicePairId: p.voicePairId,
      };
    }
    const legacy = window.localStorage.getItem(LEGACY_AUTONEXT_KEY);
    if (legacy !== null) defaults.autoAdvance = legacy !== 'false';
  } catch {
    // Ignore storage errors
  }
  return defaults;
}

export function saveQuranPrefs(prefs: QuranPrefs): void {
  try {
    window.localStorage.setItem(QURAN_PREFS_KEY, JSON.stringify(prefs));
    window.localStorage.setItem(LEGACY_AUTONEXT_KEY, String(prefs.autoAdvance));
  } catch {
    // Ignore storage errors
  }
}

/** Remember an explicit Urdu translator choice so Urdu audio & text return next time. */
export function rememberUrduAudioChoice(textEdition: string = 'ur.jawadi'): void {
  const prefs = loadQuranPrefs();
  saveQuranPrefs({
    ...prefs,
    arabicVoiceId: DEFAULT_ARABIC_VOICE_ID,
    translationVoiceId: 'ur.khan',
    withTranslation: true,
    textLanguage: 'ur',
    textEdition,
    showTranslationText: true,
    showUrduText: true,
  });
}

/** Choose the best available spoken voice for a language, or '' for text-only. */
export function spokenVoiceForLanguage(langId: string): string {
  return getPreferredVoiceForLanguage(langId)?.id ?? '';
}
