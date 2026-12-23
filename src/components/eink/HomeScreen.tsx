import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calculator,
  Calendar,
  Clock,
  CloudSun,
  MapPin,
  Moon,
  MoonStar,
  Plane,
  Settings,
  StickyNote,
  Timer,
} from 'lucide-react';
import { TRANSLATIONS } from '../../data/i18n';
import { getDailyAyatForDay } from '../../data/ramadanAyats';
import type { AppRoute, DeskSettings, LocationConfig, WeatherCache } from '../../types';
import { fetchLiveAyah, type LiveAyahEditions } from '../../utils/freeApis';
import { formatHijri } from '../../utils/hijri';
import { formatCountdown } from '../../utils/prayer';
import { getRamadanStatus } from '../../utils/ramadan';
import { WeatherGlyph } from './WeatherGlyph';

interface HomeScreenProps {
  now: Date;
  location: LocationConfig;
  weather: WeatherCache | null;
  settings: DeskSettings;
  onOpen: (route: AppRoute) => void;
}

export function HomeScreen({ now, location, weather, settings, onOpen }: HomeScreenProps) {
  const t = TRANSLATIONS[settings.language];
  const dateLocale =
    settings.language === 'ur' ? 'ur-PK' : settings.language === 'ar' ? 'ar-SA' : 'en-GB';

  const launcherApps: {
    id: AppRoute;
    label: string;
    icon: typeof Plane;
    alwaysVisible?: boolean;
  }[] = [
    { id: 'ramadan', label: t.ramadan, icon: Moon },
    { id: 'quran', label: t.quran, icon: BookOpen },
    { id: 'nearby', label: t.nearby, icon: MapPin },
    { id: 'prayer', label: t.prayer, icon: Timer },
    { id: 'islamic', label: t.islamic, icon: MoonStar },
    { id: 'ical', label: t.ical, icon: Calendar },
    { id: 'weather', label: t.weather, icon: CloudSun },
    { id: 'radar', label: t.radar, icon: Plane },
    { id: 'clock', label: t.clock, icon: Clock },
    { id: 'calculator', label: t.calculator, icon: Calculator },
    { id: 'notes', label: t.notes, icon: StickyNote },
    { id: 'settings', label: t.settings, icon: Settings, alwaysVisible: true },
  ];

  const gregorian = now.toLocaleDateString(dateLocale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const hijri = formatHijri(now);

  const ramadan = useMemo(
    () =>
      getRamadanStatus(
        now,
        location,
        settings.prayerMethod,
        settings.asrSchool,
        settings.sehriBufferMinutes
      ),
    [
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      now.getHours(),
      now.getMinutes(),
      now.getSeconds(),
      location,
      settings.prayerMethod,
      settings.asrSchool,
      settings.sehriBufferMinutes,
    ]
  );

  const ayatDay = useMemo(() => {
    if (ramadan.isRamadan && ramadan.currentDay) return ramadan.currentDay;
    const startOfYear = new Date(now.getFullYear(), 0, 0);
    const dayOfYear = Math.floor((now.getTime() - startOfYear.getTime()) / 86400000);
    return ((dayOfYear - 1) % 30) + 1;
  }, [ramadan.isRamadan, ramadan.currentDay, now]);

  const dailyAyat = getDailyAyatForDay(ayatDay);
  const [liveAyat, setLiveAyat] = useState<LiveAyahEditions | null>(null);

  useEffect(() => {
    let active = true;
    void fetchLiveAyah(dailyAyat.reference, settings.urduTranslation).then((res) => {
      if (active) setLiveAyat(res);
    });
    return () => {
      active = false;
    };
  }, [dailyAyat.reference, settings.urduTranslation]);

  const ayatArabic = liveAyat?.arabic || dailyAyat.arabic;
  const ayatTranslation =
    settings.language === 'ur' && liveAyat?.urdu
      ? liveAyat.urdu
      : liveAyat?.english || dailyAyat.translation;

  const fmtTime = (d: Date) =>
    d.toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: settings.clockFormat === '12',
    });

  const visibleApps = launcherApps.filter(
    (app) => app.alwaysVisible || settings.showAppsOnHome[app.id] !== false
  );

  return (
    <div className="p-5 sm:p-7 space-y-6">
      {/* Date & Weather Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            {gregorian}
          </h1>
          <p className="mt-1 text-base sm:text-lg text-[var(--ink-muted)]">{hijri}</p>
        </div>

        <button
          type="button"
          onClick={() => onOpen('weather')}
          data-tv-focusable="true"
          className="ink-tile flex items-center gap-3.5 px-4 py-2.5 self-start sm:self-auto"
          aria-label={t.weather}
        >
          <WeatherGlyph code={weather?.code ?? 2} className="h-8 w-8 shrink-0" />
          <div className="text-end">
            <div className="font-mono tabular-nums text-xl font-bold leading-none">
              {weather ? `${weather.temp}°C` : '--°C'}
            </div>
            <div className="mt-1 text-xs text-[var(--ink-muted)]">{location.city}</div>
          </div>
        </button>
      </div>

      {/* Ramadan Sehri/Iftari & Daily Ayat Card */}
      <button
        type="button"
        onClick={() => onOpen('ramadan')}
        data-tv-focusable="true"
        className="w-full text-start rounded-xl border-2 border-[var(--ink-border)] bg-[var(--ink-surface)] p-4 sm:p-5 transition-colors hover:bg-[var(--ink-paper)] space-y-3"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2 font-display text-sm sm:text-base font-bold">
            <Moon className="h-4 w-4 shrink-0" />
            <span>
              {ramadan.isRamadan
                ? `${t.ramadanDay} ${ramadan.currentDay} · ${ramadan.nextEventLabel} (${formatCountdown(ramadan.secondsUntilNextEvent)})`
                : `${t.ramadanIn} ${ramadan.daysUntilStart} ${ramadan.daysUntilStart === 1 ? t.day : t.days}`}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums text-xs sm:text-sm font-bold">
            <span>
              {t.sehriEnds}: {fmtTime(ramadan.todaySehriEnd)}
            </span>
            <span aria-hidden="true" className="opacity-40">
              |
            </span>
            <span>
              {t.iftariTime}: {fmtTime(ramadan.todayIftari)}
            </span>
          </div>
        </div>

        <div className="border-t border-[var(--ink-hairline)] pt-3 space-y-1.5">
          <p dir="rtl" lang="ar" className="text-right text-lg sm:text-xl leading-loose font-medium">
            {ayatArabic}
          </p>
          <p
            dir={settings.language === 'ur' && liveAyat?.urdu ? 'rtl' : undefined}
            className={`text-xs sm:text-sm text-[var(--ink-muted)] leading-relaxed ${
              settings.language === 'ur' && liveAyat?.urdu ? 'text-right' : ''
            }`}
          >
            {settings.language === 'ur' && liveAyat?.urdu ? ayatTranslation : `“${ayatTranslation}”`}
          </p>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[var(--ink-muted)]">
            <BookOpen className="h-3.5 w-3.5 shrink-0" />
            <span>
              {t.dailyAyat} · Surah {dailyAyat.surah} ({dailyAyat.reference}) · {t.timetableHint}
            </span>
          </p>
        </div>
      </button>

      {/* App Launcher Grid */}
      <div className="home-launcher grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
        {visibleApps.map((app) => {
          const Icon = app.icon;
          return (
            <button
              key={app.id}
              type="button"
              onClick={() => onOpen(app.id)}
              data-tv-focusable="true"
              className="ink-tile flex min-h-[112px] sm:min-h-[124px] flex-col items-center justify-center gap-3 px-4 py-5 text-center"
            >
              <Icon className="h-8 w-8 shrink-0" strokeWidth={1.6} />
              <span className="font-display text-sm font-medium leading-tight">
                {app.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

