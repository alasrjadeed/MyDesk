/**
 * Free, key-less Quran text and voice sources used by MyDesk.
 *
 * Text:
 *  - api.alquran.cloud/v1 (50+ translation editions)
 *  - api.quran.com/api/v4 (Tagalog / Filipino by Dar Al-Salam Center, extra Bengali)
 * Voice:
 *  - cdn.islamic.network via api.alquran.cloud (verse-by-verse Arabic + spoken translations)
 *  - everyayah.com (Saad Al-Ghamdi verse-by-verse Arabic)
 *  - cdn.mp3quran.net (Bengali spoken translation, verse-by-verse)
 *  - d.quranenc.com (Filipino/Tagalog and Chinese spoken translations, verse-by-verse)
 *  - archive.org (surah-by-surah spoken translation of the meanings)
 */

export type TextSource = 'alquran' | 'qurancom';

export interface TranslationEdition {
  id: string;
  label: string;
  source: TextSource;
  editionId?: string;
  resourceId?: number;
}

export interface TranslationLanguage {
  id: string;
  label: string;
  native?: string;
  defaultEdition: string;
  editions: TranslationEdition[];
  rtl?: boolean;
}

const aq = (id: string, label: string): TranslationEdition => ({
  id,
  label,
  source: 'alquran',
  editionId: id,
});

const qc = (resourceId: number, id: string, label: string): TranslationEdition => ({
  id,
  label,
  source: 'qurancom',
  resourceId,
});

export const TRANSLATION_LANGUAGES: TranslationLanguage[] = [
  {
    id: 'en',
    label: 'English',
    defaultEdition: 'en.sahih',
    editions: [
      aq('en.sahih', 'Sahih International'),
      aq('en.pickthall', 'Pickthall'),
      aq('en.yusufali', 'Yusuf Ali'),
      aq('en.asad', 'Muhammad Asad'),
      aq('en.hilali', 'Hilali & Khan'),
      aq('en.ahmedraza', 'Ahmed Raza Khan'),
      aq('en.maududi', 'Maududi'),
      aq('en.itani', "Clear Qur'an (Talal Itani)"),
    ],
  },
  {
    id: 'ur',
    label: 'Urdu',
    native: 'اردو',
    rtl: true,
    defaultEdition: 'ur.jawadi',
    editions: [
      aq('ur.jawadi', 'Jawadi'),
      aq('ur.qadri', 'Qadri'),
      aq('ur.ahmedali', 'Ahmed Ali'),
      aq('ur.jalandhry', 'Fateh Muhammad Jalandhry'),
      aq('ur.kanzuliman', 'Kanzul Iman'),
    ],
  },
  {
    id: 'bn',
    label: 'Bengali',
    native: 'বাংলা',
    defaultEdition: 'bn.bengali',
    editions: [
      aq('bn.bengali', 'Muhiuddin Khan'),
      aq('bn.hoque', 'Zohurul Hoque'),
      qc(161, 'qurancom.bn.taisirul', 'Taisirul Quran'),
      qc(213, 'qurancom.bn.zakaria', 'Dr. Abu Bakr Muhammad Zakaria'),
    ],
  },
  {
    id: 'fil',
    label: 'Filipino (Tagalog)',
    native: 'Filipino',
    defaultEdition: 'qurancom.fil.daralsalam',
    editions: [qc(211, 'qurancom.fil.daralsalam', 'Dar Al-Salam Center')],
  },
  {
    id: 'zh',
    label: 'Chinese',
    native: '中文',
    defaultEdition: 'zh.jian',
    editions: [
      aq('zh.jian', 'Ma Jian (Simplified, 1981)'),
      aq('zh.majian', 'Ma Jian (Traditional)'),
      aq('zh.mazhonggang', 'Ma Zhong Gang'),
      qc(56, 'qurancom.zh.ma.jain', 'Ma Jian (Quran.com)'),
    ],
  },
  {
    id: 'ar',
    label: 'Arabic (Tafsir)',
    native: 'العربية',
    rtl: true,
    defaultEdition: 'ar.muyassar',
    editions: [
      aq('ar.muyassar', 'Al-Muyassar (King Fahad Complex)'),
      aq('quran-simple', 'Simple Arabic'),
    ],
  },
  { id: 'fr', label: 'French', defaultEdition: 'fr.hamidullah', editions: [aq('fr.hamidullah', 'Hamidullah')] },
  { id: 'es', label: 'Spanish', defaultEdition: 'es.cortes', editions: [aq('es.cortes', 'Julio Cortés'), aq('es.garcia', 'Isa García')] },
  { id: 'de', label: 'German', defaultEdition: 'de.bubenheim', editions: [aq('de.bubenheim', 'Bubenheim & Elyas'), aq('de.khoury', 'Khoury')] },
  { id: 'tr', label: 'Turkish', defaultEdition: 'tr.diyanet', editions: [aq('tr.diyanet', 'Diyanet'), aq('tr.ates', 'Süleyman Ateş')] },
  { id: 'id', label: 'Indonesian', native: 'Bahasa Indonesia', defaultEdition: 'id.indonesian', editions: [aq('id.indonesian', 'Bahasa Indonesia'), aq('id.muntakhab', 'Quraish Shihab')] },
  { id: 'ms', label: 'Malay', native: 'Bahasa Melayu', defaultEdition: 'ms.basmeih', editions: [aq('ms.basmeih', 'Abdullah Muhammad Basmeih')] },
  { id: 'fa', label: 'Persian', native: 'فارسی', rtl: true, defaultEdition: 'fa.fooladvand', editions: [aq('fa.fooladvand', 'Fooladvand'), aq('fa.makarem', 'Makarem Shirazi')] },
  { id: 'ru', label: 'Russian', defaultEdition: 'ru.kuliev', editions: [aq('ru.kuliev', 'Elmir Kuliev'), aq('ru.osmanov', 'Osmanov')] },
  { id: 'hi', label: 'Hindi', native: 'हिन्दी', defaultEdition: 'hi.hindi', editions: [aq('hi.hindi', 'Suhel Farooq Khan & Saifur Rahman Nadwi')] },
  { id: 'ml', label: 'Malayalam', defaultEdition: 'ml.abdulhameed', editions: [aq('ml.abdulhameed', 'Cheriyamundam Abdul Hameed')] },
  { id: 'ta', label: 'Tamil', defaultEdition: 'ta.tamil', editions: [aq('ta.tamil', 'Jan Turst Foundation')] },
  { id: 'sw', label: 'Swahili', defaultEdition: 'sw.barwani', editions: [aq('sw.barwani', 'Ali Muhsin Al-Barwani')] },
  { id: 'so', label: 'Somali', defaultEdition: 'so.abduh', editions: [aq('so.abduh', 'Mahmud Muhammad Abduh')] },
  { id: 'ha', label: 'Hausa', defaultEdition: 'ha.gumi', editions: [aq('ha.gumi', 'Abubakar Mahmoud Gumi')] },
  { id: 'nl', label: 'Dutch', defaultEdition: 'nl.leemhuis', editions: [aq('nl.leemhuis', 'Leemhuis'), aq('nl.keyzer', 'Keyzer')] },
  { id: 'it', label: 'Italian', defaultEdition: 'it.piccardo', editions: [aq('it.piccardo', 'Hamza Roberto Piccardo')] },
  { id: 'pt', label: 'Portuguese', defaultEdition: 'pt.elhayek', editions: [aq('pt.elhayek', 'Samir El-Hayek')] },
  { id: 'pl', label: 'Polish', defaultEdition: 'pl.bielawskiego', editions: [aq('pl.bielawskiego', 'Józefa Bielawskiego')] },
  { id: 'bs', label: 'Bosnian', defaultEdition: 'bs.korkut', editions: [aq('bs.korkut', 'Besim Korkut'), aq('bs.mlivo', 'Mustafa Mlivo')] },
  { id: 'sq', label: 'Albanian', defaultEdition: 'sq.nahi', editions: [aq('sq.nahi', 'Hasan Efendi Nahi'), aq('sq.ahmeti', 'Sherif Ahmeti')] },
  { id: 'ja', label: 'Japanese', defaultEdition: 'ja.japanese', editions: [aq('ja.japanese', 'Japanese Translation')] },
  { id: 'ko', label: 'Korean', defaultEdition: 'ko.korean', editions: [aq('ko.korean', 'Korean Translation')] },
  { id: 'th', label: 'Thai', defaultEdition: 'th.thai', editions: [aq('th.thai', 'King Fahad Quran Complex')] },
  { id: 'kk', label: 'Kazakh', defaultEdition: 'kk.khalifahaltai', editions: [aq('kk.khalifahaltai', 'Khalifah Altai')] },
  { id: 'uz', label: 'Uzbek', defaultEdition: 'uz.sodik', editions: [aq('uz.sodik', 'Muhammad Sodik Muhammad Yusuf')] },
  { id: 'my', label: 'Burmese', defaultEdition: 'my.ghazi', editions: [aq('my.ghazi', 'Ghazi Muhammed Hashim')] },
  { id: 'sd', label: 'Sindhi', native: 'سنڌي', rtl: true, defaultEdition: 'sd.amroti', editions: [aq('sd.amroti', 'Taj Mehmood Amroti')] },
  { id: 'ps', label: 'Pashto', native: 'پښتو', rtl: true, defaultEdition: 'ps.abdulwali', editions: [aq('ps.abdulwali', 'Abdul Wali')] },
  { id: 'si', label: 'Sinhala', defaultEdition: 'si.naseemismail', editions: [aq('si.naseemismail', 'Naseem Ismail')] },
  { id: 'am', label: 'Amharic', defaultEdition: 'am.sadiq', editions: [aq('am.sadiq', 'Sadiq & Sani Habib')] },
  { id: 'az', label: 'Azerbaijani', defaultEdition: 'az.mammadaliyev', editions: [aq('az.mammadaliyev', 'Mammadaliyev & Bunyadov')] },
  { id: 'bg', label: 'Bulgarian', defaultEdition: 'bg.theophanov', editions: [aq('bg.theophanov', 'Tzvetan Theophanov')] },
  { id: 'cs', label: 'Czech', defaultEdition: 'cs.hrbek', editions: [aq('cs.hrbek', 'I. Hrbek')] },
  { id: 'sv', label: 'Swedish', defaultEdition: 'sv.bernstrom', editions: [aq('sv.bernstrom', 'Knut Bernström')] },
  { id: 'no', label: 'Norwegian', defaultEdition: 'no.berg', editions: [aq('no.berg', 'Einar Berg')] },
];

export type VoiceKind = 'arabic' | 'verse' | 'surah';

export interface VoiceOption {
  id: string;
  label: string;
  language: string;
  kind: VoiceKind;
  /** alquran.cloud audio edition identifier (verse-by-verse). */
  editionId?: string;
  /** CDN bitrate folder for this edition (matches alquran.cloud CDN). */
  bitrate?: 192 | 128 | 64 | 48 | 40 | 32;
  /** everyayah.com folder name (verse-by-verse). */
  everyAyahFolder?: string;
  /** archive.org item id (surah-by-surah spoken translation). */
  archiveId?: string;
  /**
   * Direct verse-by-verse MP3 URL template for free CDNs outside
   * alquran.cloud. `{surah}` and `{ayah}` are replaced with 3-digit
   * zero-padded numbers (e.g. 002 and 255).
   */
  verseUrlTemplate?: string;
  maxSurah?: number;
  /** Optional human/source note shown in UI. */
  note?: string;
}

export const VOICE_OPTIONS: VoiceOption[] = [
  // Verified Arabic verse-by-verse recitations (authentic human reciters, free/public CDNs)
  { id: 'ar.alafasy', label: 'Mishary Rashid Al-Afasy', language: 'ar', kind: 'arabic', editionId: 'ar.alafasy', bitrate: 128 },
  { id: 'every.ghamadi', label: 'Saad Al-Ghamdi', language: 'ar', kind: 'arabic', everyAyahFolder: 'Ghamadi_40kbps' },
  { id: 'ar.abdurrahmaansudais', label: 'Abdur-Rahman As-Sudais', language: 'ar', kind: 'arabic', editionId: 'ar.abdurrahmaansudais', bitrate: 192 },
  { id: 'ar.husary', label: 'Mahmoud Khalil Al-Husary', language: 'ar', kind: 'arabic', editionId: 'ar.husary', bitrate: 128 },
  { id: 'ar.mahermuaiqly', label: 'Maher Al-Muaiqly', language: 'ar', kind: 'arabic', editionId: 'ar.mahermuaiqly', bitrate: 128 },
  { id: 'ar.saoodshuraym', label: 'Saud Al-Shuraim', language: 'ar', kind: 'arabic', editionId: 'ar.saoodshuraym', bitrate: 64 },

  // Verified human spoken translations (verse-by-verse). Only sources with clear narrator identity are included.
  // Languages without a verified human spoken-translation source use Arabic-only audio + translation text.
  { id: 'en.walk', label: 'English — Ibrahim Walk (translation voice)', language: 'en', kind: 'verse', editionId: 'en.walk', bitrate: 192, note: 'Spoken English translation' },
  { id: 'ur.khan', label: 'Urdu — Shamshad Ali Khan (translation voice)', language: 'ur', kind: 'verse', editionId: 'ur.khan', bitrate: 64, note: 'Spoken Urdu translation' },
  { id: 'fr.leclerc', label: 'French — Youssouf Leclerc (translation voice)', language: 'fr', kind: 'verse', editionId: 'fr.leclerc', bitrate: 128, note: 'Spoken French translation' },
  { id: 'ru.kuliev-audio', label: 'Russian — Elmir Kuliev (translation voice)', language: 'ru', kind: 'verse', editionId: 'ru.kuliev-audio', bitrate: 128, note: 'Spoken Russian translation' },
  { id: 'fa.hedayatfarfooladvand', label: 'Persian — Hedayatfar / Fooladvand (translation voice)', language: 'fa', kind: 'verse', editionId: 'fa.hedayatfarfooladvand', bitrate: 40, note: 'Spoken Persian translation' },
  { id: 'uz.sodik-audio', label: 'Uzbek — Muhammad Sodik Muhammad Yusuf (translation voice)', language: 'uz', kind: 'verse', editionId: 'uz.sodik-audio', bitrate: 128, note: 'Spoken Uzbek translation' },
  { id: 'kk.khalifahaltai-audio', label: 'Kazakh — Khalifah Altai (translation voice)', language: 'kk', kind: 'verse', editionId: 'kk.khalifahaltai-audio', bitrate: 128, note: 'Spoken Kazakh translation' },

  // Bengali / Filipino / Chinese spoken translations (verse-by-verse, free, no key).
  // Bengali: MP3Quran spoken-translation CDN (complete, all 114 surahs).
  // Filipino & Chinese: QuranEnc audio translations (Rowwad / Muhammad Suleiman).
  {
    id: 'bn.mp3quran',
    label: 'Bengali — MP3Quran (translation voice)',
    language: 'bn',
    kind: 'verse',
    verseUrlTemplate: 'https://cdn.mp3quran.net/translation/bn/{surah}/{surah}-{ayah}.mp3',
    note: 'Spoken Bengali translation',
  },
  {
    id: 'fil.quranenc',
    label: 'Filipino — Rowwad Translation Center (translation voice)',
    language: 'fil',
    kind: 'verse',
    verseUrlTemplate: 'https://d.quranenc.com/data/audio/tagalog_rwwad/{surah}{ayah}.mp3',
    note: 'Spoken Filipino (Tagalog) translation',
  },
  {
    id: 'zh.quranenc',
    label: 'Chinese — Muhammad Suleiman (translation voice)',
    language: 'zh',
    kind: 'verse',
    verseUrlTemplate: 'https://d.quranenc.com/data/audio/chinese_suliman/{surah}{ayah}.mp3',
    note: 'Spoken Chinese translation',
  },
];

export interface VoicePair {
  id: string;
  label: string;
  lang: string;
  tracks: string[];
}

const arabicVoiceIds = VOICE_OPTIONS.filter((v) => v.kind === 'arabic').map((v) => v.id);
const translationVoiceIds = VOICE_OPTIONS.filter((v) => v.kind !== 'arabic');

export const VOICE_PAIRS: VoicePair[] = [
  {
    id: 'ar-alafasy-only',
    label: 'Arabic Only — Mishary Rashid Al-Afasy',
    lang: 'en',
    tracks: ['ar.alafasy'],
  },
  ...translationVoiceIds.flatMap((v): VoicePair[] => {
    return [
      {
        id: `ar.alafasy+${v.id}`,
        label: `Arabic (Mishary Al-Afasy) + ${v.label}`,
        lang: v.language,
        tracks: ['ar.alafasy', v.id],
      },
    ];
  }),
  ...arabicVoiceIds
    .filter((id) => id !== 'ar.alafasy')
    .map((id): VoicePair => ({
      id: id,
      label: `Arabic Only — ${getVoice(id)?.label ?? id}`,
      lang: 'en',
      tracks: [id],
    })),
];

export const DEFAULT_VOICE_PAIR_ID = 'ar.alafasy+en.walk';
export const DEFAULT_ARABIC_VOICE_ID = 'ar.alafasy';
export const DEFAULT_TRANSLATION_VOICE_ID = 'en.walk';

export function getArabicVoices(): VoiceOption[] {
  return VOICE_OPTIONS.filter((v) => v.kind === 'arabic');
}

export function getTranslationVoices(): VoiceOption[] {
  return VOICE_OPTIONS.filter((v) => v.kind !== 'arabic');
}

export function getSpokenVoicesForLanguage(langId: string): VoiceOption[] {
  return getTranslationVoices().filter((v) => v.language === langId);
}

/** Best spoken translation voice for a language, preferring verse-by-verse audio. */
export function getPreferredVoiceForLanguage(langId: string): VoiceOption | undefined {
  const options = getSpokenVoicesForLanguage(langId);
  return options.find((v) => v.kind === 'verse') ?? options[0];
}

/** Build the ordered playback tracks: Arabic first, then translation if enabled & available. */
export function buildPlaybackTracks(
  arabicVoiceId: string,
  translationVoiceId: string,
  withTranslation: boolean
): string[] {
  const arabic = getVoice(arabicVoiceId)?.kind === 'arabic'
    ? arabicVoiceId
    : DEFAULT_ARABIC_VOICE_ID;
  const translation = getVoice(translationVoiceId);
  if (withTranslation && translation && translation.kind !== 'arabic') {
    return [arabic, translation.id];
  }
  return [arabic];
}

export function getVoice(id: string): VoiceOption | undefined {
  return VOICE_OPTIONS.find((v) => v.id === id);
}

export function getVoicePair(id: string): VoicePair {
  return VOICE_PAIRS.find((p) => p.id === id) ?? VOICE_PAIRS[0];
}

export function getTextLanguage(id: string): TranslationLanguage {
  return (
    TRANSLATION_LANGUAGES.find((l) => l.id === id) ??
    TRANSLATION_LANGUAGES[0]
  );
}

export function getTextEdition(editionId: string): TranslationEdition {
  for (const lang of TRANSLATION_LANGUAGES) {
    const found = lang.editions.find((e) => e.id === editionId);
    if (found) return found;
  }
  return getTextLanguage('en').editions[0];
}

/** Verse-by-verse audio URL built from ayah coordinates. */
export function buildVerseAudioUrl(
  voice: VoiceOption,
  surahNumber: number,
  numberInSurah: number,
  globalAyahNum: number
): string {
  if (voice.everyAyahFolder) {
    // everyayah.com uses SSSAAA (3-digit Surah + 3-digit Ayah in Surah)
    return `https://everyayah.com/data/${voice.everyAyahFolder}/${String(surahNumber).padStart(3, '0')}${String(numberInSurah).padStart(3, '0')}.mp3`;
  }
  if (voice.editionId) {
    // cdn.islamic.network uses the global ayah number (1..6236). Use the edition's verified bitrate.
    const bitrate = voice.bitrate ?? 128;
    return `https://cdn.islamic.network/quran/audio/${bitrate}/${voice.editionId}/${globalAyahNum}.mp3`;
  }
  if (voice.verseUrlTemplate) {
    return voice.verseUrlTemplate
      .replaceAll('{surah}', String(surahNumber).padStart(3, '0'))
      .replaceAll('{ayah}', String(numberInSurah).padStart(3, '0'));
  }
  return '';
}

/** Surah-level spoken translation MP3 from archive.org (eTilawa collection). */
export function buildSurahSpokenAudioUrl(voice: VoiceOption, surahNumber: number): string {
  if (!voice.archiveId) return '';
  if (voice.maxSurah && surahNumber > voice.maxSurah) return '';
  return `https://archive.org/download/${voice.archiveId}/${String(surahNumber).padStart(3, '0')}.mp3`;
}

/** All alquran.cloud audio edition IDs needed for a voice pair / catalog. */
export function getRequiredAudioEditions(): string[] {
  return VOICE_OPTIONS.filter((v) => v.editionId).map((v) => v.editionId as string);
}

/** All alquran.cloud text edition IDs used by the language catalog. */
export function getRequiredTextEditions(): string[] {
  return TRANSLATION_LANGUAGES.flatMap((l) =>
    l.editions.filter((e) => e.source === 'alquran' && e.editionId).map((e) => e.editionId as string)
  );
}
