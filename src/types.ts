export type AppRoute =
  | 'home'
  | 'ramadan'
  | 'quran'
  | 'nearby'
  | 'radar'
  | 'ical'
  | 'weather'
  | 'clock'
  | 'islamic'
  | 'prayer'
  | 'calculator'
  | 'notes'
  | 'settings';

export type AppLanguage = 'en' | 'ur' | 'ar';
export type VoiceLanguage = 'auto' | AppLanguage;
export type PrayerMethod = 'MWL' | 'UmmAlQura' | 'ISNA' | 'Karachi' | 'Egyptian' | 'Jafari';
export type AsrSchool = 'Standard' | 'Hanafi' | 'Jafari';
export type ClockFormat = '12' | '24';

export interface VoiceSettings {
  enabled: boolean;
  language: VoiceLanguage;
  rate: number;
  prayerReminders: boolean;
  ramadanReminders: boolean;
  reminderMinutesBefore: number;
  hourlyTimeAnnouncement: boolean;
  voiceNameEn: string;
  voiceNameUr: string;
  voiceNameAr: string;
}

export interface LocationConfig {
  id: string;
  city: string;
  country: string;
  icao: string;
  iata: string;
  timeZone: string;
  lat: number;
  lon: number;
  utcOffsetHours: number;
}

export interface CalendarEvent {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  title: string;
}

export interface DeskNote {
  id: string;
  title: string;
  content: string;
  updatedAt: number;
}

export interface SavedDeal {
  id: string;
  storeName: string;
  offer: string;
  discount?: string;
  validUntil?: string;
  category: string;
  createdAt: number;
}

export interface WeatherDay {
  date: string;
  code: number;
  maxTemp: number;
  minTemp: number;
}

export interface WeatherCache {
  locationId: string;
  fetchedAt: number;
  temp: number;
  feelsLike: number;
  humidity: number;
  windKts: number;
  windDirDeg: number;
  pressureHpa: number;
  code: number;
  daily: WeatherDay[];
  aqi?: number;
  pm25?: number;
  uvIndex?: number;
  isFallback?: boolean;
}

export type DisplayProfile =
  | 'auto'
  | 'mobile'
  | 'tablet'
  | 'desktop'
  | 'tv720'
  | 'tv1080'
  | 'tv4k';

export type UrduTranslationId =
  | 'ur.jawadi'
  | 'ur.najafi'
  | 'ur.jalandhry'
  | 'ur.ahmedali'
  | 'ur.kanzuliman'
  | 'ur.qadri'
  | 'ur.maududi'
  | 'ur.junagarhi';

export type ColorTheme = 'orange' | 'ink' | 'oled' | 'custom';

export interface DeskSettings {
  deskName: string;
  defaultStartup:
    | 'home'
    | 'ramadan'
    | 'quran'
    | 'nearby'
    | 'clock'
    | 'weather'
    | 'prayer'
    | 'ical'
    | 'notes';
  language: AppLanguage;
  urduTranslation: UrduTranslationId;
  clockFormat: ClockFormat;
  showSeconds: boolean;
  darkInvert: boolean;
  einkSimulation: boolean;
  colorTheme: ColorTheme;
  customAccent: string;
  tvMode: boolean;
  displayProfile: DisplayProfile;
  uiScale: number;
  autoFullScreen: boolean;
  locationId: string;
  customLocation: LocationConfig | null;
  prayerMethod: PrayerMethod;
  asrSchool: AsrSchool;
  sehriBufferMinutes: number;
  voice: VoiceSettings;
  showAppsOnHome: Record<string, boolean>;
}

export interface DeskStore {
  version: number;
  settings: DeskSettings;
  events: CalendarEvent[];
  notes: DeskNote[];
  deals: SavedDeal[];
  weatherCache: WeatherCache | null;
}
