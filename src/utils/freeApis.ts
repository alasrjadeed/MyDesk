import type {
  AppLanguage,
  AsrSchool,
  LocationConfig,
  PrayerMethod,
  UrduTranslationId,
} from '../types';
import type { PrayerSchedule } from './prayer';
import {
  VOICE_OPTIONS,
  buildSurahSpokenAudioUrl,
  buildVerseAudioUrl,
  getRequiredAudioEditions,
  getTextEdition,
} from './quranLanguages';

export const URDU_TRANSLATIONS: {
  id: UrduTranslationId;
  label: string;
  urduName: string;
}[] = [
  { id: 'ur.jawadi', label: 'Allama Zeeshan Haider Jawadi', urduName: 'علامہ ذیشان حیدر جوادی' },
  { id: 'ur.najafi', label: 'Allama Muhammad Hussain Najafi', urduName: 'علامہ محمد حسین نجفی' },
  { id: 'ur.jalandhry', label: 'Fateh Muhammad Jalandhry', urduName: 'فتح محمد جالندہری' },
  { id: 'ur.ahmedali', label: 'Ahmed Ali', urduName: 'احمد علی' },
  { id: 'ur.kanzuliman', label: 'Ahmed Raza Khan (Kanzul Iman)', urduName: 'احمد رضا خان' },
  { id: 'ur.qadri', label: 'Dr. Tahir-ul-Qadri', urduName: 'طاہر القادری' },
  { id: 'ur.maududi', label: 'Syed Abul A’la Maududi', urduName: 'ابوالاعلیٰ مودودی' },
  { id: 'ur.junagarhi', label: 'Muhammad Junagarhi', urduName: 'محمد جوناگڑھی' },
];

export interface LiveAyahEditions {
  reference: string;
  urduEdition: UrduTranslationId;
  arabic: string;
  english: string;
  urdu: string;
  fetchedAt: number;
}

const AYAH_CACHE_PREFIX = 'arooj_ayah_v2_';
const PRAYER_CACHE_PREFIX = 'arooj_prayer_v1_';
const SURAH_CACHE_PREFIX = 'arooj_surah_v1_';

async function fetchWithTimeout(url: string, timeoutMs = 10000): Promise<Response> {
  const controller = new AbortController();
  const id = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    window.clearTimeout(id);
  }
}

const ALADHAN_METHOD_IDS: Record<PrayerMethod, number> = {
  Jafari: 0,
  Karachi: 1,
  ISNA: 2,
  MWL: 3,
  UmmAlQura: 4,
  Egyptian: 5,
};

function normalizeReference(ref: string): string {
  // Handle ranges like "94:5–6" by requesting the first verse
  return ref.split(/[–-]/)[0]?.trim() || '2:183';
}

/**
 * Fetches Arabic Uthmani + English (Sahih) + selected Urdu translation from Al-Quran Cloud (free, no key).
 */
export async function fetchLiveAyah(
  reference: string,
  urduEdition: UrduTranslationId = 'ur.jawadi'
): Promise<LiveAyahEditions | null> {
  const normalized = normalizeReference(reference);
  const cacheKey = `${AYAH_CACHE_PREFIX}${urduEdition}_${normalized}`;

  try {
    const cached = window.localStorage.getItem(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached) as LiveAyahEditions;
      if (parsed?.arabic && parsed?.urdu && parsed?.english) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage read errors
  }

  try {
    const url = `https://api.alquran.cloud/v1/ayah/${encodeURIComponent(
      normalized
    )}/editions/quran-uthmani,en.sahih,${urduEdition}`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) return null;
    const json = await res.json();
    const list = Array.isArray(json?.data) ? json.data : [];
    const arItem = list.find((d: { edition?: { identifier?: string } }) =>
      d?.edition?.identifier?.includes('quran-uthmani')
    );
    const enItem = list.find((d: { edition?: { identifier?: string } }) =>
      d?.edition?.identifier?.includes('en.sahih')
    );
    const urItem = list.find((d: { edition?: { identifier?: string } }) =>
      d?.edition?.identifier?.includes(urduEdition)
    );

    if (!arItem?.text && !enItem?.text && !urItem?.text) return null;

    const payload: LiveAyahEditions = {
      reference: normalized,
      urduEdition,
      arabic: String(arItem?.text ?? ''),
      english: String(enItem?.text ?? ''),
      urdu: String(urItem?.text ?? ''),
      fetchedAt: Date.now(),
    };

    try {
      window.localStorage.setItem(cacheKey, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
    return payload;
  } catch {
    return null;
  }
}

function parseAlAdhanTime(baseDate: Date, hhmm: string): Date {
  const match = /^(\d{1,2}):(\d{2})/.exec(String(hhmm ?? '').trim());
  const d = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate(),
    0,
    0,
    0,
    0
  );
  if (!match) return d;
  d.setHours(Number(match[1]), Number(match[2]), 0, 0);
  return d;
}

export interface LivePrayerResult {
  schedule: PrayerSchedule;
  hijriLabel?: string;
  source: 'aladhan';
}

/**
 * Fetches authoritative prayer timings from AlAdhan API (free, no key).
 */
export async function fetchLivePrayerTimes(
  date: Date,
  location: LocationConfig,
  method: PrayerMethod,
  asrSchool: AsrSchool
): Promise<LivePrayerResult | null> {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  const dateParam = `${dd}-${mm}-${yyyy}`;
  const methodId = ALADHAN_METHOD_IDS[method] ?? 3;
  const schoolId = asrSchool === 'Hanafi' ? 1 : 0;

  const cacheKey = `${PRAYER_CACHE_PREFIX}${dateParam}_${location.lat.toFixed(
    2
  )}_${location.lon.toFixed(2)}_${methodId}_${schoolId}`;

  try {
    const cachedRaw = window.localStorage.getItem(cacheKey);
    if (cachedRaw) {
      const c = JSON.parse(cachedRaw) as {
        timings: Record<string, string>;
        hijriLabel?: string;
      };
      if (c?.timings?.Fajr && c?.timings?.Maghrib) {
        return {
          schedule: {
            fajr: parseAlAdhanTime(date, c.timings.Fajr),
            sunrise: parseAlAdhanTime(date, c.timings.Sunrise),
            dhuhr: parseAlAdhanTime(date, c.timings.Dhuhr),
            asr: parseAlAdhanTime(date, c.timings.Asr),
            maghrib: parseAlAdhanTime(date, c.timings.Maghrib),
            isha: parseAlAdhanTime(date, c.timings.Isha),
          },
          hijriLabel: c.hijriLabel,
          source: 'aladhan',
        };
      }
    }
  } catch {
    // Ignore storage issues
  }

  try {
    const url =
      `https://api.aladhan.com/v1/timings/${dateParam}` +
      `?latitude=${encodeURIComponent(String(location.lat))}` +
      `&longitude=${encodeURIComponent(String(location.lon))}` +
      `&method=${methodId}&school=${schoolId}`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) return null;
    const json = await res.json();
    const timings = json?.data?.timings;
    if (!timings?.Fajr || !timings?.Maghrib) return null;

    const hijri = json?.data?.date?.hijri;
    const hijriLabel =
      hijri?.day && hijri?.month?.en && hijri?.year
        ? `${hijri.day} ${hijri.month.en} ${hijri.year} هـ`
        : undefined;

    try {
      window.localStorage.setItem(cacheKey, JSON.stringify({ timings, hijriLabel }));
    } catch {
      // Ignore quota issues
    }

    return {
      schedule: {
        fajr: parseAlAdhanTime(date, timings.Fajr),
        sunrise: parseAlAdhanTime(date, timings.Sunrise),
        dhuhr: parseAlAdhanTime(date, timings.Dhuhr),
        asr: parseAlAdhanTime(date, timings.Asr),
        maghrib: parseAlAdhanTime(date, timings.Maghrib),
        isha: parseAlAdhanTime(date, timings.Isha),
      },
      hijriLabel,
      source: 'aladhan',
    };
  } catch {
    return null;
  }
}

/**
 * Resolves city and country name from GPS coordinates via BigDataCloud (free, no key, CORS).
 */
export async function reverseGeocodeCity(
  lat: number,
  lon: number,
  language: AppLanguage
): Promise<{ city: string; country: string } | null> {
  try {
    const url =
      `https://api.bigdatacloud.net/data/reverse-geocode-client` +
      `?latitude=${encodeURIComponent(String(lat))}` +
      `&longitude=${encodeURIComponent(String(lon))}` +
      `&localityLanguage=${encodeURIComponent(language)}`;
    const res = await fetchWithTimeout(url, 7000);
    if (!res.ok) return null;
    const data = await res.json();
    const city = String(
      data?.city || data?.locality || data?.principalSubdivision || ''
    ).trim();
    const country = String(data?.countryName || '').trim();
    if (!city && !country) return null;
    return {
      city: city || country,
      country: country || '',
    };
  } catch {
    return null;
  }
}

export interface SurahMeta {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  numberOfAyahs: number;
  revelationType: string;
}

export interface QuranAyahItem {
  number: number; // global 1..6236
  numberInSurah: number;
  arabic: string;
  english: string;
  urdu: string;
  /** Text of the currently selected translation edition. */
  translationText: string;
  /** Verse-by-verse audio URL per voice ID (see quranLanguages.ts). */
  audioTracks: Record<string, string>;
  audioAr: string;
  audioArAlt?: string;
  audioUr: string;
  audioUrAlt?: string;
  audioEn: string;
  audioEnAlt?: string;
}

export interface SurahBundle {
  meta: SurahMeta;
  ayahs: QuranAyahItem[];
  /** Surah-level spoken translation MP3 per voice ID (e.g. Bengali / Filipino). */
  spokenSurahAudio: Record<string, string>;
}

const SURAH_LIST_KEY = 'arooj_surah_list_v1';

/**
 * Fetches all 114 Surahs metadata from Al-Quran Cloud (free, no key, cached locally).
 */
export async function fetchSurahList(): Promise<SurahMeta[]> {
  try {
    const cached = window.localStorage.getItem(SURAH_LIST_KEY);
    if (cached) {
      const parsed = JSON.parse(cached) as SurahMeta[];
      if (Array.isArray(parsed) && parsed.length === 114) return parsed;
    }
  } catch {
    // Ignore storage issues
  }

  const res = await fetchWithTimeout('https://api.alquran.cloud/v1/surah');
  if (!res.ok) throw new Error('Could not load Surah list');
  const json = await res.json();
  const data = Array.isArray(json?.data) ? json.data : [];
  const list: SurahMeta[] = data.map((s: Record<string, unknown>) => ({
    number: Number(s.number),
    name: String(s.name ?? ''),
    englishName: String(s.englishName ?? ''),
    englishNameTranslation: String(s.englishNameTranslation ?? ''),
    numberOfAyahs: Number(s.numberOfAyahs ?? 0),
    revelationType: String(s.revelationType ?? ''),
  }));

  try {
    window.localStorage.setItem(SURAH_LIST_KEY, JSON.stringify(list));
  } catch {
    // Ignore quota issues
  }
  return list;
}

interface RawAyahNode {
  number?: number;
  numberInSurah?: number;
  text?: string;
  audio?: string;
  audioSecondary?: string[];
}

interface RawEditionNode {
  edition?: { identifier?: string };
  number?: number;
  name?: string;
  englishName?: string;
  englishNameTranslation?: string;
  numberOfAyahs?: number;
  revelationType?: string;
  ayahs?: RawAyahNode[];
}

/**
 * Fetches a full Surah with Arabic Uthmani, the selected translation text (any supported
 * language), and verse-by-verse / surah-by-surah audio URLs for all free voice options.
 */
export async function fetchSurahWithAudio(
  surahNumber: number,
  textEditionId: string = 'en.sahih'
): Promise<SurahBundle> {
  const selectedEdition = getTextEdition(textEditionId);
  const cacheKey = `${SURAH_CACHE_PREFIX}${surahNumber}_${selectedEdition.id}`;
  try {
    const cached = window.localStorage.getItem(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached) as SurahBundle;
      if (
        parsed?.meta &&
        Array.isArray(parsed?.ayahs) &&
        parsed.ayahs.length > 0 &&
        parsed.spokenSurahAudio
      ) {
        // Backfill audio URLs for voices added after this surah was cached offline.
        for (const ayah of parsed.ayahs) {
          if (!ayah.audioTracks) ayah.audioTracks = {};
          for (const voice of VOICE_OPTIONS) {
            if (voice.kind === 'surah') continue;
            if (!ayah.audioTracks[voice.id]) {
              ayah.audioTracks[voice.id] = buildVerseAudioUrl(
                voice,
                surahNumber,
                ayah.numberInSurah,
                ayah.number
              );
            }
          }
        }
        return parsed;
      }
    }
  } catch {
    // Ignore storage read issues
  }

  const editionIds = Array.from(
    new Set([
      'quran-uthmani',
      'en.sahih',
      'ur.jawadi',
      ...(selectedEdition.source === 'alquran' && selectedEdition.editionId
        ? [selectedEdition.editionId]
        : []),
      ...getRequiredAudioEditions(),
    ])
  );
  const url = `https://api.alquran.cloud/v1/surah/${surahNumber}/editions/${editionIds.join(',')}`;
  const res = await fetchWithTimeout(url, 20000);
  if (!res.ok) throw new Error('Could not load Surah audio');
  const json = await res.json();
  const list: RawEditionNode[] = Array.isArray(json?.data) ? json.data : [];

  const findEd = (id: string) =>
    list.find((d) => d?.edition?.identifier?.includes(id));

  const arText = findEd('quran-uthmani');
  const enText = findEd('en.sahih');
  const urText = findEd('ur.jawadi');
  const selectedText =
    selectedEdition.source === 'alquran' && selectedEdition.editionId
      ? findEd(selectedEdition.editionId) ?? enText
      : null;

  if (!arText?.ayahs?.length) {
    throw new Error('Surah verses unavailable');
  }

  // Quran.com fallback for languages/translations not on Al-Quran Cloud (e.g. Filipino/Tagalog)
  let quranComTexts: string[] | null = null;
  if (selectedEdition.source === 'qurancom' && selectedEdition.resourceId) {
    try {
      const qcUrl = `https://api.quran.com/api/v4/quran/translations/${selectedEdition.resourceId}?chapter_number=${surahNumber}`;
      const qcRes = await fetchWithTimeout(qcUrl, 12000);
      if (qcRes.ok) {
        const qcJson = await qcRes.json();
        const rows = Array.isArray(qcJson?.translations) ? qcJson.translations : [];
        if (rows.length === arText.ayahs.length) {
          quranComTexts = rows.map((r: { text?: unknown }) =>
            String(typeof r.text === 'string' ? r.text.replace(/<[^>]+>/g, '') : '')
          );
        }
      }
    } catch {
      // Fall back to English if Quran.com is unreachable
    }
  }

  const ayahs: QuranAyahItem[] = arText.ayahs.map((a, idx) => {
    const globalNum = Number(a.number ?? 1);
    const numberInSurah = Number(a.numberInSurah ?? idx + 1);
    const audioTracks: Record<string, string> = {};
    for (const voice of VOICE_OPTIONS) {
      if (voice.kind === 'surah') continue;
      const node = voice.editionId
        ? findEd(voice.editionId)?.ayahs?.[idx]
        : undefined;
      audioTracks[voice.id] =
        node?.audio || buildVerseAudioUrl(voice, surahNumber, numberInSurah, globalNum);
    }
    const primary = findEd('ar.alafasy')?.ayahs?.[idx];
    const urNode = findEd('ur.khan')?.ayahs?.[idx];
    const enNode = findEd('en.walk')?.ayahs?.[idx];
    const translationText =
      quranComTexts?.[idx] ??
      selectedText?.ayahs?.[idx]?.text ??
      enText?.ayahs?.[idx]?.text ??
      '';

    return {
      number: globalNum,
      numberInSurah,
      arabic: String(a.text ?? ''),
      english: String(enText?.ayahs?.[idx]?.text ?? ''),
      urdu: String(urText?.ayahs?.[idx]?.text ?? ''),
      translationText,
      audioTracks,
      audioAr:
        primary?.audio ||
        `https://cdn.islamic.network/quran/audio/128/ar.alafasy/${globalNum}.mp3`,
      audioArAlt: primary?.audioSecondary?.[0],
      audioUr:
        urNode?.audio ||
        `https://cdn.islamic.network/quran/audio/64/ur.khan/${globalNum}.mp3`,
      audioUrAlt: urNode?.audioSecondary?.[0],
      audioEn:
        enNode?.audio ||
        `https://cdn.islamic.network/quran/audio/192/en.walk/${globalNum}.mp3`,
      audioEnAlt: enNode?.audioSecondary?.[0],
    };
  });

  const spokenSurahAudio: Record<string, string> = {};
  for (const voice of VOICE_OPTIONS) {
    if (voice.kind !== 'surah') continue;
    const audioUrl = buildSurahSpokenAudioUrl(voice, surahNumber);
    if (audioUrl) spokenSurahAudio[voice.id] = audioUrl;
  }

  const result: SurahBundle = {
    meta: {
      number: Number(arText.number ?? surahNumber),
      name: String(arText.name ?? ''),
      englishName: String(arText.englishName ?? `Surah ${surahNumber}`),
      englishNameTranslation: String(arText.englishNameTranslation ?? ''),
      numberOfAyahs: Number(arText.numberOfAyahs ?? ayahs.length),
      revelationType: String(arText.revelationType ?? ''),
    },
    ayahs,
    spokenSurahAudio,
  };

  // Cache for offline reading; evict older cached Surahs if quota is tight
  try {
    window.localStorage.setItem(cacheKey, JSON.stringify(result));
  } catch {
    try {
      const keys = Object.keys(window.localStorage).filter((k) =>
        k.startsWith(SURAH_CACHE_PREFIX)
      );
      for (const oldKey of keys.slice(0, 3)) {
        window.localStorage.removeItem(oldKey);
      }
      window.localStorage.setItem(cacheKey, JSON.stringify(result));
    } catch {
      // Ignore if still over quota
    }
  }

  return result;
}

export interface AyahAudioUrls {
  arabic: string;
  urdu: string;
  english: string;
}

/**
 * Fetches Arabic, Urdu, and English spoken MP3 URLs for a single Ayah reference (e.g. "2:183").
 */
export async function fetchAyahAudioUrls(reference: string): Promise<AyahAudioUrls | null> {
  const normalized = normalizeReference(reference);
  try {
    const url = `https://api.alquran.cloud/v1/ayah/${encodeURIComponent(
      normalized
    )}/editions/ar.alafasy,ur.khan,en.walk`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) return null;
    const json = await res.json();
    const list: Array<{
      edition?: { identifier?: string };
      audio?: string;
      number?: number;
    }> = Array.isArray(json?.data) ? json.data : [];

    const ar = list.find((d) => d?.edition?.identifier?.includes('ar.alafasy'));
    const ur = list.find((d) => d?.edition?.identifier?.includes('ur.khan'));
    const en = list.find((d) => d?.edition?.identifier?.includes('en.walk'));
    const globalNum = ar?.number ?? ur?.number ?? en?.number;

    return {
      arabic:
        ar?.audio ||
        (globalNum
          ? `https://cdn.islamic.network/quran/audio/128/ar.alafasy/${globalNum}.mp3`
          : ''),
      urdu:
        ur?.audio ||
        (globalNum
          ? `https://cdn.islamic.network/quran/audio/64/ur.khan/${globalNum}.mp3`
          : ''),
      english:
        en?.audio ||
        (globalNum
          ? `https://cdn.islamic.network/quran/audio/192/en.walk/${globalNum}.mp3`
          : ''),
    };
  } catch {
    return null;
  }
}

