import { Droplets, Gauge, RefreshCw, Sun, Thermometer, Volume2, Wind } from 'lucide-react';
import type { AppLanguage, LocationConfig, VoiceSettings, WeatherCache } from '../../types';
import {
  buildWeatherAnnouncement,
  isSpeechSupported,
  resolveVoiceLanguage,
  speakText,
} from '../../utils/voice';
import { aqiLabel, weatherCodeLabel, windCompass } from '../../utils/weather';
import { WeatherGlyph } from './WeatherGlyph';

interface WeatherAppProps {
  location: LocationConfig;
  weather: WeatherCache | null;
  loading: boolean;
  error: string | null;
  language?: AppLanguage;
  voice?: VoiceSettings;
  onRefresh: () => void;
}

export function WeatherApp({
  location,
  weather,
  loading,
  error,
  language = 'en',
  voice,
  onRefresh,
}: WeatherAppProps) {
  return (
    <div className="p-5 sm:p-7 space-y-6">
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between border-b-2 border-[var(--ink-border)] pb-6">
        <div className="flex items-center gap-5">
          <WeatherGlyph code={weather?.code ?? 2} className="h-16 w-16 sm:h-20 sm:w-20 shrink-0" />
          <div>
            <div className="font-mono tabular-nums text-5xl sm:text-6xl font-bold leading-none">
              {weather ? `${weather.temp}°C` : '--°C'}
            </div>
            <p className="mt-1.5 text-base font-medium">
              {weather ? weatherCodeLabel(weather.code) : loading ? 'Loading forecast…' : 'Offline'}
            </p>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              {location.city} · {location.country}
              {weather ? ` · Updated ${new Date(weather.fetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-8 gap-y-3 text-sm">
          <div className="flex items-center gap-2">
            <Thermometer className="h-4 w-4 text-[var(--ink-muted)]" />
            <span className="text-[var(--ink-muted)]">Feels Like</span>
            <span className="ml-auto font-mono tabular-nums font-bold">
              {weather ? `${weather.feelsLike}°C` : '--'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Droplets className="h-4 w-4 text-[var(--ink-muted)]" />
            <span className="text-[var(--ink-muted)]">Humidity</span>
            <span className="ml-auto font-mono tabular-nums font-bold">
              {weather ? `${weather.humidity}%` : '--'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Wind className="h-4 w-4 text-[var(--ink-muted)]" />
            <span className="text-[var(--ink-muted)]">Wind</span>
            <span className="ml-auto font-mono tabular-nums font-bold whitespace-nowrap">
              {weather ? `${windCompass(weather.windDirDeg)} ${weather.windKts} kt` : '--'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Gauge className="h-4 w-4 text-[var(--ink-muted)]" />
            <span className="text-[var(--ink-muted)]">Pressure</span>
            <span className="ml-auto font-mono tabular-nums font-bold whitespace-nowrap">
              {weather ? `${weather.pressureHpa} hPa` : '--'}
            </span>
          </div>
        </div>
      </div>

      {/* Live Air Quality & UV Index (Open-Meteo Air Quality API) */}
      {(weather?.aqi !== undefined ||
        weather?.pm25 !== undefined ||
        weather?.uvIndex !== undefined) && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="ink-panel px-4 py-3 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--ink-muted)]">Air Quality (AQI)</span>
            <span className="font-mono tabular-nums text-sm font-bold">
              {weather.aqi !== undefined ? `${weather.aqi} · ${aqiLabel(weather.aqi)}` : '--'}
            </span>
          </div>
          <div className="ink-panel px-4 py-3 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--ink-muted)]">PM2.5</span>
            <span className="font-mono tabular-nums text-sm font-bold">
              {weather.pm25 !== undefined ? `${weather.pm25} µg/m³` : '--'}
            </span>
          </div>
          <div className="ink-panel px-4 py-3 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-muted)]">
              <Sun className="h-3.5 w-3.5" /> UV Index
            </span>
            <span className="font-mono tabular-nums text-sm font-bold">
              {weather.uvIndex !== undefined ? weather.uvIndex : '--'}
            </span>
          </div>
        </div>
      )}

      {/* 7-Day Forecast */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold">7-Day Forecast</h2>
          <div className="flex items-center gap-2">
            {voice && isSpeechSupported() && (
              <button
                type="button"
                onClick={() => {
                  const lang = resolveVoiceLanguage(voice, language);
                  speakText(buildWeatherAnnouncement(location, weather, lang), lang, voice);
                }}
                data-tv-focusable="true"
                className="ink-btn inline-flex min-h-[38px] items-center gap-2 px-3.5 text-xs font-medium whitespace-nowrap shrink-0"
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>Speak</span>
              </button>
            )}
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              data-tv-focusable="true"
              className="ink-btn inline-flex min-h-[38px] items-center gap-2 px-3.5 text-xs font-medium whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? 'Updating…' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        {error && (
          <p className="text-xs text-[var(--ink-muted)]">
            {error} Showing cached local data if available.
          </p>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
          {weather && weather.daily.length > 0 ? (
            weather.daily.map((day) => {
              const dt = new Date(`${day.date}T12:00:00`);
              const label = dt.toLocaleDateString('en-GB', { weekday: 'short' });
              return (
                <div
                  key={day.date}
                  className="ink-panel flex flex-col items-center justify-center gap-1.5 px-2 py-3.5 text-center"
                >
                  <span className="text-xs font-bold">{label}</span>
                  <WeatherGlyph code={day.code} className="h-7 w-7 my-0.5" />
                  <span className="font-mono tabular-nums text-sm font-bold">{day.maxTemp}°</span>
                  <span className="font-mono tabular-nums text-xs text-[var(--ink-muted)]">
                    {day.minTemp}°
                  </span>
                </div>
              );
            })
          ) : (
            <div className="col-span-full py-6 text-center text-sm text-[var(--ink-muted)]">
              Connect to the internet and tap Refresh to load the 7-day forecast for {location.city}.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
