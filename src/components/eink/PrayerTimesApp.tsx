import { useEffect, useMemo, useState } from 'react';
import { MapPin, Settings2, Volume2 } from 'lucide-react';
import type {
  AppLanguage,
  AsrSchool,
  ClockFormat,
  LocationConfig,
  PrayerMethod,
  VoiceSettings,
} from '../../types';
import { fetchLivePrayerTimes, type LivePrayerResult } from '../../utils/freeApis';
import {
  calculatePrayerTimes,
  formatAsrSchoolLabel,
  formatCountdown,
  formatPrayerMethodLabel,
  getNextPrayer,
} from '../../utils/prayer';
import {
  buildNextPrayerAnnouncement,
  isSpeechSupported,
  resolveVoiceLanguage,
  speakText,
} from '../../utils/voice';

interface PrayerTimesAppProps {
  now: Date;
  location: LocationConfig;
  method: PrayerMethod;
  asrSchool: AsrSchool;
  clockFormat: ClockFormat;
  language?: AppLanguage;
  voice?: VoiceSettings;
  onOpenSettings: () => void;
}

export function PrayerTimesApp({
  now,
  location,
  method,
  asrSchool,
  clockFormat,
  language = 'en',
  voice,
  onOpenSettings,
}: PrayerTimesAppProps) {
  const dayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
  const [liveResult, setLiveResult] = useState<LivePrayerResult | null>(null);

  const offlineSchedule = useMemo(
    () => calculatePrayerTimes(now, location, method, asrSchool),
    [dayKey, location, method, asrSchool]
  );

  useEffect(() => {
    let active = true;
    setLiveResult(null);
    void fetchLivePrayerTimes(now, location, method, asrSchool).then((res) => {
      if (active) setLiveResult(res);
    });
    return () => {
      active = false;
    };
  }, [dayKey, location.lat, location.lon, method, asrSchool]);

  const schedule = liveResult?.schedule ?? offlineSchedule;
  const next = useMemo(() => getNextPrayer(now, schedule), [now, schedule]);

  const formatTime = (d: Date) =>
    d.toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: clockFormat === '12',
    });

  const rows = [
    { name: 'Fajr', time: schedule.fajr },
    { name: 'Sunrise', time: schedule.sunrise },
    { name: 'Dhuhr', time: schedule.dhuhr },
    { name: 'Asr', time: schedule.asr },
    { name: 'Maghrib', time: schedule.maghrib },
    { name: 'Isha', time: schedule.isha },
  ];

  return (
    <div className="p-5 sm:p-7 grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
      {/* Left: Prayer Table */}
      <div className="md:col-span-7 divide-y divide-[var(--ink-hairline)] border-y-2 border-[var(--ink-border)]">
        {rows.map((row) => {
          const isNext = next.name === row.name;
          return (
            <div
              key={row.name}
              className={`flex items-center justify-between px-4 py-3.5 ${
                isNext ? 'bg-[var(--ink-surface)] font-bold' : ''
              }`}
            >
              <span className="font-display text-base sm:text-lg">
                {row.name}
                {isNext ? ' · Next' : ''}
              </span>
              <span className="font-mono tabular-nums text-lg sm:text-xl font-bold">
                {formatTime(row.time)}
              </span>
            </div>
          );
        })}
      </div>

      {/* Right: Next Prayer Countdown Card matching screenshot */}
      <div className="md:col-span-5 flex flex-col justify-between gap-5">
        <div className="ink-panel flex flex-col items-center justify-center p-6 text-center space-y-2">
          <span className="text-xs font-bold text-[var(--ink-muted)]">Next Prayer</span>
          <span className="font-display text-2xl sm:text-3xl font-bold">{next.name}</span>
          <span className="font-mono tabular-nums text-3xl sm:text-4xl font-bold tracking-tight">
            {formatCountdown(next.remainingSeconds)}
          </span>
          <span className="text-xs text-[var(--ink-muted)] font-mono tabular-nums">
            at {formatTime(next.time)}
          </span>
          {liveResult?.hijriLabel && (
            <span className="text-[11px] text-[var(--ink-muted)] pt-1">
              {liveResult.hijriLabel}
            </span>
          )}
        </div>

        <div className="space-y-2 text-sm">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
            <span>
              {location.city} ({location.timeZone})
            </span>
          </div>
          <div className="flex items-center gap-2 text-[var(--ink-muted)]">
            <Settings2 className="h-4 w-4 shrink-0" />
            <span>
              Method: {formatPrayerMethodLabel(method)} · Asr: {formatAsrSchoolLabel(asrSchool)}
              {liveResult ? ' · AlAdhan Live' : ' · Offline Calc'}
            </span>
          </div>
          <div className="flex gap-2 mt-2">
            {voice && isSpeechSupported() && (
              <button
                type="button"
                onClick={() => {
                  const lang = resolveVoiceLanguage(voice, language);
                  speakText(
                    buildNextPrayerAnnouncement(
                      next.name,
                      next.time,
                      next.remainingSeconds,
                      schedule,
                      lang,
                      clockFormat
                    ),
                    lang,
                    voice
                  );
                }}
                data-tv-focusable="true"
                className="ink-btn inline-flex min-h-[42px] items-center justify-center gap-1.5 px-3 text-xs font-medium shrink-0"
              >
                <Volume2 className="h-4 w-4" />
                <span>Speak</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenSettings}
              data-tv-focusable="true"
              className="ink-btn min-h-[42px] flex-1 text-xs font-medium"
            >
              Change Location or Method
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

