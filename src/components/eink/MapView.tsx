import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Layers, MapPin } from 'lucide-react';

type MapProvider = 'osmde' | 'osmfr';

interface MapViewProps {
  lat: number;
  lon: number;
  zoom: number;
  label: string;
  compact?: boolean;
  onZoomChange: (nextZoom: number) => void;
}

const MIN_ZOOM = 3;
const MAX_ZOOM = 18;

function tileX(lon: number, zoom: number): number {
  return Math.floor(((lon + 180) / 360) * 2 ** zoom);
}

function tileY(lat: number, zoom: number): number {
  const rad = (Math.max(-85, Math.min(85, lat)) * Math.PI) / 180;
  return Math.floor(
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * 2 ** zoom
  );
}

function tileUrl(provider: MapProvider, z: number, x: number, y: number): string {
  if (provider === 'osmfr') return `https://tile.openstreetmap.fr/hot/${z}/${x}/${y}.png`;
  // Policy-safe default: openstreetmap.de (avoids tile.openstreetmap.org usage-policy block images)
  return `https://tile.openstreetmap.de/${z}/${x}/${y}.png`;
}

export function MapView({
  lat,
  lon,
  zoom,
  label,
  compact = false,
  onZoomChange,
}: MapViewProps) {
  const [provider, setProvider] = useState<MapProvider>('osmde');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [lat, lon, zoom, provider]);

  const googleFullUrl = useMemo(
    () => `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(5)},${lon.toFixed(5)}`,
    [lat, lon]
  );
  const osmFullUrl = useMemo(
    () => `https://www.openstreetmap.org/?mlat=${lat.toFixed(5)}&mlon=${lon.toFixed(5)}#map=${Math.round(zoom)}/${lat.toFixed(5)}/${lon.toFixed(5)}`,
    [lat, lon, zoom]
  );

  const tiles = useMemo(() => {
    const z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(zoom)));
    const cx = tileX(lon, z);
    const cy = tileY(lat, z);
    const out: { key: string; url: string }[] = [];
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const x = cx + dx;
        const y = cy + dy;
        if (y < 0 || y >= 2 ** z) continue;
        const wrappedX = ((x % 2 ** z) + 2 ** z) % 2 ** z;
        out.push({
          key: `${provider}-${z}-${wrappedX}-${y}-${dx}-${dy}`,
          url: tileUrl(provider, z, wrappedX, y),
        });
      }
    }
    return out;
  }, [lat, lon, zoom, provider]);

  const heightClass = compact ? 'h-[170px] sm:h-[210px]' : 'h-[260px] sm:h-[360px]';

  return (
    <div className="space-y-2">
      <div
        className={`relative rounded-xl border-2 border-[var(--ink-border)] overflow-hidden w-full bg-[var(--ink-surface)] ${heightClass}`}
      >
        <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 bg-[var(--ink-surface)]">
          {tiles.map((tile) => (
            <img
              key={tile.key}
              src={tile.url}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => {
                if (!failed) {
                  setFailed(true);
                  setProvider((p) => (p === 'osmde' ? 'osmfr' : 'osmde'));
                }
              }}
              className="w-full h-full object-cover bg-[var(--ink-surface)]"
            />
          ))}
          <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
            <div className="h-7 w-7 rounded-full bg-red-600/90 border-2 border-white shadow-md flex items-center justify-center">
              <MapPin className="h-4 w-4 text-white" />
            </div>
          </div>
        </div>

        <div className="absolute bottom-2 left-2 rounded-md bg-[var(--ink-paper)]/95 border border-[var(--ink-hairline)] px-2 py-1 text-[11px] font-medium max-w-[75%] truncate">
          {label} · {lat.toFixed(4)}, {lon.toFixed(4)}
        </div>
        <div className="absolute top-2 right-2 flex items-center gap-1">
          <button
            type="button"
            onClick={() => { setFailed(false); setProvider((p) => (p === 'osmde' ? 'osmfr' : 'osmde')); }}
            title="Switch map tile source"
            className="rounded-md bg-[var(--ink-paper)]/95 border border-[var(--ink-hairline)] px-2 py-1 text-[10px] font-semibold inline-flex items-center gap-1"
          >
            <Layers className="h-3 w-3" />
            {provider === 'osmde' ? 'Map A' : 'Map B'}
          </button>
          <button
            type="button"
            onClick={() => onZoomChange(Math.min(MAX_ZOOM, Math.round(zoom) + 1))}
            aria-label="Zoom in"
            className="rounded-md bg-[var(--ink-paper)]/95 border border-[var(--ink-hairline)] px-2 py-1 text-xs font-bold"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => onZoomChange(Math.max(MIN_ZOOM, Math.round(zoom) - 1))}
            aria-label="Zoom out"
            className="rounded-md bg-[var(--ink-paper)]/95 border border-[var(--ink-hairline)] px-2 py-1 text-xs font-bold"
          >
            −
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
        <span>
          Free map tiles (no key, no embed). ©{' '}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline">
            OpenStreetMap
          </a>
        </span>
        <span className="inline-flex items-center gap-3">
          <a href={osmFullUrl} target="_blank" rel="noopener noreferrer" className="underline font-medium inline-flex items-center gap-1">
            OpenStreetMap <ExternalLink className="h-3 w-3" />
          </a>
          <a href={googleFullUrl} target="_blank" rel="noopener noreferrer" className="underline font-medium inline-flex items-center gap-1">
            Google Maps <ExternalLink className="h-3 w-3" />
          </a>
        </span>
      </div>
    </div>
  );
}
