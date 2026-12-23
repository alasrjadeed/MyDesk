import type { CalendarEvent, DeskNote, DeskStore, LocationConfig } from '../types';

export const PRESET_LOCATIONS: LocationConfig[] = [
  {
    id: 'bahrain',
    city: 'Bahrain',
    country: 'Kingdom of Bahrain',
    icao: 'OBBI',
    iata: 'BAH',
    timeZone: 'Asia/Bahrain',
    lat: 26.2708,
    lon: 50.6336,
    utcOffsetHours: 3,
  },
  {
    id: 'riyadh',
    city: 'Riyadh',
    country: 'Saudi Arabia',
    icao: 'OERK',
    iata: 'RUH',
    timeZone: 'Asia/Riyadh',
    lat: 24.7136,
    lon: 46.6753,
    utcOffsetHours: 3,
  },
  {
    id: 'dubai',
    city: 'Dubai',
    country: 'UAE',
    icao: 'OMDB',
    iata: 'DXB',
    timeZone: 'Asia/Dubai',
    lat: 25.2532,
    lon: 55.3657,
    utcOffsetHours: 4,
  },
  {
    id: 'doha',
    city: 'Doha',
    country: 'Qatar',
    icao: 'OTHH',
    iata: 'DOH',
    timeZone: 'Asia/Qatar',
    lat: 25.2731,
    lon: 51.6081,
    utcOffsetHours: 3,
  },
  {
    id: 'kuwait',
    city: 'Kuwait City',
    country: 'Kuwait',
    icao: 'OKBK',
    iata: 'KWI',
    timeZone: 'Asia/Kuwait',
    lat: 29.2266,
    lon: 47.9689,
    utcOffsetHours: 3,
  },
  {
    id: 'karachi',
    city: 'Karachi',
    country: 'Pakistan',
    icao: 'OPKC',
    iata: 'KHI',
    timeZone: 'Asia/Karachi',
    lat: 24.9065,
    lon: 67.1608,
    utcOffsetHours: 5,
  },
  {
    id: 'lahore',
    city: 'Lahore',
    country: 'Pakistan',
    icao: 'OPLA',
    iata: 'LHE',
    timeZone: 'Asia/Karachi',
    lat: 31.5216,
    lon: 74.4036,
    utcOffsetHours: 5,
  },
  {
    id: 'london',
    city: 'London',
    country: 'United Kingdom',
    icao: 'EGLL',
    iata: 'LHR',
    timeZone: 'Europe/London',
    lat: 51.47,
    lon: -0.4543,
    utcOffsetHours: 0,
  },
  {
    id: 'nyc',
    city: 'New York',
    country: 'United States',
    icao: 'KJFK',
    iata: 'JFK',
    timeZone: 'America/New_York',
    lat: 40.6413,
    lon: -73.7781,
    utcOffsetHours: -5,
  },
  {
    id: 'tokyo',
    city: 'Tokyo',
    country: 'Japan',
    icao: 'RJTT',
    iata: 'HND',
    timeZone: 'Asia/Tokyo',
    lat: 35.5494,
    lon: 139.7798,
    utcOffsetHours: 9,
  },
];

export interface AirportMarker {
  code: string;
  city: string;
  lat: number;
  lon: number;
}

export const GCC_AIRPORTS: AirportMarker[] = [
  { code: 'OBBI', city: 'Bahrain', lat: 26.27, lon: 50.63 },
  { code: 'OTHH', city: 'Doha', lat: 25.27, lon: 51.61 },
  { code: 'OEDF', city: 'Dammam', lat: 26.47, lon: 49.8 },
  { code: 'OKBK', city: 'Kuwait', lat: 29.23, lon: 47.97 },
  { code: 'OMDB', city: 'Dubai', lat: 25.25, lon: 55.37 },
  { code: 'OMAA', city: 'Abu Dhabi', lat: 24.43, lon: 54.65 },
  { code: 'OERK', city: 'Riyadh', lat: 24.96, lon: 46.7 },
  { code: 'OOMS', city: 'Muscat', lat: 23.59, lon: 58.28 },
  { code: 'OTBD', city: 'Al Udeid', lat: 25.12, lon: 51.31 },
  { code: 'OMSJ', city: 'Sharjah', lat: 25.33, lon: 55.52 },
  { code: 'OBKH', city: 'Sakhir', lat: 26.03, lon: 50.59 },
  { code: 'OIIE', city: 'Shiraz', lat: 29.54, lon: 52.59 },
];

export const ISLAMIC_OCCASIONS: Record<string, string> = {
  '1-1': 'Islamic New Year (1 Muharram)',
  '1-9': 'Day of Tasu’a (9 Muharram)',
  '1-10': 'Day of Ashura (10 Muharram)',
  '3-12': 'Mawlid al-Nabi (12 Rabi al-Awwal)',
  '7-27': 'Isra and Mi’raj (27 Rajab)',
  '8-15': 'Mid-Sha’ban (Shab-e-Barat)',
  '9-1': 'Start of Ramadan (1 Ramadan)',
  '9-27': 'Laylat al-Qadr (observed)',
  '10-1': 'Eid al-Fitr (1 Shawwal)',
  '12-8': 'Day of Tarwiyah (8 Dhu al-Hijjah)',
  '12-9': 'Day of Arafah (9 Dhu al-Hijjah)',
  '12-10': 'Eid al-Adha (10 Dhu al-Hijjah)',
};

export const ISLAMIC_HOLIDAY_KEYS = new Set<string>([
  '1-1',
  '3-12',
  '3-17',
  '7-27',
  '9-1',
  '10-1',
  '12-9',
  '12-10',
  '12-18',
]);

export const JAFARI_OCCASIONS: Record<string, string> = {
  // Muharram
  '1-1': 'Beginning of Muharram & Mourning Season',
  '1-2': 'Arrival of Imam Hussain (AS) at Karbala',
  '1-7': 'Water Cut Off in Karbala',
  '1-9': 'Tasua (9 Muharram)',
  '1-10': 'Day of Ashura — Martyrdom of Imam Hussain (AS)',
  '1-25': 'Martyrdom of Imam Zain al-Abidin (AS)',
  // Safar
  '2-20': 'Arba’een (Chehlum) of Imam Hussain (AS)',
  '2-28': 'Demise of Prophet Muhammad (SAWW) & Imam Hassan (AS)',
  '2-29': 'Martyrdom of Imam Ali al-Ridha (AS)',
  // Rabi al-Awwal
  '3-8': 'Martyrdom of Imam Hassan al-Askari (AS)',
  '3-9': 'Start of Imamat of Imam al-Mahdi (AJTF)',
  '3-12': 'Mawlid al-Nabi (Unity Week)',
  '3-17': 'Birth of Prophet Muhammad (SAWW) & Imam Ja’far al-Sadiq (AS)',
  // Rabi al-Thani
  '4-8': 'Birth of Imam Hassan al-Askari (AS)',
  '4-10': 'Demise of Sayyida Fatima al-Ma’sumah (SA)',
  // Jumada al-Ula
  '5-5': 'Birth of Sayyida Zaynab bint Ali (SA)',
  '5-13': 'Martyrdom of Sayyida Fatima al-Zahra (SA) (1st narration)',
  // Jumada al-Akhirah
  '6-3': 'Martyrdom of Sayyida Fatima al-Zahra (SA) (2nd narration)',
  '6-20': 'Birth of Sayyida Fatima al-Zahra (SA)',
  // Rajab
  '7-1': 'Birth of Imam Muhammad al-Baqir (AS)',
  '7-3': 'Martyrdom of Imam Ali al-Hadi (AS)',
  '7-10': 'Birth of Imam Muhammad al-Taqi (AS)',
  '7-13': 'Birth of Imam Ali ibn Abi Talib (AS)',
  '7-15': 'Martyrdom of Sayyida Zaynab bint Ali (SA)',
  '7-25': 'Martyrdom of Imam Musa al-Kazim (AS)',
  '7-27': 'Eid al-Mab’ath (First Revelation / Isra & Mi’raj)',
  // Sha'ban
  '8-3': 'Birth of Imam Hussain (AS)',
  '8-4': 'Birth of Hazrat Abbas ibn Ali (AS)',
  '8-5': 'Birth of Imam Zain al-Abidin (AS)',
  '8-11': 'Birth of Ali Akbar ibn al-Hussain (AS)',
  '8-15': 'Birth of Imam al-Mahdi (AJTF) — Mid-Sha’ban',
  // Ramadan
  '9-1': 'Start of Ramadan (1 Ramadan)',
  '9-10': 'Demise of Sayyida Khadija al-Kubra (SA)',
  '9-15': 'Birth of Imam Hassan al-Mujtaba (AS)',
  '9-19': '1st Night of Qadr & Attack on Imam Ali (AS)',
  '9-21': '2nd Night of Qadr & Martyrdom of Imam Ali (AS)',
  '9-23': '3rd Night of Qadr (Laylat al-Qadr)',
  // Shawwal
  '10-1': 'Eid al-Fitr (1 Shawwal)',
  '10-25': 'Martyrdom of Imam Ja’far al-Sadiq (AS)',
  // Dhu al-Qi'dah
  '11-1': 'Birth of Sayyida Fatima al-Ma’sumah (SA)',
  '11-11': 'Birth of Imam Ali al-Ridha (AS)',
  '11-29': 'Martyrdom of Imam Muhammad al-Taqi (AS)',
  // Dhu al-Hijjah
  '12-7': 'Martyrdom of Imam Muhammad al-Baqir (AS)',
  '12-9': 'Day of Arafah (9 Dhu al-Hijjah)',
  '12-10': 'Eid al-Adha (10 Dhu al-Hijjah)',
  '12-15': 'Birth of Imam Ali al-Hadi (AS)',
  '12-18': 'Eid al-Ghadir (18 Dhu al-Hijjah)',
  '12-24': 'Day of Mubahalah (24 Dhu al-Hijjah)',
};

export function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createStarterEvents(): CalendarEvent[] {
  const today = todayISO();
  return [
    { id: 'ev-1', date: today, time: '10:00', title: 'Team Meeting' },
    { id: 'ev-2', date: today, time: '14:00', title: 'Project Review' },
    { id: 'ev-3', date: today, time: '16:30', title: 'School Pickup' },
    { id: 'ev-4', date: today, time: '20:00', title: 'Qur’an Class' },
  ];
}

export function createStarterNotes(): DeskNote[] {
  const now = Date.now();
  return [
    {
      id: 'n-1',
      title: 'Project Ideas',
      content: 'Personal E-Ink dashboard running across PC, tablet, and Android TV box.\nKeep all data local with fast JSON backup export.',
      updatedAt: now - 3600000,
    },
    {
      id: 'n-2',
      title: 'Arooj Aamir Home Features',
      content: '- Ramadan Daily Sehri, Iftari & Ayat\n- Live Traffic & Nearby Store Deals\n- English, Urdu (اردو) & Arabic (العربية)\n- Prayer Times with live countdown\n- Islamic Calendar & iCal agenda\n- Aviation Radar & live Weather\n- Notes, Calculator, Clock & Settings',
      updatedAt: now - 86400000,
    },
    {
      id: 'n-3',
      title: 'Health & Treatment',
      content: 'Daily hydration check and 30 minute evening walk.\nKeep morning stretching routine consistent.',
      updatedAt: now - 172800000,
    },
    {
      id: 'n-4',
      title: 'Travel Checklist',
      content: 'Passport, charger, power bank, offline maps, and boarding passes saved before departure.',
      updatedAt: now - 259200000,
    },
    {
      id: 'n-5',
      title: 'Local Network Setup',
      content: 'Run npm run build && npx serve dist -l 8080 on PC.\nOpen http://YOUR-PC-IP:8080 on tablet or Android box on the same Wi-Fi.',
      updatedAt: now - 345600000,
    },
  ];
}

export function createDefaultDeskStore(): DeskStore {
  return {
    version: 1,
    settings: {
      deskName: 'Arooj Aamir Home',
      defaultStartup: 'home',
      language: 'en',
      urduTranslation: 'ur.jawadi',
      clockFormat: '24',
      showSeconds: false,
      darkInvert: false,
      einkSimulation: false,
      colorTheme: 'orange',
      customAccent: '#e67c2a',
      tvMode: false,
      displayProfile: 'auto',
      uiScale: 100,
      autoFullScreen: false,
      locationId: 'bahrain',
      customLocation: null,
      prayerMethod: 'MWL',
      asrSchool: 'Standard',
      sehriBufferMinutes: 0,
      voice: {
        enabled: false,
        language: 'auto',
        rate: 0.95,
        prayerReminders: true,
        ramadanReminders: true,
        reminderMinutesBefore: 0,
        hourlyTimeAnnouncement: false,
        voiceNameEn: '',
        voiceNameUr: '',
        voiceNameAr: '',
      },
      showAppsOnHome: {
        ramadan: true,
        quran: true,
        nearby: true,
        radar: true,
        ical: true,
        weather: true,
        clock: true,
        islamic: true,
        prayer: true,
        calculator: true,
        notes: true,
      },
    },
    events: createStarterEvents(),
    notes: createStarterNotes(),
    deals: [],
    weatherCache: null,
  };
}

export function getLocationById(id: string): LocationConfig {
  return PRESET_LOCATIONS.find((l) => l.id === id) ?? PRESET_LOCATIONS[0];
}
