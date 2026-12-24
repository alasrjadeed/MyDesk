import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Car,
  ExternalLink,
  LocateFixed,
  MapPin,
  Plus,
  Search,
  Store,
  Tag,
  Trash2,
  WifiOff,
} from 'lucide-react';
import { TRANSLATIONS } from '../../data/i18n';
import { PRESET_LOCATIONS } from '../../data/presets';
import type { AppLanguage, LocationConfig, SavedDeal } from '../../types';
import { reverseGeocodeCity } from '../../utils/freeApis';

type LiveDeal = {
  id: string;
  name: string;
  brand?: string;
  category?: string;
  store?: string;
  priceBhd?: number;
  wasBhd?: number;
  unit?: string;
  url?: string;
  image?: string;
  validFrom?: string;
  validTo?: string;
  source?: string;
};

interface NearbyTrafficAppProps {
  location: LocationConfig;
  language: AppLanguage;
  isOnline: boolean;
  deals: SavedDeal[];
  onAddDeal: (deal: Omit<SavedDeal, 'id' | 'createdAt'>) => void;
  onDeleteDeal: (id: string) => void;
  onSetCustomLocation: (loc: LocationConfig) => void;
}

type PlaceCategory =
  | 'supermarket'
  | 'shopping_mall'
  | 'restaurant'
  | 'bakery'
  | 'pharmacy'
  | 'cafe';

function estimateUtcOffsetHours(lng: number): number {
  return Math.max(-12, Math.min(14, Math.round(lng / 15)));
}

function buildStaticMapUrl(lat: number, lon: number, zoom: number): string {
  const size = '900x420';
  return `https://staticmap.openstreetmap.de/staticmap.php?center=${lat.toFixed(5)},${lon.toFixed(5)}&zoom=${zoom}&size=${size}&maptype=mapnik&markers=${lat.toFixed(5)},${lon.toFixed(5)},red-pushpin`;
}

export function NearbyTrafficApp({
  location,
  language,
  isOnline,
  deals,
  onAddDeal,
  onDeleteDeal,
  onSetCustomLocation,
}: NearbyTrafficAppProps) {
  const t = TRANSLATIONS[language];

  const [lat, setLat] = useState(location.lat);
  const [lon, setLon] = useState(location.lon);
  const [labelName, setLabelName] = useState(location.city);
  const [labelCountry, setLabelCountry] = useState(location.country);
  const [zoomLevel, setZoomLevel] = useState(12);

  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [syncedMessage, setSyncedMessage] = useState(false);

  // Deal form state
  const [dealStore, setDealStore] = useState('');
  const [dealOffer, setDealOffer] = useState('');
  const [dealDiscount, setDealDiscount] = useState('');
  const [dealValidUntil, setDealValidUntil] = useState('');
  const [dealCategory, setDealCategory] = useState<PlaceCategory>('supermarket');
  const syncedTimerRef = useRef<number | null>(null);

  const [liveDeals, setLiveDeals] = useState<LiveDeal[]>([]);
  const [liveDealsStatus, setLiveDealsStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [dealQuery, setDealQuery] = useState('');
  const [dealScope, setDealScope] = useState<'nearby' | 'all'>('nearby');

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLiveDealsStatus('loading');
      try {
        const res = await fetch('./data/deals.json', { cache: 'no-store' });
        if (!res.ok) throw new Error('Failed to load deals');
        const json = (await res.json()) as { offers?: LiveDeal[] };
        if (cancelled) return;
        setLiveDeals(Array.isArray(json.offers) ? json.offers : []);
        setLiveDealsStatus('ready');
      } catch {
        if (!cancelled) setLiveDealsStatus('error');
      }
    };
    void load();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    setLat(location.lat);
    setLon(location.lon);
    setLabelName(location.city);
    setLabelCountry(location.country);
  }, [location.lat, location.lon, location.city, location.country]);

  useEffect(() => {
    return () => {
      if (syncedTimerRef.current !== null) {
        window.clearTimeout(syncedTimerRef.current);
      }
    };
  }, []);

  const categories: { id: PlaceCategory; label: string; query: string }[] = useMemo(
    () => [
      { id: 'supermarket', label: t.supermarket, query: 'supermarket' },
      { id: 'shopping_mall', label: t.shoppingMall, query: 'shopping mall' },
      { id: 'restaurant', label: t.restaurant, query: 'restaurant' },
      { id: 'bakery', label: t.bakery, query: 'bakery' },
      { id: 'pharmacy', label: t.pharmacy, query: 'pharmacy' },
      { id: 'cafe', label: t.cafe, query: 'cafe' },
    ],
    [t]
  );

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setStatusMsg('GPS is not supported on this device browser.');
      return;
    }
    setStatusMsg('Getting GPS location…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = pos.coords.latitude;
        const nextLon = pos.coords.longitude;
        setLat(nextLat);
        setLon(nextLon);
        setZoomLevel(14);
        setLabelName('My Location');
        setLabelCountry(`${nextLat.toFixed(3)}, ${nextLon.toFixed(3)}`);
        setStatusMsg(null);
        setSyncedMessage(false);
        if (isOnline) {
          void reverseGeocodeCity(nextLat, nextLon, language).then((place) => {
            if (place) {
              setLabelName(place.city);
              if (place.country) setLabelCountry(place.country);
            }
          });
        }
      },
      () => {
        setStatusMsg('Location permission denied or unavailable. Choose a preset city below.');
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
    );
  };

  const handleSearchArea = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;

    // First check offline preset cities
    const localHit = PRESET_LOCATIONS.find(
      (p) =>
        p.city.toLowerCase().includes(q.toLowerCase()) ||
        p.country.toLowerCase().includes(q.toLowerCase())
    );
    if (localHit && !isOnline) {
      setLat(localHit.lat);
      setLon(localHit.lon);
      setLabelName(localHit.city);
      setLabelCountry(localHit.country);
      setStatusMsg(null);
      setSyncedMessage(false);
      return;
    }

    if (!isOnline) {
      setStatusMsg('Offline: pick a preset city below or connect to search worldwide.');
      return;
    }

    setSearching(true);
    setStatusMsg(null);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 8000);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`;
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error('Search failed');
      const items = (await res.json()) as Array<{
        lat: string;
        lon: string;
        display_name?: string;
        name?: string;
      }>;
      if (!items.length) {
        if (localHit) {
          setLat(localHit.lat);
          setLon(localHit.lon);
          setLabelName(localHit.city);
          setLabelCountry(localHit.country);
        } else {
          setStatusMsg('No matching area found. Try a city or neighborhood name.');
        }
        return;
      }
      const hit = items[0];
      const parts = String(hit.display_name ?? '').split(',').map((s) => s.trim());
      setLat(Number(hit.lat));
      setLon(Number(hit.lon));
      setZoomLevel(12);
      setLabelName(hit.name || parts[0] || q);
      setLabelCountry(parts.length > 1 ? parts[parts.length - 1] : '');
      setSyncedMessage(false);
    } catch {
      if (localHit) {
        setLat(localHit.lat);
        setLon(localHit.lon);
        setLabelName(localHit.city);
        setLabelCountry(localHit.country);
      } else {
        setStatusMsg('Could not search online right now. Pick a preset city below.');
      }
    } finally {
      window.clearTimeout(timeoutId);
      setSearching(false);
    }
  };

  const handlePickPreset = (loc: LocationConfig) => {
    setLat(loc.lat);
    setLon(loc.lon);
    setZoomLevel(11);
    setLabelName(loc.city);
    setLabelCountry(loc.country);
    setStatusMsg(null);
    setSyncedMessage(false);
  };

  const handleSyncToDesk = () => {
    const matchedPreset = PRESET_LOCATIONS.find(
      (p) => Math.abs(p.lat - lat) < 0.05 && Math.abs(p.lon - lon) < 0.05
    );
    const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone || location.timeZone;
    const isLocal = labelName === 'My Location';
    const nextLoc: LocationConfig = matchedPreset
      ? matchedPreset
      : {
          id: `custom-${lat.toFixed(3)}-${lon.toFixed(3)}`,
          city: labelName.slice(0, 32),
          country: labelCountry || 'Custom Location',
          icao: 'GPS',
          iata: 'LOC',
          timeZone: isLocal ? browserTz : location.timeZone,
          lat,
          lon,
          utcOffsetHours: isLocal
            ? -new Date().getTimezoneOffset() / 60
            : estimateUtcOffsetHours(lon),
        };
    onSetCustomLocation(nextLoc);
    setSyncedMessage(true);
    if (syncedTimerRef.current !== null) {
      window.clearTimeout(syncedTimerRef.current);
    }
    syncedTimerRef.current = window.setTimeout(() => setSyncedMessage(false), 3000);
  };

  const handleSaveDeal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dealStore.trim() || !dealOffer.trim()) return;
    onAddDeal({
      storeName: dealStore.trim(),
      offer: dealOffer.trim(),
      discount: dealDiscount.trim() || undefined,
      validUntil: dealValidUntil.trim() || undefined,
      category: dealCategory,
    });
    setDealStore('');
    setDealOffer('');
    setDealDiscount('');
    setDealValidUntil('');
  };

  const locationHints = useMemo(() => {
    const raw = `${labelName} ${labelCountry} ${location.city} ${location.country}`.toLowerCase();
    return raw.split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !['the','and','city','area','location','my'].includes(w));
  }, [labelName, labelCountry, location.city, location.country]);

  const filteredLiveDeals = useMemo(() => {
    const q = dealQuery.trim().toLowerCase();
    return liveDeals.filter((d) => {
      const hay = `${d.name ?? ''} ${d.brand ?? ''} ${d.store ?? ''} ${d.category ?? ''}`.toLowerCase();
      if (q && !hay.includes(q)) return false;
      if (dealScope === 'all') return true;
      const inBahrainContext = /bahrain|manama|riffa|muharraq|isa|hamad|sitra|budaiya|hoora|juffair|seef|amwaj|gulf|gcc/.test(locationHints.join(' '));
      if (inBahrainContext) return true;
      return locationHints.some((h) => hay.includes(h));
    }).slice(0, 24);
  }, [liveDeals, dealQuery, dealScope, locationHints]);

  const liveTrafficUrl = `https://www.google.com/maps/@${lat.toFixed(5)},${lon.toFixed(5)},13z/data=!5m1!1e1`;
  const osmFullUrl = `https://www.openstreetmap.org/?mlat=${lat.toFixed(5)}&mlon=${lon.toFixed(5)}#map=14/${lat.toFixed(5)}/${lon.toFixed(5)}`;

  const categoryMapsUrl = (query: string) =>
    `https://www.google.com/maps/search/${encodeURIComponent(query)}/@${lat.toFixed(5)},${lon.toFixed(5)},14z`;

  const categoryDealsUrl = (query: string) =>
    `https://www.google.com/search?q=${encodeURIComponent(`${query} deals offers promotions ${labelName}`)}`;

  return (
    <div className="p-4 sm:p-6 space-y-6">
      {/* Header & Main Actions */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold flex items-center gap-2">
              <MapPin className="h-5 w-5 shrink-0" />
              <span>{t.nearby}</span>
            </h1>
            <p className="text-xs sm:text-sm text-[var(--ink-muted)] mt-0.5">
              {labelName}
              {labelCountry ? ` · ${labelCountry}` : ''} ·{' '}
              <span className="font-mono tabular-nums">
                {lat.toFixed(3)}, {lon.toFixed(3)}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleUseMyLocation}
              data-tv-focusable="true"
              className="ink-btn inline-flex min-h-[40px] items-center gap-1.5 px-3 text-xs sm:text-sm font-medium"
            >
              <LocateFixed className="h-4 w-4 shrink-0" />
              <span>{t.useMyLocation}</span>
            </button>

            <a
              href={liveTrafficUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-tv-focusable="true"
              className="ink-btn-primary inline-flex min-h-[40px] items-center gap-1.5 px-3 text-xs sm:text-sm font-medium"
            >
              <Car className="h-4 w-4 shrink-0" />
              <span>{t.liveTraffic}</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            </a>

            <button
              type="button"
              onClick={handleSyncToDesk}
              data-tv-focusable="true"
              className="ink-btn inline-flex min-h-[40px] items-center gap-1.5 px-3 text-xs sm:text-sm font-medium"
            >
              <MapPin className="h-4 w-4 shrink-0" />
              <span>{syncedMessage ? 'Synced ✓' : t.setAsDeskCity}</span>
            </button>
          </div>
        </div>

        {/* Search Area + Preset Cities (No API Key Required) */}
        <form onSubmit={(e) => void handleSearchArea(e)} className="flex gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="h-4 w-4 absolute top-1/2 -translate-y-1/2 start-3 text-[var(--ink-muted)] pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchLocation}
              className="ink-input min-h-[42px] w-full ps-9 pe-3 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="ink-btn min-h-[42px] px-4 text-sm font-medium shrink-0"
          >
            {searching ? '…' : 'Find'}
          </button>
        </form>

        <div className="flex flex-wrap gap-1.5">
          {PRESET_LOCATIONS.map((p) => {
            const active =
              Math.abs(p.lat - lat) < 0.05 && Math.abs(p.lon - lon) < 0.05;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handlePickPreset(p)}
                className={`min-h-[32px] rounded-lg border-[1.5px] px-2.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[var(--ink-invert-bg)] text-[var(--ink-invert-text)] border-[var(--ink-border)]'
                    : 'bg-[var(--ink-paper)] border-[var(--ink-hairline)] hover:bg-[var(--ink-surface)]'
                }`}
              >
                {p.city}
              </button>
            );
          })}
        </div>

        {statusMsg && (
          <p className="text-xs font-medium text-[var(--ink-muted)]" role="status">
            {statusMsg}
          </p>
        )}
      </div>

      {/* Zero-Key Static OpenStreetMap / Offline Card (no WebGL) */}
      <div className="space-y-2">
        {isOnline ? (
          <div className="relative rounded-xl border-2 border-[var(--ink-border)] overflow-hidden w-full bg-[var(--ink-surface)]">
            <img
              src={buildStaticMapUrl(lat, lon, zoomLevel)}
              alt={`Map of ${labelName}`}
              className="w-full h-[260px] sm:h-[360px] object-cover bg-[var(--ink-surface)]"
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={(e) => {
                const el = e.currentTarget;
                el.style.display = 'none';
                el.parentElement?.querySelector('[data-map-fallback]')?.classList.remove('hidden');
              }}
            />
            <div data-map-fallback className="hidden p-6 text-center text-sm text-[var(--ink-muted)]">
              <p className="font-medium text-[var(--ink-text)]">Map preview unavailable</p>
              <p className="mt-1">Use “{t.openInMaps}” to open the live map.</p>
            </div>
            <div className="absolute bottom-2 left-2 rounded-md bg-[var(--ink-paper)]/95 border border-[var(--ink-hairline)] px-2 py-1 text-[11px] font-medium">
              {labelName} · {lat.toFixed(4)}, {lon.toFixed(4)}
            </div>
          </div>
        ) : (
          <div className="ink-panel p-6 flex flex-col items-center justify-center text-center gap-2 min-h-[200px]">
            <WifiOff className="h-8 w-8 text-[var(--ink-muted)]" />
            <p className="font-display font-bold text-base">
              Offline Mode — {labelName}
            </p>
            <p className="text-xs text-[var(--ink-muted)] max-w-md">
              Coordinates ({lat.toFixed(4)}, {lon.toFixed(4)}) are ready for offline Prayer Times and Ramadan Sehri/Iftari. Connect to view the map, traffic, or store links.
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
          <span>No API key · Static map (works on all devices, no WebGL)</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setZoomLevel((z) => Math.min(18, z + 1))}
              className="ink-btn px-2.5 py-1 text-xs font-medium"
            >
              Zoom +
            </button>
            <button
              type="button"
              onClick={() => setZoomLevel((z) => Math.max(3, z - 1))}
              className="ink-btn px-2.5 py-1 text-xs font-medium"
            >
              Zoom -
            </button>
            <a
              href={osmFullUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-medium inline-flex items-center gap-1"
            >
              {t.openInMaps} <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </div>

      {/* Nearby Store Categories (Direct Key-Free Links) */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold flex items-center gap-2">
          <Store className="h-5 w-5 shrink-0" />
          <span>{t.nearbyStores}</span>
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="ink-tile p-4 flex flex-col justify-between gap-3"
            >
              <div className="font-display font-bold text-base">{cat.label}</div>
              <div className="flex flex-wrap gap-2">
                <a
                  href={categoryMapsUrl(cat.query)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ink-btn inline-flex min-h-[36px] items-center gap-1.5 px-3 text-xs font-medium"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  <span>{t.openInMaps}</span>
                </a>
                <a
                  href={categoryDealsUrl(cat.query)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ink-btn inline-flex min-h-[36px] items-center gap-1.5 px-3 text-xs font-medium"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>{t.searchOffers}</span>
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Live Nearby Deals (from bundled feed) + saved deals */}
      <section className="space-y-4 border-t-2 border-[var(--ink-border)] pt-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Tag className="h-5 w-5 shrink-0" />
              <span>{t.dealsPromos}</span>
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-1">
              Live weekly offers (Bahrain feed) + your saved local deals. Open a deal to see details/source.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setDealScope('nearby')} className={`min-h-[36px] px-3 text-xs font-medium rounded-lg border ${dealScope==='nearby'?'bg-[var(--ink-invert-bg)] text-[var(--ink-invert-text)] border-[var(--ink-border)]':'ink-btn'}`}>Nearby</button>
            <button type="button" onClick={() => setDealScope('all')} className={`min-h-[36px] px-3 text-xs font-medium rounded-lg border ${dealScope==='all'?'bg-[var(--ink-invert-bg)] text-[var(--ink-invert-text)] border-[var(--ink-border)]':'ink-btn'}`}>All</button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 items-center">
          <input
            type="search"
            value={dealQuery}
            onChange={(e) => setDealQuery(e.target.value)}
            placeholder={`Search deals near ${labelName}…`}
            className="ink-input min-h-[42px] px-3 text-sm flex-1 min-w-[220px]"
          />
          <span className="text-xs text-[var(--ink-muted)]">
            {liveDealsStatus === 'loading' ? 'Loading deals…' : liveDealsStatus === 'error' ? 'Deals feed unavailable (saved deals still work).' : `${filteredLiveDeals.length} offers`}
          </span>
        </div>

        {filteredLiveDeals.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filteredLiveDeals.map((deal) => (
              <a
                key={deal.id}
                href={deal.url || '#'}
                target={deal.url ? '_blank' : undefined}
                rel={deal.url ? 'noopener noreferrer' : undefined}
                className="ink-tile p-3.5 flex items-start gap-3 hover:bg-[var(--ink-surface)] transition-colors"
              >
                {deal.image ? (
                  <img src={deal.image} alt="" loading="lazy" className="h-14 w-14 rounded-md object-cover border border-[var(--ink-hairline)] shrink-0 bg-[var(--ink-paper)]" />
                ) : (
                  <div className="h-14 w-14 rounded-md border border-[var(--ink-hairline)] bg-[var(--ink-surface)] shrink-0" />
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display font-bold text-sm leading-tight">{deal.name}</span>
                    {deal.priceBhd ? <span className="rounded-md bg-[var(--ink-invert-bg)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--ink-invert-text)]">{deal.priceBhd} BHD</span> : null}
                  </div>
                  <p className="text-xs text-[var(--ink-muted)] truncate">{deal.store || deal.brand || deal.category || 'Offer'}{deal.validTo ? ` · until ${new Date(deal.validTo).toLocaleDateString()}` : ''}</p>
                  <p className="text-[11px] text-[var(--ink-muted)]">Source: {deal.source || 'feed'} · tap to open</p>
                </div>
                <ExternalLink className="h-4 w-4 text-[var(--ink-muted)] shrink-0 mt-0.5" />
              </a>
            ))}
          </div>
        )}

        <form
          onSubmit={handleSaveDeal}
          className="ink-panel p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
        >
          <input
            type="text"
            value={dealStore}
            onChange={(e) => setDealStore(e.target.value)}
            placeholder={t.storeName}
            required
            className="ink-input min-h-[42px] px-3 text-sm"
          />
          <input
            type="text"
            value={dealOffer}
            onChange={(e) => setDealOffer(e.target.value)}
            placeholder={t.offerDetails}
            required
            className="ink-input min-h-[42px] px-3 text-sm"
          />
          <input
            type="text"
            value={dealDiscount}
            onChange={(e) => setDealDiscount(e.target.value)}
            placeholder={t.discountLabel}
            className="ink-input min-h-[42px] px-3 text-sm"
          />
          <select
            value={dealCategory}
            onChange={(e) => setDealCategory(e.target.value as PlaceCategory)}
            aria-label="Category"
            className="ink-input min-h-[42px] px-2.5 text-sm"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <input
              type="date"
              value={dealValidUntil}
              onChange={(e) => setDealValidUntil(e.target.value)}
              aria-label={t.validUntil}
              className="ink-input min-h-[42px] px-2 text-sm flex-1 min-w-0"
            />
            <button
              type="submit"
              data-tv-focusable="true"
              className="ink-btn-primary inline-flex min-h-[42px] items-center justify-center gap-1.5 px-3.5 text-sm font-medium shrink-0"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </form>

        {deals.length === 0 ? (
          <p className="text-sm text-[var(--ink-muted)] py-2">{t.noDeals}</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {deals.map((deal) => (
              <div
                key={deal.id}
                className="ink-tile p-3.5 flex items-start justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display font-bold text-sm">{deal.storeName}</span>
                    {deal.discount && (
                      <span className="rounded-md bg-[var(--ink-invert-bg)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--ink-invert-text)]">
                        {deal.discount}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-[var(--ink-text)]">{deal.offer}</p>
                  {deal.validUntil && (
                    <p className="text-[11px] font-mono text-[var(--ink-muted)]">
                      {t.validUntil}: {deal.validUntil}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteDeal(deal.id)}
                  aria-label="Delete deal"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg hover:bg-[var(--ink-surface)]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
