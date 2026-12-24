import {
  DEFAULT_VOICE_PAIR_ID,
  VOICE_PAIRS,
  getTextEdition,
  getTextLanguage,
  getVoicePair,
} from './quranLanguages';

export type QuranPrefs = {
  /** Voice pairing ID from VOICE_PAIRS (e.g. 'ar.alafasy+ur.khan'). */
  voicePairId: string;
  /** Selected translation text language (e.g. 'en', 'ur', 'bn', 'fil', 'zh'). */
  textLanguage: string;
  /** Selected translation edition ID from TRANSLATION_LANGUAGES. */
  textEdition: string;
  showTranslationText: boolean;
  autoAdvance: boolean;
  continueAllSurahs: boolean;
  /** Kept for older saved preferences / backup compatibility. */
  showUrduText?: boolean;
  showEnglishText?: boolean;
  audioMode?: string;
};

export const QURAN_PREFS_KEY = 'mydesk_quran_prefs_v1';
const LEGACY_AUTONEXT_KEY = 'arooj_quran_autonext_v1';

const LEGACY_MODE_TO_PAIR: Record<string, string> = {
  'ar-ur': 'ar.alafasy+ur.khan',
  'ar-en': 'ar.alafasy+en.walk',
  ar: 'ar-alafasy-only',
  ur: 'ur.khan',
  en: 'en.walk',
};

export function defaultQuranPrefs(): QuranPrefs {
  return {
    voicePairId: DEFAULT_VOICE_PAIR_ID,
    textLanguage: 'en',
    textEdition: 'en.sahih',
    showTranslationText: true,
    autoAdvance: true,
    continueAllSurahs: true,
    showUrduText: false,
    showEnglishText: true,
  };
}

export function loadQuranPrefs(): QuranPrefs {
  const defaults = defaultQuranPrefs();
  try {
    const raw = window.localStorage.getItem(QURAN_PREFS_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<QuranPrefs> & { audioMode?: string };
      const pairId = p.voicePairId ?? (p.audioMode ? LEGACY_MODE_TO_PAIR[p.audioMode] : undefined);
      const voicePair = VOICE_PAIRS.some((pair) => pair.id === pairId)
        ? (pairId as string)
        : defaults.voicePairId;
      const langId = getTextLanguage(p.textLanguage ?? (voicePair ? getVoicePair(voicePair).lang : 'en')).id;
      const edition = getTextEdition(p.textEdition ?? getTextLanguage(langId).defaultEdition);
      return {
        voicePairId: voicePair,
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
        showUrduText: p.showUrduText,
        showEnglishText: p.showEnglishText,
        audioMode: p.audioMode,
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
export function rememberUrduAudioChoice(): void {
  const prefs = loadQuranPrefs();
  saveQuranPrefs({
    ...prefs,
    voicePairId: 'ar.alafasy+ur.khan',
    textLanguage: 'ur',
    textEdition: 'ur.jawadi',
    showTranslationText: true,
    showUrduText: true,
  });
}
