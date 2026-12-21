import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  MapPin,
  MoonStar,
  Settings2,
  Square,
  Volume2,
} from 'lucide-react';
import { getDailyAyatForDay } from '../../data/ramadanAyats';
import type {
  AppLanguage,
  AsrSchool,
  ClockFormat,
  LocationConfig,
  PrayerMethod,
  UrduTranslationId,
  VoiceSettings,
} from '../../types';
import {
  buildRamadanSummaryAnnouncement,
  isSpeechSupported,
  resolveVoiceLanguage,
  speakText,
} from '../../utils/voice';
import {
  fetchAyahAudioUrls,
  fetchLiveAyah,
  type AyahAudioUrls,
  type LiveAyahEditions,
} from '../../utils/freeApis';
import {
  formatAsrSchoolLabel,
  formatCountdown,
  formatPrayerMethodLabel,
} from '../../utils/prayer';
import { getRamadanStatus } from '../../utils/ramadan';

interface RamadanAppProps {
  now: Date;
  location: LocationConfig;
  language?: AppLanguage;
  urduTranslation?: UrduTranslationId;
  method: PrayerMethod;
  asrSchool: AsrSchool;
  clockFormat: ClockFormat;
  sehriBufferMinutes: number;
  voice?: VoiceSettings;
  onChangeSehriBuffer: (minutes: number) => void;
  onOpenSettings: () => void;
}

export function RamadanApp({
  now,
  location,
  language = 'en',
  urduTranslation = 'ur.jawadi',
  method,
  asrSchool,
  clockFormat,
  sehriBufferMinutes,
  voice,
  onChangeSehriBuffer,
  onOpenSettings,
}: RamadanAppProps) {
  const status = useMemo(
    () => getRamadanStatus(now, location, method, asrSchool, sehriBufferMinutes),
    [
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      now.getHours(),
      now.getMinutes(),
      now.getSeconds(),
      location,
      method,
      asrSchool,
      sehriBufferMinutes,
    ]
  );

  // Default Ayat day: Ramadan day during Ramadan, or day-of-year rotation until Ramadan starts
  const defaultAyatDay = useMemo(() => {
    if (status.isRamadan && status.currentDay) return status.currentDay;
    const startOfYear = new Date(now.getFullYear(), 0, 0);
    const dayOfYear = Math.floor((now.getTime() - startOfYear.getTime()) / 86400000);
    return ((dayOfYear - 1) % 30) + 1;
  }, [status.isRamadan, status.currentDay, now]);

  const [selectedAyatDay, setSelectedAyatDay] = useState<number | null>(null);
  const activeAyatDay = selectedAyatDay ?? defaultAyatDay;
  const ayat = getDailyAyatForDay(activeAyatDay);
  const [liveAyat, setLiveAyat] = useState<LiveAyahEditions | null>(null);
  const [ayatAudio, setAyatAudio] = useState<AyahAudioUrls | null>(null);
  const [playingTrack, setPlayingTrack] = useState<'arabic' | 'urdu' | 'english' | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    let active = true;
    setPlayingTrack(null);
    audioRef.current?.pause();
    void fetchLiveAyah(ayat.reference, urduTranslation).then((res) => {
      if (active) setLiveAyat(res);
    });
    void fetchAyahAudioUrls(ayat.reference).then((urls) => {
      if (active) setAyatAudio(urls);
    });
    return () => {
      active = false;
    };
  }, [ayat.reference, urduTranslation]);

  const handlePlayAyatAudio = (track: 'arabic' | 'urdu' | 'english') => {
    const el = audioRef.current;
    if (!el || !ayatAudio) return;
    if (playingTrack === track) {
      el.pause();
      setPlayingTrack(null);
      return;
    }
    const url = ayatAudio[track];
    if (!url) return;
    el.src = url;
    el.load();
    setPlayingTrack(track);
    void el.play().catch(() => setPlayingTrack(null));
  };

  const showUrduTranslation = language === 'ur' && Boolean(liveAyat?.urdu);
  const ayatArabic = liveAyat?.arabic || ayat.arabic;
  const ayatText = showUrduTranslation
    ? liveAyat!.urdu
    : liveAyat?.english || ayat.translation;

  const fmtTime = (d: Date) =>
    d.toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: clockFormat === '12',
    });

  const fmtDate = (d: Date) =>
    d.toLocaleDateString('en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });

  const countdownDays = Math.floor(status.secondsUntilStart / 86400);
  const countdownRemainder = status.secondsUntilStart % 86400;

  return (
    <div className="p-5 sm:p-7 space-y-6">
      {/* Top Hero Row: Countdown + Today's Sehri & Iftari */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
        <div className="md:col-span-6 ink-panel p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--ink-muted)]">
            <MoonStar className="h-4 w-4 shrink-0" />
            <span>
              {status.isRamadan
                ? `Ramadan ${status.ramadanYear} هـ · Day ${status.currentDay}`
                : `Upcoming Ramadan ${status.ramadanYear} هـ`}
            </span>
          </div>

          {status.isRamadan ? (
            <div>
              <p className="text-sm text-[var(--ink-muted)]">
                Next: <strong className="text-[var(--ink-text)]">{status.nextEventLabel}</strong> at{' '}
                <span className="font-mono tabular-nums">{fmtTime(status.nextEventTime)}</span>
              </p>
              <div className="mt-1 font-mono tabular-nums text-4xl sm:text-5xl font-bold tracking-tight">
                {formatCountdown(status.secondsUntilNextEvent)}
              </div>
            </div>
          ) : (
            <div>
              <p className="text-sm text-[var(--ink-muted)]">
                Begins {status.startDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })} (estimated)
              </p>
              <div className="mt-1 flex flex-wrap items-baseline gap-3">
                <span className="font-mono tabular-nums text-4xl sm:text-5xl font-bold tracking-tight">
                  {countdownDays} {countdownDays === 1 ? 'Day' : 'Days'}
                </span>
                <span className="font-mono tabular-nums text-xl text-[var(--ink-muted)]">
                  {formatCountdown(countdownRemainder)}
                </span>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--ink-muted)] pt-1">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {location.city}
            </span>
            <span className="inline-flex items-center gap-1">
              <Settings2 className="h-3.5 w-3.5" />
              {formatPrayerMethodLabel(method)} · {formatAsrSchoolLabel(asrSchool)}
            </span>
          </div>
        </div>

        {/* Today's Sehri & Iftari Card */}
        <div className="md:col-span-6 grid grid-cols-2 gap-3.5 items-stretch">
          <div className="ink-tile flex flex-col justify-between p-5">
            <div>
              <p className="text-xs font-bold text-[var(--ink-muted)]">Sehri Ends</p>
              <p className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                {sehriBufferMinutes > 0 ? `${sehriBufferMinutes} min before Fajr` : 'Fajr time'}
              </p>
            </div>
            <p className="font-mono tabular-nums text-3xl sm:text-4xl font-bold mt-4">
              {fmtTime(status.todaySehriEnd)}
            </p>
          </div>

          <div className="ink-tile flex flex-col justify-between p-5">
            <div>
              <p className="text-xs font-bold text-[var(--ink-muted)]">Iftari Time</p>
              <p className="text-[11px] text-[var(--ink-muted)] mt-0.5">Maghrib sunset</p>
            </div>
            <p className="font-mono tabular-nums text-3xl sm:text-4xl font-bold mt-4">
              {fmtTime(status.todayIftari)}
            </p>
          </div>

          <div className="col-span-2 flex flex-wrap items-center justify-between gap-2 pt-1">
            <label htmlFor="sehri-buf" className="text-xs font-medium text-[var(--ink-muted)]">
              Sehri safety buffer:
            </label>
            <div className="flex items-center gap-2">
              <select
                id="sehri-buf"
                value={sehriBufferMinutes}
                onChange={(e) => onChangeSehriBuffer(Number(e.target.value))}
                className="ink-input min-h-[38px] px-2.5 text-xs font-medium"
              >
                <option value={0}>0 min (Exact Fajr)</option>
                <option value={5}>5 min before Fajr</option>
                <option value={10}>10 min before Fajr</option>
              </select>
              <button
                type="button"
                onClick={onOpenSettings}
                className="ink-btn min-h-[38px] px-3 text-xs font-medium whitespace-nowrap shrink-0"
              >
                City
              </button>
              {voice && isSpeechSupported() && (
                <button
                  type="button"
                  onClick={() => {
                    const lang = resolveVoiceLanguage(voice, language);
                    speakText(
                      buildRamadanSummaryAnnouncement(
                        status.todaySehriEnd,
                        status.todayIftari,
                        status.nextEventLabel,
                        status.secondsUntilNextEvent,
                        lang,
                        clockFormat
                      ),
                      lang,
                      voice
                    );
                  }}
                  title="Speak Sehri & Iftari timings"
                  className="ink-btn inline-flex min-h-[38px] items-center gap-1.5 px-3 text-xs font-medium whitespace-nowrap shrink-0"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>Speak</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Daily Ayat Panel */}
      <section className="rounded-xl border-2 border-[var(--ink-border)] bg-[var(--ink-paper)] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--ink-hairline)] pb-3">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 shrink-0" />
            <h2 className="font-display text-base font-bold">
              Daily Ayat · Day {ayat.day}
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedAyatDay(activeAyatDay <= 1 ? 30 : activeAyatDay - 1)}
              aria-label="Previous ayat"
              className="ink-btn inline-flex h-9 w-9 items-center justify-center"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setSelectedAyatDay(null)}
              className="ink-btn min-h-[36px] px-2.5 text-xs font-medium whitespace-nowrap shrink-0"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setSelectedAyatDay(activeAyatDay >= 30 ? 1 : activeAyatDay + 1)}
              aria-label="Next ayat"
              className="ink-btn inline-flex h-9 w-9 items-center justify-center"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <p
          dir="rtl"
          lang="ar"
          className="text-right text-2xl sm:text-3xl leading-[2.0] font-medium py-1"
        >
          {ayatArabic}
        </p>

        <p
          dir={showUrduTranslation ? 'rtl' : undefined}
          className={`text-sm sm:text-base leading-relaxed text-[var(--ink-text)] ${
            showUrduTranslation ? 'text-right' : ''
          }`}
        >
          {showUrduTranslation ? ayatText : `“${ayatText}”`}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <p className="text-xs font-mono text-[var(--ink-muted)]">
            Surah {ayat.surah} ({ayat.reference})
            {liveAyat ? ' · Al-Quran Cloud' : ''}
            {!status.isRamadan && ' · Shown daily until Ramadan begins'}
          </p>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['arabic', 'urdu', 'english'] as const).map((track) => {
              const active = playingTrack === track;
              const label =
                track === 'arabic' ? 'Arabic' : track === 'urdu' ? 'Urdu' : 'English';
              return (
                <button
                  key={track}
                  type="button"
                  disabled={!ayatAudio?.[track]}
                  onClick={() => handlePlayAyatAudio(track)}
                  className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg border-[1.5px] border-[var(--ink-border)] px-2.5 text-xs font-medium disabled:opacity-40 ${
                    active
                      ? 'bg-[var(--ink-invert-bg)] text-[var(--ink-invert-text)]'
                      : 'bg-[var(--ink-paper)] hover:bg-[var(--ink-surface)]'
                  }`}
                >
                  {active ? (
                    <Square className="h-3 w-3 fill-current" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <audio
            ref={audioRef}
            preload="none"
            onEnded={() => setPlayingTrack(null)}
            onError={() => setPlayingTrack(null)}
            className="hidden"
          />
        </div>
      </section>

      {/* Full 30-Day Ramadan Timetable */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-bold">
            Ramadan {status.ramadanYear} هـ — Sehri &amp; Iftari Timetable
          </h2>
          <span className="text-xs text-[var(--ink-muted)]">
            {location.city} · Tap any day to view its Ayat
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border-2 border-[var(--ink-border)]">
          <table className="w-full min-w-[460px] text-left text-sm">
            <thead>
              <tr className="border-b-2 border-[var(--ink-border)] bg-[var(--ink-surface)] font-display text-xs font-bold">
                <th className="py-3 pl-4 pr-3">Day</th>
                <th className="px-3 py-3">Date</th>
                <th className="px-3 py-3">Sehri Ends</th>
                <th className="py-3 pl-3 pr-4">Iftari</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ink-hairline)]">
              {status.schedule.map((row) => {
                const isSelectedAyat = row.day === activeAyatDay;
                return (
                  <tr
                    key={row.day}
                    onClick={() => setSelectedAyatDay(row.day)}
                    className={`cursor-pointer transition-colors ${
                      row.isToday
                        ? 'bg-[var(--ink-invert-bg)] text-[var(--ink-invert-text)] font-bold'
                        : isSelectedAyat
                          ? 'bg-[var(--ink-surface)] font-semibold'
                          : 'hover:bg-[var(--ink-surface)]/65'
                    }`}
                  >
                    <td className="py-2.5 pl-4 pr-3 font-mono tabular-nums">
                      {row.day}
                      {row.isToday ? ' (Today)' : ''}
                    </td>
                    <td className="px-3 py-2.5 tabular-nums">{fmtDate(row.date)}</td>
                    <td className="px-3 py-2.5 font-mono tabular-nums font-bold">
                      {fmtTime(row.sehriEnd)}
                    </td>
                    <td className="py-2.5 pl-3 pr-4 font-mono tabular-nums font-bold">
                      {fmtTime(row.iftari)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-[var(--ink-muted)]">
          Dates follow the Umm al-Qura Hijri calendar and may vary by 1 day depending on local moon sighting.
        </p>
      </section>
    </div>
  );
}
