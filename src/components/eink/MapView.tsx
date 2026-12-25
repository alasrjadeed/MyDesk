import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Layers, MapPin } from 'lucide-react';

type MapProvider = 'google' | 'osm';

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

export function MapView({
  lat,
  lon,
  zoom,
  label,
  compact = false,
  onZoomChange,
}: MapViewProps) {
  // Default to OSM raster: plain image tiles work on every device (Android TV box, WebView,
  // phone/tablet/PC) with no WebGL and no embed restrictions. Google is an optional switch.
  const [provider, setProvider] = useState<MapProvider>('osm');
  const [googleFailed, setGoogleFailed] = useState(false);
  const [mapKey, setMapKey] = useState(0);

  useEffect(() => {
    setGoogleFailed(false);
  }, [lat, lon, zoom]);

  const googleEmbedUrl = useMemo(
    () =>
      `https://www.google.com/maps?q=${lat.toFixed(5)},${lon.toFixed(5)}&z=${zoom}&output=embed`,
    [lat, lon, zoom]
  );

  const googleFullUrl = useMemo(
    () => `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(5)},${lon.toFixed(5)}`,
    [lat, lon]
  );

  const tiles = useMemo(() => {
    const z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
    const cx = tileX(lon, z);
    const cy = tileY(lat, z);
    const out: { key: string; url: string }[] = [];
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        const x = cx + dx;
        const y = cy + dy;
        if (y < 0 || y >= 2 ** z) continue;
        const wrappedX = ((x % 2 ** z) + 2 ** z) % 2 ** z;
        out.push({
          key: `${z}-${x}-${y}`,
          url: `https://tile.openstreetmap.org/${z}/${wrappedX}/${y}.png`,
        });
      }
    }
    return out;
  }, [lat, lon, zoom]);

  const showGoogle = provider === 'google' && !googleFailed;
  const heightClass = compact ? 'h-[170px] sm:h-[210px]' : 'h-[260px] sm:h-[360px]';

  return (
    <div className="space-y-2">
      <div
        className={`relative rounded-xl border-2 border-[var(--ink-border)] overflow-hidden w-full bg-[var(--ink-surface)] ${heightClass}`}
      >
        {/* Raster OSM tiles: plain <img>, zero WebGL; acts as fallback and switchable map */}
        <div className="absolute inset-0 grid grid-cols-3 grid-rows-3" aria-hidden={showGoogle}>
          {tiles.map((tile) => (
            <img
              key={tile.key}
              src={tile.url}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ))}
          <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
            <div className="h-7 w-7 rounded-full bg-red-600/90 border-2 border-white shadow-md flex items-center justify-center">
              <MapPin className="h-4 w-4 text-white" />
            </div>
          </div>
        </div>

        {showGoogle && (
          <iframe
            key={`${mapKey}-${lat.toFixed(4)}-${lon.toFixed(4)}-${zoom}`}
            title={`Google Map of ${label}`}
            src={googleEmbedUrl}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            onError={() => setGoogleFailed(true)}
            onLoad={() => {
              // If the embed loads, keep it; if a device blocks embeds the user can switch to OSM.
            }}
            className="absolute inset-0 w-full h-full border-0 bg-[var(--ink-surface)]"
          />
        )}

        <div className="absolute bottom-2 left-2 rounded-md bg-[var(--ink-paper)]/95 border border-[var(--ink-hairline)] px-2 py-1 text-[11px] font-medium max-w-[75%] truncate">
          {label} · {lat.toFixed(4)}, {lon.toFixed(4)}
        </div>
        <div className="absolute top-2 right-2 flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setProvider((p) => (p === 'google' ? 'osm' : 'google'));
              setGoogleFailed(false);
              setMapKey((k) => k + 1);
            }}
            title="Switch between Google Map and raster OpenStreetMap"
            className="rounded-md bg-[var(--ink-paper)]/95 border border-[var(--ink-hairline)] px-2 py-1 text-[10px] font-semibold inline-flex items-center gap-1"
          >
            <Layers className="h-3 w-3" />
            {showGoogle ? 'Google' : 'OSM'}
          </button>
          <button
            type="button"
            onClick={() => onZoomChange(Math.min(MAX_ZOOM, zoom + 1))}
            aria-label="Zoom in"
            className="rounded-md bg-[var(--ink-paper)]/95 border border-[var(--ink-hairline)] px-2 py-1 text-xs font-bold"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => onZoomChange(Math.max(MIN_ZOOM, zoom - 1))}
            aria-label="Zoom out"
            className="rounded-md bg-[var(--ink-paper)]/95 border border-[var(--ink-hairline)] px-2 py-1 text-xs font-bold"
          >
            −
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
        <span>
          {showGoogle
            ? 'Live Google Map · no API key · tap “OSM” for WebGL-free raster map'
            : 'Raster OpenStreetMap tiles · works on all devices, no WebGL'}
        </span>
        <a
          href={googleFullUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-medium inline-flex items-center gap-1"
        >
          Open in Google Maps <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
}
