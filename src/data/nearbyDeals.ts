export type RegionId =
  | 'kuwait'
  | 'bahrain'
  | 'saudi'
  | 'uae'
  | 'qatar'
  | 'oman'
  | 'pakistan'
  | 'other';

export type LocalDeal = {
  id: string;
  name: string;
  store: string;
  category: string;
  area: string;
  lat: number;
  lon: number;
  mapUrl: string;
  dealUrl: string;
  source: string;
  priceLabel?: string;
  image?: string;
  url?: string;
};

const REGION_KEYWORDS: Record<Exclude<RegionId, 'other'>, RegExp> = {
  kuwait: /kuwait|salmiya|hawalli|fahaheel|mishref|jahra|sharq|salwa|riqqa|al\s*rai|farwaniya|mahboula|abu\s*halifa/i,
  bahrain: /bahrain|manama|riffa|muharraq|seef|juffair|hoora|budaiya|sitra|amwaj|isa\s*town|hamad\s*town/i,
  saudi: /saudi|riyadh|jeddah|dammam|khobar|dhahran|mecca|makkah|medina|madinah|abha|tabuk/i,
  uae: /uae|emirates|dubai|abu\s*dhabi|sharjah|ajman|al\s*ain|fujairah|ras\s*al\s*khaimah/i,
  qatar: /qatar|doha|lusail|al\s*wakrah|khor|umm\s*salal|madinat\s*khalifa/i,
  oman: /oman|muscat|salalah|sohar|nizwa|see\b/i,
  pakistan: /pakistan|karachi|lahore|islamabad|rawalpindi|faisalabad|multan|peshawar/i,
};

export function detectRegion(
  text: string,
  lat?: number,
  lon?: number
): RegionId {
  for (const [region, pattern] of Object.entries(REGION_KEYWORDS)) {
    if (pattern.test(text)) return region as RegionId;
  }
  if (typeof lat === 'number' && typeof lon === 'number') {
    if (lat >= 28.4 && lat <= 30.2 && lon >= 46.4 && lon <= 48.5) return 'kuwait';
    if (lat >= 25.6 && lat <= 26.9 && lon >= 50.2 && lon <= 50.9) return 'bahrain';
    if (lat >= 24.3 && lat <= 26.4 && lon >= 50.6 && lon <= 51.8) return 'qatar';
    if (lat >= 22.4 && lat <= 26.3 && lon >= 51.4 && lon <= 56.6) return 'uae';
    if (lat >= 16 && lat <= 32.5 && lon >= 34.4 && lon <= 55.8) return 'saudi';
    if (lat >= 16.5 && lat <= 26.6 && lon >= 52 && lon <= 60) return 'oman';
    if (lat >= 23 && lat <= 37.5 && lon >= 60.5 && lon <= 77.5) return 'pakistan';
  }
  return 'other';
}

export function regionLabel(region: RegionId): string {
  switch (region) {
    case 'kuwait':
      return 'Kuwait';
    case 'bahrain':
      return 'Bahrain';
    case 'saudi':
      return 'Saudi Arabia';
    case 'uae':
      return 'UAE';
    case 'qatar':
      return 'Qatar';
    case 'oman':
      return 'Oman';
    case 'pakistan':
      return 'Pakistan';
    default:
      return 'your area';
  }
}

function mapSearchUrl(name: string, lat: number, lon: number): string {
  return `https://www.google.com/maps/search/${encodeURIComponent(name)}/@${lat.toFixed(5)},${lon.toFixed(5)},15z`;
}

function dealSearchUrl(name: string, city: string, country: string): string {
  const where = [city, country].filter(Boolean).join(' ');
  return `https://www.google.com/search?q=${encodeURIComponent(
    `${name} deals offers promotions ${where} ${new Date().getMonth() + 1}/${new Date().getFullYear()}`
  )}`;
}

type PlaceSeed = {
  id: string;
  name: string;
  store: string;
  category: string;
  area: string;
  lat: number;
  lon: number;
};

const KUWAIT_PLACES: PlaceSeed[] = [
  { id: 'kw-avenues', name: 'The Avenues Mall', store: 'The Avenues Mall', category: 'Mall', area: 'Al Rai / Shuwaikh', lat: 29.2889, lon: 47.9684 },
  { id: 'kw-marina', name: 'Marina Mall & Marina Crescent', store: 'Marina Mall', category: 'Mall', area: 'Salmiya', lat: 29.363, lon: 47.982 },
  { id: 'kw-360', name: '360 Mall', store: '360 Mall', category: 'Mall', area: 'Zabriya / Al Rai', lat: 29.2873, lon: 48.045 },
  { id: 'kw-hamra', name: 'Al Hamra Mall & Tower', store: 'Al Hamra Mall', category: 'Mall', area: 'Salmiya', lat: 29.3766, lon: 47.9865 },
  { id: 'kw-arraya', name: 'Arraya Center', store: 'Arraya Center', category: 'Mall', area: 'Sharq', lat: 29.3748, lon: 47.9782 },
  { id: 'kw-fanar', name: 'Al Fanar Mall', store: 'Al Fanar Mall', category: 'Mall', area: 'Salmiya', lat: 29.355, lon: 48.0205 },
  { id: 'kw-boulevard', name: 'The Boulevard', store: 'The Boulevard', category: 'Mall', area: 'Salmiya', lat: 29.3705, lon: 48.0069 },
  { id: 'kw-kout', name: 'Al Kout Mall', store: 'Al Kout Mall', category: 'Mall', area: 'Fahaheel', lat: 29.2603, lon: 48.0924 },
  { id: 'kw-souq', name: 'Souq Sharq', store: 'Souq Sharq', category: 'Mall', area: 'Sharq', lat: 29.3695, lon: 47.9843 },
  { id: 'kw-lulu', name: 'LuLu Hypermarket Kuwait', store: 'LuLu Hypermarket', category: 'Supermarket', area: 'Al Rai / Fahaheel / Salmiya', lat: 29.2895, lon: 47.9595 },
  { id: 'kw-carrefour', name: 'Carrefour Kuwait', store: 'Carrefour', category: 'Supermarket', area: 'Marina Mall / The Avenues', lat: 29.3631, lon: 47.9824 },
  { id: 'kw-sultan', name: 'The Sultan Center', store: 'The Sultan Center', category: 'Supermarket', area: 'Salmiya / Al Hamra', lat: 29.3761, lon: 47.9856 },
  { id: 'kw-jarir', name: 'Jarir Bookstore Kuwait', store: 'Jarir Bookstore', category: 'Electronics', area: 'The Avenues / 360 Mall', lat: 29.2882, lon: 47.9672 },
  { id: 'kw-extra', name: 'Extra Stores (Alghanim)', store: 'Extra', category: 'Electronics', area: 'Salmiya / Al Rai', lat: 29.3655, lon: 47.986 },
  { id: 'kw-homecentre', name: 'Home Centre Kuwait', store: 'Home Centre', category: 'Home', area: 'The Avenues / Marina Mall', lat: 29.2892, lon: 47.969 },
  { id: 'kw-hm', name: 'H&M Kuwait', store: 'H&M', category: 'Fashion', area: 'The Avenues / 360 Mall', lat: 29.2885, lon: 47.968 },
  { id: 'kw-zara', name: 'Zara Kuwait', store: 'Zara', category: 'Fashion', area: 'The Avenues / Marina Mall', lat: 29.2887, lon: 47.9688 },
];

const BAHRAIN_PLACES: PlaceSeed[] = [
  { id: 'bh-citycentre', name: 'City Centre Bahrain', store: 'City Centre Bahrain', category: 'Mall', area: 'Seef', lat: 26.2505, lon: 50.5468 },
  { id: 'bh-seef', name: 'Seef Mall', store: 'Seef Mall', category: 'Mall', area: 'Seef', lat: 26.2544, lon: 50.545 },
  { id: 'bh-mall', name: 'The Mall of Bahrain', store: 'The Mall of Bahrain', category: 'Mall', area: 'Manama', lat: 26.232, lon: 50.584 },
  { id: 'bh-lulu', name: 'LuLu Hypermarket Bahrain', store: 'LuLu Hypermarket', category: 'Supermarket', area: 'Manama / Seef', lat: 26.239, lon: 50.575 },
  { id: 'bh-sultan', name: 'The Sultan Center Bahrain', store: 'The Sultan Center', category: 'Supermarket', area: 'Seef', lat: 26.2502, lon: 50.5478 },
];

const GENERIC_CATEGORIES = ['Shopping Malls', 'Supermarkets', 'Electronics Stores', 'Fashion Stores', 'Restaurants', 'Pharmacies'];

export function getRegionDeals(
  region: RegionId,
  city: string,
  country: string,
  currentLat: number,
  currentLon: number
): LocalDeal[] {
  const seeds =
    region === 'kuwait'
      ? KUWAIT_PLACES
      : region === 'bahrain'
        ? BAHRAIN_PLACES
        : [];

  const placeDeals: LocalDeal[] = seeds.map((p) => ({
    id: p.id,
    name: `${p.name} — Deals & Offers`,
    store: p.store,
    category: p.category,
    area: p.area,
    lat: p.lat,
    lon: p.lon,
    mapUrl: mapSearchUrl(p.store, p.lat, p.lon),
    dealUrl: dealSearchUrl(`${p.store} deals`, city, country || regionLabel(region)),
    source: region === 'kuwait' ? 'Kuwait malls & stores' : 'Bahrain malls & stores',
  }));

  // Always include live location-based search cards, especially for other regions
  const genericDeals: LocalDeal[] = GENERIC_CATEGORIES.map((cat) => ({
    id: `live-${region}-${cat.toLowerCase().replace(/\s+/g, '-')}`,
    name: `${cat} near ${city || regionLabel(region)}`,
    store: cat,
    category: cat,
    area: city || regionLabel(region),
    lat: currentLat,
    lon: currentLon,
    mapUrl: mapSearchUrl(cat, currentLat, currentLon),
    dealUrl: dealSearchUrl(cat, city, country),
    source: 'Live map + offers search',
  }));

  return [...placeDeals, ...genericDeals];
}
