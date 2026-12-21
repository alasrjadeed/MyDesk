import { useState } from 'react';
import { Maximize2, Minimize2, Volume2 } from 'lucide-react';
import type { AppLanguage, ClockFormat, VoiceSettings } from '../../types';
import { formatHijri } from '../../utils/hijri';
import {
  buildTimeDateAnnouncement,
  isSpeechSupported,
  resolveVoiceLanguage,
  speakText,
} from '../../utils/voice';

interface ClockAppProps {
  now: Date;
  clockFormat: ClockFormat;
  showSeconds: boolean;
  timeZone: string;
  language?: AppLanguage;
  voice?: VoiceSettings;
}

type ClockViewMode = 'both' | 'digital' | 'analog' | 'desk';

function AnalogFace({ date, size = 180 }: { date: Date; size?: number }) {
  const sec = date.getSeconds();
  const min = date.getMinutes() + sec / 60;
  const hr = (date.getHours() % 12) + min / 60;

  const nums = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const r = 82;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      aria-label="Analog clock"
      className="shrink-0"
    >
      <circle
        cx="100"
        cy="100"
        r="94"
        fill="var(--ink-paper)"
        stroke="var(--ink-border)"
        strokeWidth="3.5"
      />
      {Array.from({ length: 60 }).map((_, i) => {
        const angle = (i * 6 * Math.PI) / 180;
        const isHour = i % 5 === 0;
        const r1 = isHour ? 82 : 86;
        const r2 = 90;
        return (
          <line
            key={i}
            x1={100 + r1 * Math.sin(angle)}
            y1={100 - r1 * Math.cos(angle)}
            x2={100 + r2 * Math.sin(angle)}
            y2={100 - r2 * Math.cos(angle)}
            stroke="var(--ink-border)"
            strokeWidth={isHour ? 2.5 : 1}
          />
        );
      })}
      {nums.map((n, i) => {
        const angle = (i * 30 * Math.PI) / 180;
        const nr = r - 15;
        return (
          <text
            key={n}
            x={100 + nr * Math.sin(angle)}
            y={100 - nr * Math.cos(angle) + 5}
            textAnchor="middle"
            fill="var(--ink-text)"
            fontSize="14"
            fontWeight="700"
            fontFamily="var(--font-mono)"
          >
            {n}
          </text>
        );
      })}
      {/* Hour hand */}
      <line
        x1="100"
        y1="100"
        x2={100 + 46 * Math.sin((hr * 30 * Math.PI) / 180)}
        y2={100 - 46 * Math.cos((hr * 30 * Math.PI) / 180)}
        stroke="var(--ink-border)"
        strokeWidth="5"
        strokeLinecap="round"
      />
      {/* Minute hand */}
      <line
        x1="100"
        y1="100"
        x2={100 + 66 * Math.sin((min * 6 * Math.PI) / 180)}
        y2={100 - 66 * Math.cos((min * 6 * Math.PI) / 180)}
        stroke="var(--ink-border)"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      {/* Second hand */}
      <line
        x1="100"
        y1="108"
        x2={100 + 72 * Math.sin((sec * 6 * Math.PI) / 180)}
        y2={100 - 72 * Math.cos((sec * 6 * Math.PI) / 180)}
        stroke="var(--ink-muted)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="100" cy="100" r="4.5" fill="var(--ink-border)" />
    </svg>
  );
}

export function ClockApp({
  now,
  clockFormat,
  showSeconds,
  timeZone,
  language = 'en',
  voice,
}: ClockAppProps) {
  const [mode, setMode] = useState<ClockViewMode>('both');
  const [isFullscreen, setIsFullscreen] = useState(false);

  const timeString = now.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    ...(showSeconds || mode === 'desk' ? { second: '2-digit' } : {}),
    hour12: clockFormat === '12',
  });

  const greg = now.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const hijri = formatHijri(now);

  const toggleFullScreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Fullscreen may be restricted in sandboxed preview
    }
  };

  return (
    <div className="p-5 sm:p-7 space-y-6">
      <div
        className={`flex flex-col items-center justify-center gap-8 ${
          mode === 'both' ? 'md:flex-row md:justify-around' : ''
        } py-4 sm:py-8`}
      >
        {(mode === 'both' || mode === 'digital' || mode === 'desk') && (
          <div className="text-center space-y-2.5">
            <div
              className={`font-mono tabular-nums font-bold tracking-tight leading-none ${
                mode === 'desk' ? 'text-6xl sm:text-8xl' : 'text-5xl sm:text-7xl'
              }`}
            >
              {timeString}
            </div>
            <p className="text-base sm:text-lg font-medium">{greg}</p>
            <p className="text-sm sm:text-base text-[var(--ink-muted)]">{hijri}</p>
            <p className="text-xs font-mono text-[var(--ink-muted)]">{timeZone}</p>
          </div>
        )}

        {(mode === 'both' || mode === 'analog') && (
          <AnalogFace date={now} size={mode === 'analog' ? 260 : 200} />
        )}
      </div>

      {/* Mode Switch Bar matching screenshot */}
      <div className="flex flex-wrap items-center justify-center gap-2.5 border-t border-[var(--ink-hairline)] pt-5">
        {(
          [
            { id: 'both', label: 'Combined' },
            { id: 'digital', label: 'Digital' },
            { id: 'analog', label: 'Analog' },
            { id: 'desk', label: 'Desk Clock' },
          ] as { id: ClockViewMode; label: string }[]
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setMode(item.id)}
            data-tv-focusable="true"
            className={`min-h-[42px] px-4 text-sm font-medium whitespace-nowrap shrink-0 ${
              mode === item.id ? 'ink-btn-primary' : 'ink-btn'
            }`}
          >
            {item.label}
          </button>
        ))}
        {voice && isSpeechSupported() && (
          <button
            type="button"
            onClick={() => {
              const lang = resolveVoiceLanguage(voice, language);
              speakText(buildTimeDateAnnouncement(now, lang, clockFormat), lang, voice);
            }}
            data-tv-focusable="true"
            className="ink-btn inline-flex min-h-[42px] items-center gap-2 px-4 text-sm font-medium whitespace-nowrap shrink-0"
          >
            <Volume2 className="h-4 w-4" />
            <span>Speak Time</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => void toggleFullScreen()}
          data-tv-focusable="true"
          className="ink-btn inline-flex min-h-[42px] items-center gap-2 px-4 text-sm font-medium whitespace-nowrap shrink-0"
        >
          {isFullscreen ? (
            <>
              <Minimize2 className="h-4 w-4" />
              <span>Exit Full</span>
            </>
          ) : (
            <>
              <Maximize2 className="h-4 w-4" />
              <span>Full Screen</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
