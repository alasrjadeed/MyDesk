import type { AsrSchool, LocationConfig, PrayerMethod } from '../types';
import { getHijriParts } from './hijri';
import { calculatePrayerTimes } from './prayer';

export interface RamadanDayEntry {
  day: number;
  date: Date;
  hijriYear: number;
  sehriEnd: Date;
  iftari: Date;
  isToday: boolean;
}

export interface RamadanStatus {
  isRamadan: boolean;
  currentDay: number | null; // 1-30 when Ramadan is active
  ramadanYear: number;
  startDate: Date;
  daysUntilStart: number;
  secondsUntilStart: number;
  nextEventLabel: 'Sehri Ends' | 'Iftari';
  nextEventTime: Date;
  secondsUntilNextEvent: number;
  todaySehriEnd: Date;
  todayIftari: Date;
  schedule: RamadanDayEntry[];
}

function sameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function findRamadanStart(now: Date): { startDate: Date; ramadanYear: number; isRamadan: boolean; currentDay: number | null } {
  const h = getHijriParts(now);
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0, 0);

  if (h.month === 9) {
    // Walk back to 1 Ramadan
    const start = new Date(base);
    start.setDate(start.getDate() - (h.day - 1));
    // Verify exact 1 Ramadan in case of month offset
    while (getHijriParts(start).month === 9 && getHijriParts(start).day > 1) {
      start.setDate(start.getDate() - 1);
    }
    while (getHijriParts(start).month < 9) {
      start.setDate(start.getDate() + 1);
    }
    return {
      startDate: start,
      ramadanYear: h.year,
      isRamadan: true,
      currentDay: h.day,
    };
  }

  // Search forward up to 380 days to find next 1 Ramadan
  const cursor = new Date(base);
  for (let i = 1; i <= 380; i++) {
    cursor.setDate(cursor.getDate() + 1);
    const ch = getHijriParts(cursor);
    if (ch.month === 9 && ch.day === 1) {
      return {
        startDate: new Date(cursor),
        ramadanYear: ch.year,
        isRamadan: false,
        currentDay: null,
      };
    }
  }

  return {
    startDate: new Date(base),
    ramadanYear: h.year + 1,
    isRamadan: false,
    currentDay: null,
  };
}

export function getRamadanStatus(
  now: Date,
  location: LocationConfig,
  method: PrayerMethod,
  asrSchool: AsrSchool,
  sehriBufferMinutes: number
): RamadanStatus {
  const info = findRamadanStart(now);
  const startMidnight = new Date(
    info.startDate.getFullYear(),
    info.startDate.getMonth(),
    info.startDate.getDate(),
    0,
    0,
    0,
    0
  );

  const msUntilStart = Math.max(0, startMidnight.getTime() - now.getTime());
  const secondsUntilStart = Math.floor(msUntilStart / 1000);
  const daysUntilStart = info.isRamadan ? 0 : Math.ceil(msUntilStart / 86400000);

  const adjustSehri = (fajr: Date) =>
    new Date(fajr.getTime() - Math.max(0, sehriBufferMinutes) * 60000);

  // Build full 29-30 day Ramadan schedule
  const schedule: RamadanDayEntry[] = [];
  const cursor = new Date(info.startDate);
  for (let day = 1; day <= 30; day++) {
    const ch = getHijriParts(cursor);
    if (day === 30 && ch.month !== 9) break;
    const times = calculatePrayerTimes(cursor, location, method, asrSchool);
    schedule.push({
      day,
      date: new Date(cursor),
      hijriYear: info.ramadanYear,
      sehriEnd: adjustSehri(times.fajr),
      iftari: times.maghrib,
      isToday: sameLocalDay(cursor, now),
    });
    cursor.setDate(cursor.getDate() + 1);
  }

  // Today's Sehri & Iftari
  const todayTimes = calculatePrayerTimes(now, location, method, asrSchool);
  const todaySehriEnd = adjustSehri(todayTimes.fajr);
  const todayIftari = todayTimes.maghrib;

  let nextEventLabel: 'Sehri Ends' | 'Iftari';
  let nextEventTime: Date;

  if (now.getTime() < todaySehriEnd.getTime()) {
    nextEventLabel = 'Sehri Ends';
    nextEventTime = todaySehriEnd;
  } else if (now.getTime() < todayIftari.getTime()) {
    nextEventLabel = 'Iftari';
    nextEventTime = todayIftari;
  } else {
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowTimes = calculatePrayerTimes(tomorrow, location, method, asrSchool);
    nextEventLabel = 'Sehri Ends';
    nextEventTime = adjustSehri(tomorrowTimes.fajr);
  }

  const secondsUntilNextEvent = Math.max(
    0,
    Math.floor((nextEventTime.getTime() - now.getTime()) / 1000)
  );

  return {
    isRamadan: info.isRamadan,
    currentDay: info.currentDay,
    ramadanYear: info.ramadanYear,
    startDate: startMidnight,
    daysUntilStart,
    secondsUntilStart,
    nextEventLabel,
    nextEventTime,
    secondsUntilNextEvent,
    todaySehriEnd,
    todayIftari,
    schedule,
  };
}
