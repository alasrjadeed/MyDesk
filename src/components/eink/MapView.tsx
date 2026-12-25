import { useMemo } from 'react';
import { ExternalLink, MapPin } from 'lucide-react';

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

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

export function MapView({
  lat,
  lon,
  zoom,
  label,
  compact = false,
  onZoomChange,
}: MapViewProps) {
  const safeZoom = clamp(Math.round(zoom), MIN_ZOOM, MAX_ZOOM);
  // Small bbox around the point; keeps the marker centered (no sliced/tiled misalignment).
  const delta = 0.45 / Math.pow(2, Math.max(0, safeZoom - 10));
  const left = lon - delta;
  const right = lon + delta;
  const top = lat + delta * 0.7;
  const bottom = lat - delta * 0.7;

  const osmEmbedUrl = useMemo(() => {
    const bbox = [left, bottom, right, top].map((n) => n.toFixed(6)).join('%2C');
    return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat.toFixed(6)}%2C${lon.toFixed(6)}`;
  }, [lat, lon, left, right, top, bottom]);

  const osmFullUrl = useMemo(
    () => `https://www.openstreetmap.org/?mlat=${lat.toFixed(5)}&mlon=${lon.toFixed(5)}#map=${safeZoom}/${lat.toFixed(5)}/${lon.toFixed(5)}`,
    [lat, lon, safeZoom]
  );
  const googleFullUrl = useMemo(
    () => `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(5)},${lon.toFixed(5)}`,
    [lat, lon]
  );

  const heightClass = compact ? 'h-[170px] sm:h-[210px]' : 'h-[260px] sm:h-[360px]';

  return (
    <div className="space-y-2">
      <div
        className={`relative rounded-xl border-2 border-[var(--ink-border)] overflow-hidden w-full bg-[var(--ink-surface)] ${heightClass}`}
      >
        <iframe
          title={`Map of ${label}`}
          src={osmEmbedUrl}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          className="absolute inset-0 w-full h-full border-0 bg-[var(--ink-surface)]"
        />

        <div className="pointer-events-none absolute top-2 left-2 rounded-md bg-[var(--ink-paper)]/95 border border-[var(--ink-hairline)] px-2 py-1 text-[11px] font-medium max-w-[75%] truncate inline-flex items-center gap-1">
          <MapPin className="h-3 w-3 shrink-0" />
          <span className="truncate">{label} · {lat.toFixed(4)}, {lon.toFixed(4)}</span>
        </div>
        <div className="absolute top-2 right-2 flex items-center gap-1">
          <button
            type="button"
            onClick={() => onZoomChange(clamp(safeZoom + 1, MIN_ZOOM, MAX_ZOOM))}
            aria-label="Zoom in"
            className="rounded-md bg-[var(--ink-paper)]/95 border border-[var(--ink-hairline)] px-2 py-1 text-xs font-bold"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => onZoomChange(clamp(safeZoom - 1, MIN_ZOOM, MAX_ZOOM))}
            aria-label="Zoom out"
            className="rounded-md bg-[var(--ink-paper)]/95 border border-[var(--ink-hairline)] px-2 py-1 text-xs font-bold"
          >
            −
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
        <span>
          Free OpenStreetMap (no key, no WebGL). ©{' '}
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
