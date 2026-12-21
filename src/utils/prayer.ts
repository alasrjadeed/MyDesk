import type { AsrSchool, LocationConfig, PrayerMethod } from '../types';

export interface PrayerSchedule {
  fajr: Date;
  sunrise: Date;
  dhuhr: Date;
  asr: Date;
  maghrib: Date;
  isha: Date;
}

const METHOD_PARAMS: Record<
  PrayerMethod,
  { fajrAngle: number; maghribAngle?: number; ishaAngle?: number; ishaMinutes?: number }
> = {
  MWL: { fajrAngle: 18, ishaAngle: 17 },
  UmmAlQura: { fajrAngle: 18.5, ishaMinutes: 90 },
  ISNA: { fajrAngle: 15, ishaAngle: 15 },
  Karachi: { fajrAngle: 18, ishaAngle: 18 },
  Egyptian: { fajrAngle: 19.5, ishaAngle: 17.5 },
  Jafari: { fajrAngle: 16, maghribAngle: 4, ishaAngle: 14 },
};

export function formatPrayerMethodLabel(method: PrayerMethod): string {
  if (method === 'Jafari') return 'Shia (Jafari)';
  return method;
}

export function formatAsrSchoolLabel(school: AsrSchool): string {
  if (school === 'Jafari') return 'Shia (Jafari)';
  return school;
}

const d2r = (d: number) => (d * Math.PI) / 180;
const r2d = (r: number) => (r * 180) / Math.PI;
const fixHour = (h: number) => h - 24 * Math.floor(h / 24);
const fixAngle = (a: number) => a - 360 * Math.floor(a / 360);

function julianDate(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5;
}

function sunPosition(jd: number): { decl: number; eqt: number } {
  const D = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * D);
  const q = fixAngle(280.459 + 0.98564736 * D);
  const L = fixAngle(q + 1.915 * Math.sin(d2r(g)) + 0.02 * Math.sin(d2r(2 * g)));
  const e = 23.439 - 0.00000036 * D;
  const RA = r2d(Math.atan2(Math.cos(d2r(e)) * Math.sin(d2r(L)), Math.cos(d2r(L)))) / 15;
  const decl = r2d(Math.asin(Math.sin(d2r(e)) * Math.sin(d2r(L))));
  const eqt = q / 15 - fixHour(RA);
  return { decl, eqt };
}

function midDayHour(jd: number, t: number): number {
  const { eqt } = sunPosition(jd + t);
  return fixHour(12 - eqt);
}

function sunAngleTime(jd: number, lat: number, angle: number, t: number, ccw: boolean): number {
  const { decl } = sunPosition(jd + t);
  const noon = midDayHour(jd, t);
  const num = -Math.sin(d2r(angle)) - Math.sin(d2r(decl)) * Math.sin(d2r(lat));
  const den = Math.cos(d2r(decl)) * Math.cos(d2r(lat));
  const cosVal = Math.max(-1, Math.min(1, num / den));
  const delta = r2d(Math.acos(cosVal)) / 15;
  return noon + (ccw ? -delta : delta);
}

function asrTime(jd: number, lat: number, factor: number, t: number): number {
  const { decl } = sunPosition(jd + t);
  const angle = -r2d(Math.atan(1 / (factor + Math.tan(Math.abs(d2r(lat - decl))))));
  return sunAngleTime(jd, lat, angle, t, false);
}

function toDateOnLocalDay(date: Date, decimalHours: number): Date {
  const h = fixHour(decimalHours);
  const totalMinutes = Math.round(h * 60);
  const hh = Math.floor(totalMinutes / 60) % 24;
  const mm = totalMinutes % 60;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), hh, mm, 0, 0);
}

/**
 * Pure offline astronomical prayer time calculator.
 */
export function calculatePrayerTimes(
  date: Date,
  location: LocationConfig,
  method: PrayerMethod,
  asrSchool: AsrSchool
): PrayerSchedule {
  const jd = julianDate(date.getFullYear(), date.getMonth() + 1, date.getDate()) - location.lon / (15 * 24);
  const params = METHOD_PARAMS[method];
  const tzShift = location.utcOffsetHours - location.lon / 15;
  const asrFactor = asrSchool === 'Hanafi' ? 2 : 1;

  const fajrH = sunAngleTime(jd, location.lat, params.fajrAngle, 5 / 24, true) + tzShift;
  const sunriseH = sunAngleTime(jd, location.lat, 0.833, 6 / 24, true) + tzShift;
  const dhuhrH = midDayHour(jd, 12 / 24) + tzShift;
  const asrH = asrTime(jd, location.lat, asrFactor, 13 / 24) + tzShift;
  const maghribH =
    sunAngleTime(jd, location.lat, params.maghribAngle ?? 0.833, 18 / 24, false) + tzShift;
  const ishaH = params.ishaMinutes
    ? maghribH + params.ishaMinutes / 60
    : sunAngleTime(jd, location.lat, params.ishaAngle ?? 17, 19 / 24, false) + tzShift;

  return {
    fajr: toDateOnLocalDay(date, fajrH),
    sunrise: toDateOnLocalDay(date, sunriseH),
    dhuhr: toDateOnLocalDay(date, dhuhrH),
    asr: toDateOnLocalDay(date, asrH),
    maghrib: toDateOnLocalDay(date, maghribH),
    isha: toDateOnLocalDay(date, ishaH),
  };
}

export function getNextPrayer(
  now: Date,
  schedule: PrayerSchedule
): { name: string; time: Date; remainingSeconds: number } {
  const items: { name: string; time: Date }[] = [
    { name: 'Fajr', time: schedule.fajr },
    { name: 'Sunrise', time: schedule.sunrise },
    { name: 'Dhuhr', time: schedule.dhuhr },
    { name: 'Asr', time: schedule.asr },
    { name: 'Maghrib', time: schedule.maghrib },
    { name: 'Isha', time: schedule.isha },
  ];

  for (const item of items) {
    if (item.time.getTime() > now.getTime()) {
      return {
        name: item.name,
        time: item.time,
        remainingSeconds: Math.max(0, Math.floor((item.time.getTime() - now.getTime()) / 1000)),
      };
    }
  }

  // Next day Fajr
  const tomorrowFajr = new Date(schedule.fajr);
  tomorrowFajr.setDate(tomorrowFajr.getDate() + 1);
  return {
    name: 'Fajr',
    time: tomorrowFajr,
    remainingSeconds: Math.max(0, Math.floor((tomorrowFajr.getTime() - now.getTime()) / 1000)),
  };
}

export function formatCountdown(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
