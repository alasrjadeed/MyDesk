import { PRESET_LOCATIONS } from '../data/presets';
import type { AppLanguage, LocationConfig } from '../types';
import { reverseGeocodeCity } from './freeApis';

function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const rad = Math.PI / 180;
  const dLat = (bLat - aLat) * rad;
  const dLon = (bLon - aLon) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Match GPS coordinates to a nearby preset (e.g. Manama -> Bahrain). */
export function nearestPresetForCoords(lat: number, lon: number, maxKm = 80): LocationConfig | null {
  let best: LocationConfig | null = null;
  let bestKm = maxKm;
  for (const preset of PRESET_LOCATIONS) {
    const km = distanceKm(lat, lon, preset.lat, preset.lon);
    if (km < bestKm) {
      bestKm = km;
      best = preset;
    }
  }
  return best;
}

export function buildGpsLocation(
  lat: number,
  lon: number,
  city?: string,
  country?: string
): LocationConfig {
  const preset = nearestPresetForCoords(lat, lon);
  if (preset) return preset;
  return {
    id: `gps-${lat.toFixed(3)}-${lon.toFixed(3)}`,
    city: (city || 'My Location').slice(0, 32),
    country: country || 'GPS Location',
    icao: 'GPS',
    iata: 'LOC',
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Bahrain',
    lat,
    lon,
    utcOffsetHours: -new Date().getTimezoneOffset() / 60,
  };
}

/** Free, key-less device GPS detection with optional reverse-geocoded city name. */
export async function detectGpsLocation(language: AppLanguage): Promise<LocationConfig | null> {
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) return null;
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lon = Number(pos.coords.longitude.toFixed(5));
        const preset = nearestPresetForCoords(lat, lon);
        if (preset) {
          resolve(preset);
          return;
        }
        void reverseGeocodeCity(lat, lon, language).then((place) => {
          resolve(buildGpsLocation(lat, lon, place?.city, place?.country));
        });
      },
      () => resolve(null),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
    );
  });
}
