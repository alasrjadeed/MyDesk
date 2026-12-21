import {
  ISLAMIC_HOLIDAY_KEYS,
  ISLAMIC_OCCASIONS,
  JAFARI_OCCASIONS,
} from '../data/presets';

export interface HijriDateParts {
  year: number;
  month: number; // 1-12
  day: number;
  monthName: string;
}

const HIJRI_MONTHS = [
  'Muharram',
  'Safar',
  'Rabi al-Awwal',
  'Rabi al-Thani',
  'Jumada al-Ula',
  'Jumada al-Akhirah',
  'Rajab',
  'Sha’ban',
  'Ramadan',
  'Shawwal',
  'Dhu al-Qi’dah',
  'Dhu al-Hijjah',
];

export function getHijriParts(date: Date): HijriDateParts {
  try {
    const formatter = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    });
    const parts = formatter.formatToParts(date);
    const day = Number.parseInt(parts.find((p) => p.type === 'day')?.value ?? '1', 10);
    const month = Number.parseInt(parts.find((p) => p.type === 'month')?.value ?? '1', 10);
    const year = Number.parseInt(parts.find((p) => p.type === 'year')?.value ?? '1448', 10);
    return {
      day: Number.isNaN(day) ? 1 : day,
      month: Number.isNaN(month) ? 1 : Math.min(12, Math.max(1, month)),
      year: Number.isNaN(year) ? 1448 : year,
      monthName: HIJRI_MONTHS[Math.max(0, Math.min(11, month - 1))] ?? 'Muharram',
    };
  } catch {
    // Kuweit tabular algorithm fallback for older Android WebViews
    const jd =
      Math.floor((date.getTime() / 86400000) + 2440587.5 + 0.5);
    const l = jd - 1948440 + 10632;
    const n = Math.floor((l - 1) / 10631);
    const l2 = l - 10631 * n + 354;
    const j =
      Math.floor((10985 - l2) / 5316) * Math.floor((50 * l2) / 17719) +
      Math.floor(l2 / 5670) * Math.floor((43 * l2) / 15238);
    const l3 =
      l2 -
      Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
      Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
      29;
    const month = Math.floor((24 * l3) / 709);
    const day = l3 - Math.floor((709 * month) / 24);
    const year = 30 * n + j - 30;
    return {
      day,
      month,
      year,
      monthName: HIJRI_MONTHS[Math.max(0, Math.min(11, month - 1))] ?? 'Muharram',
    };
  }
}

export function formatHijri(date: Date): string {
  const h = getHijriParts(date);
  return `${h.day} ${h.monthName} ${h.year} هـ`;
}

export interface IslamicOccasionInfo {
  key: string;
  title: string;
  isHoliday: boolean;
  isJafariEvent: boolean;
}

export function getIslamicOccasionInfo(
  month: number,
  day: number,
  isJafari = false
): IslamicOccasionInfo | null {
  const key = `${month}-${day}`;
  if (isJafari && JAFARI_OCCASIONS[key]) {
    const isSharedHoliday = Boolean(ISLAMIC_OCCASIONS[key]) && ISLAMIC_HOLIDAY_KEYS.has(key);
    return {
      key,
      title: JAFARI_OCCASIONS[key],
      isHoliday: ISLAMIC_HOLIDAY_KEYS.has(key),
      isJafariEvent: !isSharedHoliday,
    };
  }
  const title = ISLAMIC_OCCASIONS[key];
  if (!title) return null;
  return {
    key,
    title,
    isHoliday: ISLAMIC_HOLIDAY_KEYS.has(key),
    isJafariEvent: false,
  };
}

export function getIslamicOccasion(
  month: number,
  day: number,
  isJafari = false
): string | null {
  return getIslamicOccasionInfo(month, day, isJafari)?.title ?? null;
}

export interface HijriMonthCell {
  gregorian: Date;
  hijri: HijriDateParts;
  isToday: boolean;
}

/**
 * Generates all days belonging to the Hijri month that contains `anchorDate`.
 */
export function buildHijriMonth(anchorDate: Date): {
  title: string;
  month: number;
  year: number;
  cells: HijriMonthCell[];
  prevMonthAnchor: Date;
  nextMonthAnchor: Date;
} {
  const anchor = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), anchorDate.getDate(), 12);
  const anchorH = getHijriParts(anchor);
  const today = new Date();
  const isSameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  // Walk backwards to day 1 of this Hijri month
  const start = new Date(anchor);
  for (let i = 0; i < 32; i++) {
    const prev = new Date(start);
    prev.setDate(prev.getDate() - 1);
    const ph = getHijriParts(prev);
    if (ph.month !== anchorH.month || ph.year !== anchorH.year) {
      break;
    }
    start.setDate(start.getDate() - 1);
  }

  // Walk forward while inside the same Hijri month
  const cells: HijriMonthCell[] = [];
  const cursor = new Date(start);
  for (let i = 0; i < 31; i++) {
    const ch = getHijriParts(cursor);
    if (ch.month !== anchorH.month || ch.year !== anchorH.year) {
      break;
    }
    cells.push({
      gregorian: new Date(cursor),
      hijri: ch,
      isToday: isSameDay(cursor, today),
    });
    cursor.setDate(cursor.getDate() + 1);
  }

  const prevMonthAnchor = new Date(start);
  prevMonthAnchor.setDate(prevMonthAnchor.getDate() - 15);
  const nextMonthAnchor = new Date(cursor);
  nextMonthAnchor.setDate(nextMonthAnchor.getDate() + 15);

  return {
    title: `${anchorH.monthName} ${anchorH.year} هـ`,
    month: anchorH.month,
    year: anchorH.year,
    cells,
    prevMonthAnchor,
    nextMonthAnchor,
  };
}
