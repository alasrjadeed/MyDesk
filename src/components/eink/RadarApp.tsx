import { useEffect, useMemo, useState } from 'react';
import { Gauge, Plane, RefreshCw, TowerControl, Wind } from 'lucide-react';
import { GCC_AIRPORTS } from '../../data/presets';
import type { LocationConfig, WeatherCache } from '../../types';
import { windCompass } from '../../utils/weather';
import { WeatherGlyph } from './WeatherGlyph';

interface RadarAppProps {
  location: LocationConfig;
  weather: WeatherCache | null;
}

interface AircraftBlip {
  id: string;
  callsign: string;
  lat: number;
  lon: number;
  heading: number;
  altFt: number;
  onGround: boolean;
}

// Bounding box for GCC radar scope centered around Bahrain / Arabian Gulf
const LAT_MIN = 22.8;
const LAT_MAX = 30.2;
const LON_MIN = 46.0;
const LON_MAX = 56.5;

function project(lat: number, lon: number): { x: number; y: number } {
  const x = ((lon - LON_MIN) / (LON_MAX - LON_MIN)) * 600;
  const y = ((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * 380;
  return { x, y };
}

function generateOfflineTraffic(seedOffset: number): AircraftBlip[] {
  const templates = [
    { callsign: 'GFA002', lat: 26.8, lon: 50.1, heading: 310, altFt: 28000, onGround: false },
    { callsign: 'QTR118', lat: 25.7, lon: 51.9, heading: 120, altFt: 19500, onGround: false },
    { callsign: 'UAE204', lat: 25.8, lon: 54.4, heading: 285, altFt: 36000, onGround: false },
    { callsign: 'SVA520', lat: 26.2, lon: 48.8, heading: 75, altFt: 32000, onGround: false },
    { callsign: 'KAC101', lat: 28.4, lon: 48.9, heading: 155, altFt: 34000, onGround: false },
    { callsign: 'ETD408', lat: 24.9, lon: 53.6, heading: 300, altFt: 29000, onGround: false },
    { callsign: 'GFA512', lat: 26.32, lon: 50.65, heading: 180, altFt: 0, onGround: true },
    { callsign: 'FDB904', lat: 25.35, lon: 55.25, heading: 320, altFt: 14000, onGround: false },
    { callsign: 'OMA612', lat: 24.2, lon: 55.9, heading: 290, altFt: 38000, onGround: false },
    { callsign: 'MEA426', lat: 27.9, lon: 51.4, heading: 210, altFt: 33000, onGround: false },
    { callsign: 'GFA214', lat: 26.27, lon: 50.63, heading: 120, altFt: 0, onGround: true },
    { callsign: 'QTR814', lat: 25.27, lon: 51.61, heading: 160, altFt: 0, onGround: true },
  ];

  return templates.map((t, i) => {
    if (t.onGround) return { id: `sim-${i}`, ...t };
    const rad = (t.heading * Math.PI) / 180;
    const step = (seedOffset % 30) * 0.02;
    return {
      id: `sim-${i}`,
      ...t,
      lat: t.lat + Math.cos(rad) * step,
      lon: t.lon + Math.sin(rad) * step,
    };
  });
}

export function RadarApp({ location, weather }: RadarAppProps) {
  const [aircraft, setAircraft] = useState<AircraftBlip[]>(() => generateOfflineTraffic(0));
  const [source, setSource] = useState<'offline' | 'live'>('offline');
  const [loading, setLoading] = useState(false);
  const [tick, setTick] = useState(0);

  // Subtle movement in offline simulation mode
  useEffect(() => {
    if (source !== 'offline') return;
    const id = window.setInterval(() => {
      setTick((t) => t + 1);
    }, 3500);
    return () => window.clearInterval(id);
  }, [source]);

  useEffect(() => {
    if (source !== 'offline') return;
    setAircraft(generateOfflineTraffic(tick));
  }, [tick, source]);

  const tryFetchLive = async () => {
    setLoading(true);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 8000);
    try {
      const url = `https://opensky-network.org/api/states/all?lamin=${LAT_MIN}&lomin=${LON_MIN}&lamax=${LAT_MAX}&lomax=${LON_MAX}`;
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error('Rate limited or unavailable');
      const json = await res.json();
      const states = Array.isArray(json.states) ? json.states : [];
      const parsed: AircraftBlip[] = states
        .slice(0, 48)
        .map((s: (string | number | boolean | null)[], i: number) => ({
          id: String(s[0] ?? `live-${i}`),
          callsign: String(s[1] ?? '').trim() || 'FLT',
          lon: Number(s[5]),
          lat: Number(s[6]),
          onGround: Boolean(s[8]),
          heading: Number(s[10] ?? 0),
          altFt: Math.round(Number(s[7] ?? 0) * 3.281),
        }))
        .filter((b: AircraftBlip) => Number.isFinite(b.lat) && Number.isFinite(b.lon));

      if (parsed.length > 0) {
        setAircraft(parsed);
        setSource('live');
      } else {
        setSource('offline');
        setAircraft(generateOfflineTraffic(tick));
      }
    } catch {
      setSource('offline');
      setAircraft(generateOfflineTraffic(tick));
    } finally {
      window.clearTimeout(timeoutId);
      setLoading(false);
    }
  };

  const airborneCount = useMemo(
    () => aircraft.filter((a) => !a.onGround).length,
    [aircraft]
  );
  const groundCount = useMemo(
    () => aircraft.filter((a) => a.onGround).length,
    [aircraft]
  );
  const centerPt = project(26.27, 50.63);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 divide-y-2 lg:divide-y-0 lg:divide-x-2 divide-[var(--ink-border)]">
      {/* Left Info Column matching screenshot */}
      <div className="lg:col-span-4 p-5 space-y-5 flex flex-col justify-between">
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--ink-muted)]">
            <span>{source === 'live' ? 'Live OpenSky Feed' : 'Offline Radar Demo'}</span>
            <button
              type="button"
              onClick={() => void tryFetchLive()}
              disabled={loading}
              className="ink-btn inline-flex min-h-[34px] items-center gap-1.5 px-2.5 text-xs font-medium"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? 'Syncing' : 'Live'}</span>
            </button>
          </div>

          <div className="divide-y divide-[var(--ink-hairline)] border-y border-[var(--ink-border)]">
            <div className="flex items-center justify-between py-2.5">
              <span className="inline-flex items-center gap-2 text-sm">
                <Plane className="h-4 w-4" /> Airborne
              </span>
              <span className="font-mono tabular-nums text-lg font-bold">{airborneCount}</span>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="inline-flex items-center gap-2 text-sm">
                <TowerControl className="h-4 w-4" /> Ground
              </span>
              <span className="font-mono tabular-nums text-lg font-bold">{groundCount}</span>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="inline-flex items-center gap-2 text-sm">
                <TowerControl className="h-4 w-4" /> Airports
              </span>
              <span className="font-mono tabular-nums text-lg font-bold">{GCC_AIRPORTS.length}</span>
            </div>
          </div>
        </div>

        {/* Selected Airport Weather Card */}
        <div className="ink-panel p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-display text-sm font-bold">
              {location.iata} ({location.icao})
            </span>
            <span className="text-xs text-[var(--ink-muted)]">{location.city}</span>
          </div>
          <div className="flex items-center gap-3">
            <WeatherGlyph code={weather?.code ?? 2} className="h-9 w-9 shrink-0" />
            <span className="font-mono tabular-nums text-2xl font-bold">
              {weather ? `${weather.temp}°C` : '--°C'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-[var(--ink-muted)]">
            <span className="inline-flex items-center gap-1">
              <Wind className="h-3.5 w-3.5" />
              {weather ? `${windCompass(weather.windDirDeg)} ${weather.windKts} kt` : '-- kt'}
            </span>
            <span className="inline-flex items-center gap-1">
              <Gauge className="h-3.5 w-3.5" />
              {weather ? `${weather.pressureHpa} hPa` : '-- hPa'}
            </span>
          </div>
        </div>
      </div>

      {/* Right SVG Radar Scope */}
      <div className="lg:col-span-8 p-4 sm:p-5 bg-[var(--ink-surface)]/40">
        <div className="overflow-hidden rounded-xl border-2 border-[var(--ink-border)] bg-[var(--ink-paper)]">
          <svg
            viewBox="0 0 600 380"
            className="w-full h-auto block"
            role="img"
            aria-label="GCC Aviation Radar Scope"
          >
            {/* Subtle Range Rings centered on Bahrain */}
            {[70, 145, 225, 310].map((r) => (
              <circle
                key={r}
                cx={centerPt.x}
                cy={centerPt.y}
                r={r}
                fill="none"
                stroke="var(--ink-hairline)"
                strokeWidth="1.25"
                strokeDasharray="5 5"
              />
            ))}

            {/* Crosshair axes */}
            <line
              x1={centerPt.x}
              y1="0"
              x2={centerPt.x}
              y2="380"
              stroke="var(--ink-hairline)"
              strokeWidth="1"
              strokeDasharray="3 6"
            />
            <line
              x1="0"
              y1={centerPt.y}
              x2="600"
              y2={centerPt.y}
              stroke="var(--ink-hairline)"
              strokeWidth="1"
              strokeDasharray="3 6"
            />

            {/* Simplified coastline silhouettes */}
            <path
              d="M0,120 L80,145 L160,180 L215,215 L230,275 L255,315 L310,330 L385,315 L445,280 L525,250 L600,260 L600,380 L0,380 Z"
              fill="var(--ink-surface)"
              stroke="var(--ink-hairline)"
              strokeWidth="1.5"
            />
            <path
              d="M170,0 L270,55 L360,95 L455,140 L565,175 L600,185 L600,0 Z"
              fill="var(--ink-surface)"
              stroke="var(--ink-hairline)"
              strokeWidth="1.5"
            />

            {/* Airport Markers */}
            {GCC_AIRPORTS.map((ap) => {
              const p = project(ap.lat, ap.lon);
              const isPrimary = ap.code === 'OBBI';
              if (p.x < 10 || p.x > 590 || p.y < 10 || p.y > 370) return null;
              return (
                <g key={ap.code} transform={`translate(${p.x}, ${p.y})`}>
                  <circle
                    r={isPrimary ? 5.5 : 3.5}
                    fill={isPrimary ? 'var(--ink-border)' : 'var(--ink-paper)'}
                    stroke="var(--ink-border)"
                    strokeWidth="1.8"
                  />
                  {['OBBI', 'OTHH', 'OEDF', 'OKBK', 'OMDB'].includes(ap.code) && (
                    <text
                      y={isPrimary ? -12 : -9}
                      textAnchor="middle"
                      fill="var(--ink-text)"
                      fontSize={isPrimary ? '12' : '10'}
                      fontWeight={isPrimary ? '700' : '600'}
                      fontFamily="var(--font-mono)"
                    >
                      {isPrimary ? `${ap.city.toUpperCase()} (${ap.code})` : `${ap.city} ${ap.code}`}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Aircraft Icons */}
            {aircraft
              .filter((a) => !a.onGround)
              .map((blip) => {
                const p = project(blip.lat, blip.lon);
                if (p.x < 8 || p.x > 592 || p.y < 8 || p.y > 372) return null;
                return (
                  <g
                    key={blip.id}
                    transform={`translate(${p.x}, ${p.y}) rotate(${blip.heading})`}
                  >
                    <path
                      d="M0,-9 L2,-2 L9,2 L9,4 L2,2 L1.5,7 L4,9 L4,10 L0,9 L-4,10 L-4,9 L-1.5,7 L-2,2 L-9,4 L-9,2 L-2,-2 Z"
                      fill="var(--ink-border)"
                    />
                  </g>
                );
              })}

            {/* Distance Scale Bar */}
            <g transform="translate(465, 355)">
              <line x1="0" y1="0" x2="110" y2="0" stroke="var(--ink-border)" strokeWidth="2" />
              <line x1="0" y1="-4" x2="0" y2="4" stroke="var(--ink-border)" strokeWidth="2" />
              <line x1="55" y1="-4" x2="55" y2="4" stroke="var(--ink-border)" strokeWidth="1.5" />
              <line x1="110" y1="-4" x2="110" y2="4" stroke="var(--ink-border)" strokeWidth="2" />
              <text x="0" y="-8" textAnchor="middle" fill="var(--ink-text)" fontSize="9" fontFamily="var(--font-mono)">0</text>
              <text x="55" y="-8" textAnchor="middle" fill="var(--ink-text)" fontSize="9" fontFamily="var(--font-mono)">100</text>
              <text x="110" y="-8" textAnchor="middle" fill="var(--ink-text)" fontSize="9" fontFamily="var(--font-mono)">200 km</text>
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
}
