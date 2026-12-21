import type {
  AppLanguage,
  ClockFormat,
  LocationConfig,
  VoiceSettings,
  WeatherCache,
} from '../types';
import { getHijriParts } from './hijri';
import type { PrayerSchedule } from './prayer';
import { weatherCodeLabel } from './weather';

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function resolveVoiceLanguage(
  voice: VoiceSettings,
  appLanguage: AppLanguage
): AppLanguage {
  return voice.language === 'auto' ? appLanguage : voice.language;
}

export function getBcp47Tag(lang: AppLanguage): string {
  if (lang === 'ur') return 'ur-PK';
  if (lang === 'ar') return 'ar-SA';
  return 'en-US';
}

export function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechSupported()) return [];
  try {
    return window.speechSynthesis.getVoices() ?? [];
  } catch {
    return [];
  }
}

export function getVoicesForLanguage(
  voices: SpeechSynthesisVoice[],
  lang: AppLanguage
): SpeechSynthesisVoice[] {
  const prefix = lang === 'ur' ? 'ur' : lang === 'ar' ? 'ar' : 'en';
  return voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
}

export function getPreferredVoiceName(voice: VoiceSettings, lang: AppLanguage): string {
  if (lang === 'ur') return voice.voiceNameUr;
  if (lang === 'ar') return voice.voiceNameAr;
  return voice.voiceNameEn;
}

export function pickVoiceForLanguage(
  voices: SpeechSynthesisVoice[],
  lang: AppLanguage,
  preferredName?: string
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  if (preferredName) {
    const exact = voices.find((v) => v.name === preferredName);
    if (exact) return exact;
  }

  const matching = getVoicesForLanguage(voices, lang);
  if (matching.length === 0) return null;

  const preferredLocales =
    lang === 'ur'
      ? ['ur-pk', 'ur-in', 'ur']
      : lang === 'ar'
        ? ['ar-sa', 'ar-ae', 'ar-bh', 'ar-eg', 'ar']
        : ['en-gb', 'en-us', 'en'];

  for (const loc of preferredLocales) {
    const local = matching.find(
      (v) => v.lang.toLowerCase().startsWith(loc) && v.localService
    );
    if (local) return local;
    const anyMatch = matching.find((v) => v.lang.toLowerCase().startsWith(loc));
    if (anyMatch) return anyMatch;
  }

  return matching[0];
}

export function stopSpeaking(): void {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore cancellation errors on older WebViews
  }
}

/**
 * Plays a gentle two-note chime before automated reminders.
 */
export function playReminderChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [
      { freq: 523.25, start: 0, dur: 0.25 },
      { freq: 659.25, start: 0.18, dur: 0.35 },
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      gain.gain.setValueAtTime(0.001, now + n.start);
      gain.gain.exponentialRampToValueAtTime(0.12, now + n.start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Ignore audio context blocks
  }
}

export function speakText(
  text: string,
  lang: AppLanguage,
  voiceSettings: VoiceSettings,
  options?: { chime?: boolean; onStart?: () => void; onEnd?: () => void }
): boolean {
  if (!isSpeechSupported() || !text.trim()) return false;

  const fire = () => {
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = getBcp47Tag(lang);
      const rate = Number.isFinite(voiceSettings.rate)
        ? Math.max(0.6, Math.min(1.5, voiceSettings.rate))
        : 0.95;
      utterance.rate = rate;

      const voices = getAvailableVoices();
      const chosen = pickVoiceForLanguage(
        voices,
        lang,
        getPreferredVoiceName(voiceSettings, lang)
      );
      if (chosen) {
        utterance.voice = chosen;
        utterance.lang = chosen.lang;
      }

      if (options?.onStart) utterance.onstart = options.onStart;
      if (options?.onEnd) {
        utterance.onend = options.onEnd;
        utterance.onerror = options.onEnd;
      }

      window.speechSynthesis.speak(utterance);
    } catch {
      options?.onEnd?.();
    }
  };

  if (options?.chime) {
    playReminderChime();
    window.setTimeout(fire, 420);
  } else {
    fire();
  }
  return true;
}

const PRAYER_LABELS: Record<AppLanguage, Record<string, string>> = {
  en: {
    Fajr: 'Fajr',
    Sunrise: 'Sunrise',
    Dhuhr: 'Dhuhr',
    Asr: 'Asr',
    Maghrib: 'Maghrib',
    Isha: 'Isha',
  },
  ur: {
    Fajr: 'فجر',
    Sunrise: 'طلوع آفتاب',
    Dhuhr: 'ظہر',
    Asr: 'عصر',
    Maghrib: 'مغرب',
    Isha: 'عشاء',
  },
  ar: {
    Fajr: 'الفجر',
    Sunrise: 'الشروق',
    Dhuhr: 'الظهر',
    Asr: 'العصر',
    Maghrib: 'المغرب',
    Isha: 'العشاء',
  },
};

const WEATHER_CONDITIONS_UR: Record<string, string> = {
  'Clear Sky': 'صاف آسمان',
  'Mainly Clear': 'زیادہ تر صاف',
  'Partly Cloudy': 'جزوی ابر آلود',
  Overcast: 'ابر آلود',
  Foggy: 'دھند',
  'Light Drizzle': 'ہلکی بوندا باندی',
  Rain: 'بارش',
  Snow: 'برف باری',
  'Rain Showers': 'تیز بارش کے چھینٹے',
  Thunderstorm: 'گرج چمک کے ساتھ طوفان',
  Fair: 'معتدل موسم',
};

const WEATHER_CONDITIONS_AR: Record<string, string> = {
  'Clear Sky': 'سماء صافية',
  'Mainly Clear': 'صافٍ غالباً',
  'Partly Cloudy': 'غائم جزئياً',
  Overcast: 'غائم كلياً',
  Foggy: 'ضبابي',
  'Light Drizzle': 'رذاذ خفيف',
  Rain: 'مطر',
  Snow: 'ثلوج',
  'Rain Showers': 'زخات مطر',
  Thunderstorm: 'عاصفة رعدية',
  Fair: 'طقس معتدل',
};

function fmtSpokenTime(date: Date, lang: AppLanguage, clockFormat: ClockFormat): string {
  const locale = lang === 'ur' ? 'ur-PK' : lang === 'ar' ? 'ar-SA' : 'en-GB';
  try {
    return date.toLocaleTimeString(locale, {
      hour: 'numeric',
      minute: '2-digit',
      hour12: clockFormat === '12',
    });
  } catch {
    return date.toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: clockFormat === '12',
    });
  }
}

function fmtSpokenDate(date: Date, lang: AppLanguage): string {
  const locale = lang === 'ur' ? 'ur-PK' : lang === 'ar' ? 'ar-SA' : 'en-GB';
  try {
    return date.toLocaleDateString(locale, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return date.toLocaleDateString('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }
}

const HIJRI_MONTHS_UR = [
  'محرم',
  'صفر',
  'ربیع الاول',
  'ربیع الثانی',
  'جمادی الاول',
  'جمادی الثانی',
  'رجب',
  'شعبان',
  'رمضان',
  'شوال',
  'ذوالقعدہ',
  'ذوالحجہ',
];

const HIJRI_MONTHS_AR = [
  'محرم',
  'صفر',
  'ربيع الأول',
  'ربيع الثاني',
  'جمادى الأولى',
  'جمادى الآخرة',
  'رجب',
  'شعبان',
  'رمضان',
  'شوال',
  'ذو القعدة',
  'ذو الحجة',
];

function fmtSpokenHijri(date: Date, lang: AppLanguage): string {
  const h = getHijriParts(date);
  if (lang === 'ur') {
    const m = HIJRI_MONTHS_UR[h.month - 1] ?? h.monthName;
    return `${h.day} ${m} ${h.year} ہجری`;
  }
  if (lang === 'ar') {
    const m = HIJRI_MONTHS_AR[h.month - 1] ?? h.monthName;
    return `${h.day} ${m} ${h.year} هجري`;
  }
  return `${h.day} ${h.monthName} ${h.year} Hijri`;
}

export function buildTimeDateAnnouncement(
  now: Date,
  lang: AppLanguage,
  clockFormat: ClockFormat
): string {
  const timeStr = fmtSpokenTime(now, lang, clockFormat);
  const dateStr = fmtSpokenDate(now, lang);
  const hijriStr = fmtSpokenHijri(now, lang);

  if (lang === 'ur') {
    return `ابھی وقت ہے ${timeStr}۔ آج ${dateStr} ہے۔ اسلامی تاریخ ${hijriStr} ہے۔`;
  }
  if (lang === 'ar') {
    return `الوقت الآن ${timeStr}. اليوم ${dateStr}. التاريخ الهجري ${hijriStr}.`;
  }
  return `The time is ${timeStr}. Today is ${dateStr}. Islamic date, ${hijriStr}.`;
}

export function buildWeatherAnnouncement(
  location: LocationConfig,
  weather: WeatherCache | null,
  lang: AppLanguage
): string {
  if (!weather) {
    if (lang === 'ur') return `${location.city} کے موسم کی تفصیل ابھی دستیاب نہیں ہے۔`;
    if (lang === 'ar') return `بيانات الطقس لمدينة ${location.city} غير متوفرة حالياً.`;
    return `Weather data for ${location.city} is currently unavailable.`;
  }

  const enCond = weatherCodeLabel(weather.code);
  const cond =
    lang === 'ur'
      ? WEATHER_CONDITIONS_UR[enCond] ?? enCond
      : lang === 'ar'
        ? WEATHER_CONDITIONS_AR[enCond] ?? enCond
        : enCond;

  if (lang === 'ur') {
    const aqiPart = weather.aqi !== undefined ? ` ہوا کا معیار ${weather.aqi} ہے۔` : '';
    return `${location.city} میں موسم ${cond} ہے اور درجہ حرارت ${weather.temp} ڈگری سینٹی گریڈ ہے۔ نمی ${weather.humidity} فیصد ہے اور محسوس ہونے والا درجہ حرارت ${weather.feelsLike} ڈگری ہے۔${aqiPart}`;
  }
  if (lang === 'ar') {
    const aqiPart = weather.aqi !== undefined ? ` مؤشر جودة الهواء ${weather.aqi}.` : '';
    return `الطقس في ${location.city} ${cond}، ودرجة الحرارة ${weather.temp} درجة مئوية. الرطوبة ${weather.humidity} بالمئة، والمحسوسة ${weather.feelsLike} درجة.${aqiPart}`;
  }
  const aqiPart = weather.aqi !== undefined ? ` Air quality index is ${weather.aqi}.` : '';
  return `Weather in ${location.city} is ${cond} at ${weather.temp} degrees Celsius, feels like ${weather.feelsLike} degrees, with ${weather.humidity} percent humidity.${aqiPart}`;
}

export function buildPrayerReminderAnnouncement(
  prayerName: string,
  time: Date,
  lang: AppLanguage,
  minutesBefore: number,
  clockFormat: ClockFormat
): string {
  const localName = PRAYER_LABELS[lang]?.[prayerName] ?? prayerName;
  const timeStr = fmtSpokenTime(time, lang, clockFormat);

  if (minutesBefore > 0) {
    if (lang === 'ur') {
      return `یاددہانی: ${localName} کی نماز میں ${minutesBefore} منٹ باقی ہیں۔ وقت ${timeStr}۔`;
    }
    if (lang === 'ar') {
      return `تذكير: يتبقى ${minutesBefore} دقيقة على صلاة ${localName}، الساعة ${timeStr}.`;
    }
    return `Reminder: ${localName} prayer is in ${minutesBefore} minutes, at ${timeStr}.`;
  }

  if (lang === 'ur') {
    return `${localName} کی نماز کا وقت ہو گیا ہے، ${timeStr}۔`;
  }
  if (lang === 'ar') {
    return `حان الآن وقت صلاة ${localName}، الساعة ${timeStr}.`;
  }
  return `It is time for ${localName} prayer, at ${timeStr}.`;
}

export function buildNextPrayerAnnouncement(
  nextName: string,
  nextTime: Date,
  remainingSeconds: number,
  _schedule: PrayerSchedule,
  lang: AppLanguage,
  clockFormat: ClockFormat
): string {
  const localName = PRAYER_LABELS[lang]?.[nextName] ?? nextName;
  const timeStr = fmtSpokenTime(nextTime, lang, clockFormat);
  const hours = Math.floor(remainingSeconds / 3600);
  const mins = Math.floor((remainingSeconds % 3600) / 60);

  if (lang === 'ur') {
    const rem =
      hours > 0
        ? `${hours} گھنٹے اور ${mins} منٹ`
        : `${Math.max(1, mins)} منٹ`;
    return `اگلی نماز ${localName} ہے، وقت ${timeStr}۔ ${rem} باقی ہیں۔`;
  }
  if (lang === 'ar') {
    const rem =
      hours > 0
        ? `${hours} ساعة و ${mins} دقيقة`
        : `${Math.max(1, mins)} دقيقة`;
    return `الصلاة القادمة هي ${localName} الساعة ${timeStr}. المتبقي ${rem}.`;
  }
  const rem =
    hours > 0
      ? `${hours} ${hours === 1 ? 'hour' : 'hours'} and ${mins} ${mins === 1 ? 'minute' : 'minutes'}`
      : `${Math.max(1, mins)} ${mins === 1 ? 'minute' : 'minutes'}`;
  return `Next prayer is ${localName} at ${timeStr}, in ${rem}.`;
}

export function buildRamadanReminderAnnouncement(
  kind: 'sehri' | 'iftari',
  time: Date,
  lang: AppLanguage,
  minutesBefore: number,
  clockFormat: ClockFormat
): string {
  const timeStr = fmtSpokenTime(time, lang, clockFormat);

  if (kind === 'sehri') {
    if (minutesBefore > 0) {
      if (lang === 'ur') {
        return `رمضان یاددہانی: سحری کا وقت ختم ہونے میں ${minutesBefore} منٹ باقی ہیں۔ سحری ختم ہونے کا وقت ${timeStr}۔`;
      }
      if (lang === 'ar') {
        return `تذكير رمضان: ينتهي وقت السحور بعد ${minutesBefore} دقيقة، عند الساعة ${timeStr}.`;
      }
      return `Ramadan reminder: Sehri ends in ${minutesBefore} minutes, at ${timeStr}.`;
    }
    if (lang === 'ur') {
      return `سحری کا وقت ختم ہو گیا ہے، ${timeStr}۔ روزے کی نیت فرمائیں۔`;
    }
    if (lang === 'ar') {
      return `انتهى وقت السحور عند الساعة ${timeStr}. نويت صيام هذا اليوم.`;
    }
    return `Sehri time has ended at ${timeStr}. Please begin your fast.`;
  }

  if (minutesBefore > 0) {
    if (lang === 'ur') {
      return `رمضان یاددہانی: افطاری میں ${minutesBefore} منٹ باقی ہیں۔ افطاری کا وقت ${timeStr}۔`;
    }
    if (lang === 'ar') {
      return `تذكير رمضان: يحين وقت الإفطار بعد ${minutesBefore} دقيقة، عند الساعة ${timeStr}.`;
    }
    return `Ramadan reminder: Iftari is in ${minutesBefore} minutes, at ${timeStr}.`;
  }
  if (lang === 'ur') {
    return `افطاری کا وقت ہو گیا ہے، ${timeStr}۔ اللہ آپ کا روزہ قبول فرمائے۔`;
  }
  if (lang === 'ar') {
    return `حان وقت الإفطار الساعة ${timeStr}. تقبل الله صيامكم.`;
  }
  return `It is Iftari time at ${timeStr}. May your fast be accepted.`;
}

export function buildRamadanSummaryAnnouncement(
  sehriTime: Date,
  iftariTime: Date,
  nextEventLabel: 'Sehri Ends' | 'Iftari',
  secondsUntilNext: number,
  lang: AppLanguage,
  clockFormat: ClockFormat
): string {
  const sehriStr = fmtSpokenTime(sehriTime, lang, clockFormat);
  const iftariStr = fmtSpokenTime(iftariTime, lang, clockFormat);
  const hours = Math.floor(secondsUntilNext / 3600);
  const mins = Math.floor((secondsUntilNext % 3600) / 60);

  if (lang === 'ur') {
    const nextUr = nextEventLabel === 'Iftari' ? 'افطاری' : 'سحری ختم ہونے';
    return `آج سحری ختم ہونے کا وقت ${sehriStr} ہے اور افطاری کا وقت ${iftariStr} ہے۔ ${nextUr} میں ${hours} گھنٹے اور ${mins} منٹ باقی ہیں۔`;
  }
  if (lang === 'ar') {
    const nextAr = nextEventLabel === 'Iftari' ? 'الإفطار' : 'انتهاء السحور';
    return `ينتهي السحور اليوم الساعة ${sehriStr}، ووقت الإفطار الساعة ${iftariStr}. المتبقي على ${nextAr} ${hours} ساعة و ${mins} دقيقة.`;
  }
  return `Today, Sehri ends at ${sehriStr} and Iftari is at ${iftariStr}. ${nextEventLabel} in ${hours} hours and ${mins} minutes.`;
}

export function buildQuickBriefingAnnouncement(
  now: Date,
  location: LocationConfig,
  weather: WeatherCache | null,
  nextPrayerName: string,
  nextPrayerTime: Date,
  remainingSeconds: number,
  schedule: PrayerSchedule,
  lang: AppLanguage,
  clockFormat: ClockFormat
): string {
  return [
    buildTimeDateAnnouncement(now, lang, clockFormat),
    buildWeatherAnnouncement(location, weather, lang),
    buildNextPrayerAnnouncement(
      nextPrayerName,
      nextPrayerTime,
      remainingSeconds,
      schedule,
      lang,
      clockFormat
    ),
  ].join(' ');
}
