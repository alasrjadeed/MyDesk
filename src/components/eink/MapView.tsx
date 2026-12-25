import { useMemo, useState } from 'react';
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
const IMG_W = 900;
const IMG_H = 500;

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

function mercatorY(lat: number): number {
  const r = (clamp(lat, -85, 85) * Math.PI) / 180;
  return Math.log(Math.tan(Math.PI / 4 + r / 2));
}

function inverseMercatorY(y: number): number {
  return ((2 * Math.atan(Math.exp(y)) - Math.PI / 2) * 180) / Math.PI;
}

export function MapView({
  lat,
  lon,
  zoom,
  label,
  compact = false,
  onZoomChange,
}: MapViewProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const safeZoom = clamp(Math.round(zoom), MIN_ZOOM, MAX_ZOOM);
  const height = compact ? 400 : 500;

  // Single raster map image: no WebGL, no MapLibre, no sliced tiles, no API key.
  // Esri World Street Map export returns one PNG centered exactly on (lat, lon).
  const mapUrl = useMemo(() => {
    const worldUnitsPerPx = 1 / (256 * 2 ** safeZoom);
    const halfX = (IMG_W / 2) * worldUnitsPerPx * 360;
    const centerY = mercatorY(lat);
    const halfY = (height / 2) * worldUnitsPerPx; // in mercator radians
    const north = inverseMercatorY(centerY + halfY);
    const south = inverseMercatorY(centerY - halfY);
    const bbox = [
      (lon - halfX).toFixed(6),
      south.toFixed(6),
      (lon + halfX).toFixed(6),
      north.toFixed(6),
    ].join(',');
    return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/export?bbox=${bbox}&bboxSR=4326&size=${IMG_W},${height}&imageSR=4326&format=png&f=image`;
  }, [lat, lon, safeZoom, height]);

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
        {imageFailed ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center text-xs text-[var(--ink-muted)]">
            <MapPin className="h-7 w-7" />
            <p>Map image unavailable offline. Use the links below to open the location.</p>
          </div>
        ) : (
          <img
            key={mapUrl}
            src={mapUrl}
            alt={`Map of ${label}`}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="absolute inset-0 w-full h-full object-cover bg-[var(--ink-surface)]"
          />
        )}

        {!imageFailed && (
          <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-full">
            <div className="h-7 w-7 rounded-full bg-red-600/90 border-2 border-white shadow-md flex items-center justify-center">
              <MapPin className="h-4 w-4 text-white" />
            </div>
          </div>
        )}

        <div className="pointer-events-none absolute top-2 left-2 rounded-md bg-[var(--ink-paper)]/95 border border-[var(--ink-hairline)] px-2 py-1 text-[11px] font-medium max-w-[75%] truncate inline-flex items-center gap-1">
          <MapPin className="h-3 w-3 shrink-0" />
          <span className="truncate">{label} · {lat.toFixed(4)}, {lon.toFixed(4)}</span>
        </div>
        <div className="absolute top-2 right-2 flex items-center gap-1">
          <button
            type="button"
            onClick={() => { setImageFailed(false); onZoomChange(clamp(safeZoom + 1, MIN_ZOOM, MAX_ZOOM)); }}
            aria-label="Zoom in"
            className="rounded-md bg-[var(--ink-paper)]/95 border border-[var(--ink-hairline)] px-2 py-1 text-xs font-bold"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => { setImageFailed(false); onZoomChange(clamp(safeZoom - 1, MIN_ZOOM, MAX_ZOOM)); }}
            aria-label="Zoom out"
            className="rounded-md bg-[var(--ink-paper)]/95 border border-[var(--ink-hairline)] px-2 py-1 text-xs font-bold"
          >
            −
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
        <span>
          Free single-image map (no WebGL, no key). Map data © Esri, HERE, Garmin, OpenStreetMap contributors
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
