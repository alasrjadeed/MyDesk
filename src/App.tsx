import { useCallback, useEffect, useRef, useState } from 'react';import {
  ArrowLeft,
  BookOpen,
  Calculator,
  Calendar,
  Clock,
  CloudSun,
  Home,
  MapPin,
  Moon,
  MoonStar,
  Plane,
  Settings,
  StickyNote,
  Sun,
  Timer,
  Volume2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { CalculatorApp } from './components/eink/CalculatorApp';
import { ClockApp } from './components/eink/ClockApp';
import { HomeScreen } from './components/eink/HomeScreen';
import { ICalApp } from './components/eink/ICalApp';
import { IslamicCalendarApp } from './components/eink/IslamicCalendarApp';
import { NearbyTrafficApp } from './components/eink/NearbyTrafficApp';
import { rememberUrduAudioChoice } from './utils/quranPrefs';
import { NotesApp } from './components/eink/NotesApp';
import { PrayerTimesApp } from './components/eink/PrayerTimesApp';
import { QuranApp } from './components/eink/QuranApp';
import { RadarApp } from './components/eink/RadarApp';
import { RamadanApp } from './components/eink/RamadanApp';
import { SettingsApp } from './components/eink/SettingsApp';
import { WeatherApp } from './components/eink/WeatherApp';
import { OfflineIndicator } from './components/OfflineIndicator';
import { TRANSLATIONS, isRTL } from './data/i18n';
import { createDefaultDeskStore, getLocationById } from './data/presets';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import type {
  AppLanguage,
  AppRoute,
  DeskNote,
  DeskSettings,
  DeskStore,
  DisplayProfile,
  LocationConfig,
  SavedDeal,
} from './types';

const PROFILE_WIDTH_CLASS: Record<DisplayProfile, string> = {
  auto: 'max-w-5xl',
  mobile: 'max-w-[430px]',
  tablet: 'max-w-3xl',
  desktop: 'max-w-6xl',
  tv720: 'max-w-6xl',
  tv1080: 'max-w-[1440px]',
  tv4k: 'max-w-[1720px]',
};

const PROFILE_BASE_SCALE: Record<DisplayProfile, number> = {
  auto: 100,
  mobile: 95,
  tablet: 100,
  desktop: 100,
  tv720: 108,
  tv1080: 118,
  tv4k: 135,
};
import { loadDeskStore, saveDeskStore } from './utils/deskStorage';
import {
  captureSessionFromUrl,
  getSession,
  getSyncMeta,
  hashStore,
  isLocalClean,
  isSyncConfigured,
  pullRemoteStore,
  pushRemoteStore,
  setSyncMeta,
} from './utils/supabaseSync';
import { detectGpsLocation } from './utils/geoLocation';
import { fetchLivePrayerTimes } from './utils/freeApis';
import { getHijriParts } from './utils/hijri';
import {
  calculatePrayerTimes,
  getNextPrayer,
  type PrayerSchedule,
} from './utils/prayer';
import {
  buildPrayerReminderAnnouncement,
  buildQuickBriefingAnnouncement,
  buildRamadanReminderAnnouncement,
  buildTimeDateAnnouncement,
  isSpeechSupported,
  resolveVoiceLanguage,
  speakText,
  stopSpeaking,
} from './utils/voice';
import { fetchLiveWeather } from './utils/weather';

const VALID_ROUTES: AppRoute[] = [
  'home',
  'ramadan',
  'quran',
  'nearby',
  'radar',
  'ical',
  'weather',
  'clock',
  'islamic',
  'prayer',
  'calculator',
  'notes',
  'settings',
];

const LANG_ORDER: AppLanguage[] = ['en', 'ur', 'ar'];
const LANG_SHORT: Record<AppLanguage, string> = {
  en: 'EN',
  ur: 'اردو',
  ar: 'ع',
};

function parseRouteFromHash(fallback: AppRoute): AppRoute {
  const cleaned = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  return VALID_ROUTES.includes(cleaned as AppRoute) ? (cleaned as AppRoute) : fallback;
}

export default function App() {
  const [store, setStore] = useState<DeskStore>(loadDeskStore);
  const [route, setRoute] = useState<AppRoute>(() =>
    parseRouteFromHash(loadDeskStore().settings.defaultStartup)
  );
  const [now, setNow] = useState(() => new Date());
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const livePrayerRef = useRef<{ dayKey: string; schedule: PrayerSchedule } | null>(null);
  const spokenAlertsRef = useRef<Set<string>>(new Set());
  const isOnline = useOnlineStatus();
  const storeRef = useRef(store);
  storeRef.current = store;
  const syncPushInFlightRef = useRef(false);
  const [initialSyncDone, setInitialSyncDone] = useState(false);

  const location = store.settings.customLocation ?? getLocationById(store.settings.locationId);
  const isJafariCalendar =
    store.settings.prayerMethod === 'Jafari' || store.settings.asrSchool === 'Jafari';
  const t = TRANSLATIONS[store.settings.language];
  const displayDeskName = store.settings.deskName?.trim() || t.appName;

  useEffect(() => {
    document.title = `${displayDeskName} — Personal Desktop Companion`;
  }, [displayDeskName]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    saveDeskStore(store);
  }, [store]);

  // Push the latest local store if it differs from the last synced copy.
  // Silent on failure: MyDesk is offline-first and local use must never break.
  const pushLatestStore = useCallback(async () => {
    if (!isSyncConfigured() || syncPushInFlightRef.current) return;
    syncPushInFlightRef.current = true;
    try {
      const session = await getSession();
      if (!session) return;
      let snapshot = storeRef.current;
      while (hashStore(snapshot) !== getSyncMeta()?.lastSyncedHash) {
        const updatedAt = await pushRemoteStore(snapshot);
        setSyncMeta(session.userId, updatedAt, snapshot);
        if (hashStore(storeRef.current) === hashStore(snapshot)) break;
        snapshot = storeRef.current;
      }
    } catch {
      // Offline or server error: the next change (or Sync now) retries.
    } finally {
      syncPushInFlightRef.current = false;
    }
  }, []);

  // One-time cloud sync on startup. Conflict rule: never overwrite unsynced
  // local edits. Remote is applied only when it is newer than the last sync
  // and local is unchanged since then; with no sync history, local seeds an
  // empty cloud, and an existing cloud copy is left for the manual
  // Pull/Push buttons in Settings to resolve.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        if (captureSessionFromUrl()) setRoute('settings');
        if (!isSyncConfigured()) return;
        const session = await getSession();
        if (!session || cancelled) return;
        const meta = getSyncMeta();
        const ownMeta =
          meta && (!meta.userId || meta.userId === session.userId) ? meta : null;
        const remote = await pullRemoteStore();
        if (cancelled) return;
        if (!ownMeta) {
          if (!remote) {
            const snapshot = storeRef.current;
            const updatedAt = await pushRemoteStore(snapshot);
            if (!cancelled) setSyncMeta(session.userId, updatedAt, snapshot);
          }
          return;
        }
        if (
          remote &&
          remote.updatedAt > ownMeta.lastSyncedUpdatedAt &&
          isLocalClean(storeRef.current, ownMeta)
        ) {
          setStore(remote.store);
          setSyncMeta(session.userId, remote.updatedAt, remote.store);
        }
      } catch {
        // Silent: local data remains authoritative until sync succeeds.
      } finally {
        if (!cancelled) setInitialSyncDone(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-push local changes, debounced. Only after the startup sync has
  // run, and only once this device has sync history, so a first sign-in on
  // a fresh device can never clobber the cloud copy by accident.
  useEffect(() => {
    if (!initialSyncDone || !isSyncConfigured()) return;
    const meta = getSyncMeta();
    if (!meta || isLocalClean(store, meta)) return;
    const id = window.setTimeout(() => {
      void pushLatestStore();
    }, 2500);
    return () => window.clearTimeout(id);
  }, [store, initialSyncDone, pushLatestStore]);

  // Default location always follows device GPS when permission is granted.
  useEffect(() => {
    let cancelled = false;
    void detectGpsLocation(store.settings.language).then((gps) => {
      if (cancelled || !gps) return;
      setStore((prev) => {
        const current = prev.settings.customLocation ?? getLocationById(prev.settings.locationId);
        if (Math.abs(current.lat - gps.lat) < 0.01 && Math.abs(current.lon - gps.lon) < 0.01) {
          return prev;
        }
        return {
          ...prev,
          settings: { ...prev.settings, customLocation: gps },
        };
      });
    });
    return () => {
      cancelled = true;
    };
    // Run once at startup; manual location changes in Settings remain active for the session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!window.location.hash) {
      window.history.replaceState(null, '', `#${route}`);
    }
    const onHash = () => setRoute(parseRouteFromHash('home'));
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const navigate = useCallback((next: AppRoute) => {
    if (window.location.hash !== `#${next}`) {
      window.location.hash = `#${next}`;
    }
    setRoute(next);
  }, []);

  const isTvProfile =
    store.settings.tvMode ||
    store.settings.displayProfile === 'tv720' ||
    store.settings.displayProfile === 'tv1080' ||
    store.settings.displayProfile === 'tv4k';

  useEffect(() => {
    if (!isTvProfile) return;
    // When entering a screen on TV, focus the first actionable item.
    const id = window.setTimeout(() => {
      const first = Array.from(
        document.querySelectorAll<HTMLElement>('[data-tv-focusable="true"]')
      ).find((el) => el.offsetParent !== null);
      if (first && document.activeElement === document.body) {
        first.focus({ preventScroll: true });
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, [isTvProfile, route]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', store.settings.darkInvert);
    root.classList.toggle('eink-sim', store.settings.einkSimulation);
    root.classList.toggle('tv-mode', isTvProfile);
    root.dataset.theme = store.settings.colorTheme || 'orange';
    root.style.setProperty('--custom-accent', store.settings.customAccent || '#e67c2a');
    root.lang = store.settings.language;
    root.dir = isRTL(store.settings.language) ? 'rtl' : 'ltr';

    const profileScale = PROFILE_BASE_SCALE[store.settings.displayProfile] ?? 100;
    const userScale =
      Number.isFinite(store.settings.uiScale) && store.settings.uiScale >= 75
        ? store.settings.uiScale
        : 100;
    const combinedScale =
      store.settings.displayProfile === 'auto'
        ? userScale
        : Math.round((profileScale * userScale) / 100);
    root.style.fontSize = `${Math.max(12, Math.min(28, (16 * combinedScale) / 100))}px`;

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      const theme = store.settings.colorTheme || 'orange';
      const dark = store.settings.darkInvert;
      const accent = store.settings.customAccent || '#e67c2a';
      const content =
        theme === 'oled' ? '#000000'
        : theme === 'custom' ? (dark ? '#1b1917' : '#181614')
        : theme === 'ink' ? (dark ? '#191816' : '#181614')
        : (dark ? '#1b1917' : '#181614');
      metaTheme.setAttribute('content', content);
      void accent; // accent used by CSS vars; meta uses bar tone for browser chrome
    }
  }, [
    store.settings.darkInvert,
    store.settings.einkSimulation,
    store.settings.colorTheme,
    store.settings.customAccent,
    isTvProfile,
    store.settings.displayProfile,
    store.settings.uiScale,
    store.settings.language,
  ]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const typing = tag === 'input' || tag === 'textarea' || tag === 'select';
      if (typing) return;

      if (e.key === 'Escape' && route !== 'home') {
        navigate('home');
        return;
      }

      if (
        isTvProfile &&
        (e.key === 'ArrowRight' ||
          e.key === 'ArrowLeft' ||
          e.key === 'ArrowDown' ||
          e.key === 'ArrowUp')
      ) {
        const focusables = Array.from(
          document.querySelectorAll<HTMLElement>('[data-tv-focusable="true"]')
        ).filter((el) => el.offsetParent !== null);
        if (focusables.length === 0) return;
        const idx = document.activeElement
          ? focusables.indexOf(document.activeElement as HTMLElement)
          : -1;
        if (idx === -1) {
          e.preventDefault();
          focusables[0].focus();
          return;
        }
        const cur = focusables[idx].getBoundingClientRect();
        const cx = cur.left + cur.width / 2;
        const cy = cur.top + cur.height / 2;
        let best: HTMLElement | null = null;
        let bestScore = Infinity;

        for (let i = 0; i < focusables.length; i++) {
          if (i === idx) continue;
          const r = focusables[i].getBoundingClientRect();
          const dx = r.left + r.width / 2 - cx;
          const dy = r.top + r.height / 2 - cy;
          const ok =
            (e.key === 'ArrowRight' && dx > 12) ||
            (e.key === 'ArrowLeft' && dx < -12) ||
            (e.key === 'ArrowDown' && dy > 12) ||
            (e.key === 'ArrowUp' && dy < -12);
          if (!ok) continue;
          const primary =
            e.key === 'ArrowRight' || e.key === 'ArrowLeft' ? Math.abs(dx) : Math.abs(dy);
          const secondary =
            e.key === 'ArrowRight' || e.key === 'ArrowLeft' ? Math.abs(dy) : Math.abs(dx);
          const score = primary + secondary * 2.5;
          if (score < bestScore) {
            bestScore = score;
            best = focusables[i];
          }
        }
        if (best) {
          e.preventDefault();
          best.focus();
          best.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [route, navigate, isTvProfile]);

  const refreshWeather = useCallback(async () => {
    setWeatherLoading(true);
    setWeatherError(null);
    try {
      const fresh = await fetchLiveWeather(location);
      setStore((prev) => ({ ...prev, weatherCache: fresh }));
    } catch {
      setWeatherError('Could not reach live weather.');
    } finally {
      setWeatherLoading(false);
    }
  }, [location]);

  useEffect(() => {
    const cache = store.weatherCache;
    const isFresh =
      cache &&
      cache.locationId === location.id &&
      Date.now() - cache.fetchedAt < 30 * 60 * 1000;
    if (!isFresh && isOnline) {
      void refreshWeather();
    }
  }, [location.id, isOnline, refreshWeather]);

  // Keep live AlAdhan schedule cached for accurate automatic voice reminders
  const todayDayKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}_${location.id}_${store.settings.prayerMethod}_${store.settings.asrSchool}`;
  useEffect(() => {
    let active = true;
    void fetchLivePrayerTimes(
      now,
      location,
      store.settings.prayerMethod,
      store.settings.asrSchool
    ).then((res) => {
      if (active && res?.schedule) {
        livePrayerRef.current = { dayKey: todayDayKey, schedule: res.schedule };
      }
    });
    return () => {
      active = false;
    };
  }, [todayDayKey, location.lat, location.lon, store.settings.prayerMethod, store.settings.asrSchool]);

  // Automatic voice reminder scheduler (Prayer times, Ramadan Sehri/Iftari, Hourly Time & Date)
  useEffect(() => {
    const voice = store.settings.voice;
    if (!voice?.enabled || !isSpeechSupported()) return;

    const lang = resolveVoiceLanguage(voice, store.settings.language);
    const nowMs = now.getTime();
    const minBefore = Math.max(0, Number(voice.reminderMinutesBefore) || 0);
    const leadMs = minBefore * 60000;
    const dateStamp = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;

    const fireOnce = (key: string, text: string) => {
      if (spokenAlertsRef.current.has(key)) return;
      spokenAlertsRef.current.add(key);
      speakText(text, lang, voice, { chime: true });
    };

    // 1. Hourly Time & Date announcement
    if (voice.hourlyTimeAnnouncement && now.getMinutes() === 0 && now.getSeconds() < 45) {
      const hourKey = `hourly_${dateStamp}_${now.getHours()}`;
      fireOnce(hourKey, buildTimeDateAnnouncement(now, lang, store.settings.clockFormat));
      return;
    }

    const schedule =
      livePrayerRef.current?.dayKey === todayDayKey
        ? livePrayerRef.current.schedule
        : calculatePrayerTimes(
            now,
            location,
            store.settings.prayerMethod,
            store.settings.asrSchool
          );

    const isRamadan = getHijriParts(now).month === 9;
    const sehriEnd = new Date(
      schedule.fajr.getTime() - Math.max(0, store.settings.sehriBufferMinutes) * 60000
    );
    const iftari = schedule.maghrib;

    // 2. Ramadan Sehri & Iftari automatic alerts
    if (voice.ramadanReminders && isRamadan) {
      const sehriTrigger = sehriEnd.getTime() - leadMs;
      if (nowMs >= sehriTrigger && nowMs < sehriTrigger + 60000) {
        fireOnce(
          `sehri_${dateStamp}_${minBefore}`,
          buildRamadanReminderAnnouncement(
            'sehri',
            sehriEnd,
            lang,
            minBefore,
            store.settings.clockFormat
          )
        );
        return;
      }
      const iftariTrigger = iftari.getTime() - leadMs;
      if (nowMs >= iftariTrigger && nowMs < iftariTrigger + 60000) {
        fireOnce(
          `iftari_${dateStamp}_${minBefore}`,
          buildRamadanReminderAnnouncement(
            'iftari',
            iftari,
            lang,
            minBefore,
            store.settings.clockFormat
          )
        );
        return;
      }
    }

    // 3. Prayer time reminders (Fajr, Dhuhr, Asr, Maghrib, Isha)
    if (voice.prayerReminders) {
      const entries: { name: string; time: Date }[] = [
        { name: 'Fajr', time: schedule.fajr },
        { name: 'Dhuhr', time: schedule.dhuhr },
        { name: 'Asr', time: schedule.asr },
        { name: 'Maghrib', time: schedule.maghrib },
        { name: 'Isha', time: schedule.isha },
      ];
      for (const p of entries) {
        if (voice.ramadanReminders && isRamadan && p.name === 'Maghrib') continue;
        const trigger = p.time.getTime() - leadMs;
        if (nowMs >= trigger && nowMs < trigger + 60000) {
          fireOnce(
            `prayer_${dateStamp}_${p.name}_${minBefore}`,
            buildPrayerReminderAnnouncement(
              p.name,
              p.time,
              lang,
              minBefore,
              store.settings.clockFormat
            )
          );
          break;
        }
      }
    }
  }, [now, location, store.settings, todayDayKey]);

  const updateSettings = (patch: Partial<DeskSettings>) => {
    setStore((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const cycleLanguage = () => {
    const idx = LANG_ORDER.indexOf(store.settings.language);
    const next = LANG_ORDER[(idx + 1) % LANG_ORDER.length];
    updateSettings({ language: next });
  };

  const handleSetCustomLocation = (loc: LocationConfig) => {
    updateSettings({ customLocation: loc });
  };

  const handleAddEvent = (date: string, time: string, title: string) => {
    setStore((prev) => ({
      ...prev,
      events: [...prev.events, { id: `ev-${Date.now()}`, date, time, title }],
    }));
  };

  const handleDeleteEvent = (id: string) => {
    setStore((prev) => ({
      ...prev,
      events: prev.events.filter((e) => e.id !== id),
    }));
  };

  const handleCreateNote = (): DeskNote => {
    const note: DeskNote = {
      id: `n-${Date.now()}`,
      title: 'Untitled Note',
      content: '',
      updatedAt: Date.now(),
    };
    setStore((prev) => ({ ...prev, notes: [note, ...prev.notes] }));
    return note;
  };

  const handleUpdateNote = (id: string, patch: { title?: string; content?: string }) => {
    setStore((prev) => ({
      ...prev,
      notes: prev.notes.map((n) =>
        n.id === id ? { ...n, ...patch, updatedAt: Date.now() } : n
      ),
    }));
  };

  const handleDeleteNote = (id: string) => {
    setStore((prev) => ({ ...prev, notes: prev.notes.filter((n) => n.id !== id) }));
  };

  const handleAddDeal = (deal: Omit<SavedDeal, 'id' | 'createdAt'>) => {
    const next: SavedDeal = {
      ...deal,
      id: `deal-${Date.now()}`,
      createdAt: Date.now(),
    };
    setStore((prev) => ({ ...prev, deals: [next, ...prev.deals] }));
  };

  const handleDeleteDeal = (id: string) => {
    setStore((prev) => ({ ...prev, deals: prev.deals.filter((d) => d.id !== id) }));
  };

  const currentWeather =
    store.weatherCache?.locationId === location.id ? store.weatherCache : null;

  const handleQuickSpeak = () => {
    if (
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      window.speechSynthesis.speaking
    ) {
      stopSpeaking();
      return;
    }
    const voice = store.settings.voice;
    const lang = resolveVoiceLanguage(voice, store.settings.language);
    const schedule =
      livePrayerRef.current?.dayKey === todayDayKey
        ? livePrayerRef.current.schedule
        : calculatePrayerTimes(
            now,
            location,
            store.settings.prayerMethod,
            store.settings.asrSchool
          );
    const next = getNextPrayer(now, schedule);
    speakText(
      buildQuickBriefingAnnouncement(
        now,
        location,
        currentWeather,
        next.name,
        next.time,
        next.remainingSeconds,
        schedule,
        lang,
        store.settings.clockFormat
      ),
      lang,
      voice
    );
  };

  const statusTime = now.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: store.settings.clockFormat === '12',
  });
  const dateLocale =
    store.settings.language === 'ur'
      ? 'ur-PK'
      : store.settings.language === 'ar'
        ? 'ar-SA'
        : 'en-GB';
  const statusDate = now.toLocaleDateString(dateLocale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const headerMeta: Record<AppRoute, { title: string; icon: typeof Home }> = {
    home: { title: displayDeskName, icon: Home },
    ramadan: { title: `${t.ramadan} — ${location.city}`, icon: Moon },
    quran: { title: t.quran, icon: BookOpen },
    nearby: { title: `${t.nearby} — ${location.city}`, icon: MapPin },
    radar: { title: `${t.radar} — ${location.city} / GCC`, icon: Plane },
    ical: { title: `${t.ical}`, icon: Calendar },
    weather: { title: `${t.weather} — ${location.city}`, icon: CloudSun },
    clock: { title: t.clock, icon: Clock },
    islamic: { title: t.islamic, icon: MoonStar },
    prayer: { title: `${t.prayer} — ${location.city}`, icon: Timer },
    calculator: { title: t.calculator, icon: Calculator },
    notes: { title: t.notes, icon: StickyNote },
    settings: { title: t.settings, icon: Settings },
  };

  const meta = headerMeta[route];
  const HeaderIcon = meta.icon;

  const containerMaxWidth = PROFILE_WIDTH_CLASS[store.settings.displayProfile] ?? 'max-w-5xl';

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-start">
      <div className="w-full flex-1 flex flex-col items-center justify-start p-3 sm:p-5 lg:p-8">
        <div className={`ink-window w-full ${containerMaxWidth} flex flex-col`}>
          <header className="ink-titlebar flex min-h-[52px] items-center justify-between gap-2 sm:gap-4 px-3 sm:px-5">
            <div className="flex items-center gap-2 min-w-0">
              {route !== 'home' && (
                <button
                  type="button"
                  onClick={() => navigate('home')}
                  data-tv-focusable="true"
                  aria-label={t.back}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg hover:bg-white/15 dark:hover:bg-black/15"
                >
                  <ArrowLeft
                    className={`h-5 w-5 ${isRTL(store.settings.language) ? 'rotate-180' : ''}`}
                  />
                </button>
              )}
              <HeaderIcon className="h-5 w-5 shrink-0" />
              <span className="font-display text-sm sm:text-lg font-bold tracking-tight truncate">
                {meta.title}
              </span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2.5 font-mono tabular-nums text-xs sm:text-sm shrink-0">
              <button
                type="button"
                onClick={cycleLanguage}
                data-tv-focusable="true"
                aria-label={`${t.language}: ${LANG_SHORT[store.settings.language]}`}
                title={t.language}
                className="inline-flex h-8 items-center justify-center rounded-md border border-current/35 px-2 text-xs font-bold hover:bg-white/15 dark:hover:bg-black/15"
              >
                {LANG_SHORT[store.settings.language]}
              </button>

              <button
                type="button"
                onClick={handleQuickSpeak}
                data-tv-focusable="true"
                aria-label="Speak time, date, weather and next prayer"
                title="Speak time, date, weather & next prayer"
                className="relative inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-white/15 dark:hover:bg-black/15"
              >
                <Volume2 className="h-4 w-4" />
                {store.settings.voice.enabled && (
                  <span
                    aria-hidden="true"
                    className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-current"
                  />
                )}
              </button>

              <button
                type="button"
                onClick={() => updateSettings({ darkInvert: !store.settings.darkInvert })}
                data-tv-focusable="true"
                aria-label={store.settings.darkInvert ? t.light : t.dark}
                title={store.settings.darkInvert ? t.light : t.dark}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-white/15 dark:hover:bg-black/15"
              >
                {store.settings.darkInvert ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>

              {route !== 'home' && (
                <button
                  type="button"
                  onClick={() => navigate('home')}
                  data-tv-focusable="true"
                  aria-label={t.home}
                  className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-white/15 dark:hover:bg-black/15"
                >
                  <Home className="h-4 w-4" />
                </button>
              )}
              {isOnline ? (
                <Wifi className="h-4 w-4 shrink-0" aria-label={t.online} />
              ) : (
                <WifiOff className="h-4 w-4 shrink-0" aria-label={t.offline} />
              )}
              <span className="font-bold">{statusTime}</span>
              <span className="hidden md:inline opacity-85">{statusDate}</span>
            </div>
          </header>

          <main className="flex-1">
            {route === 'home' && (
              <HomeScreen
                now={now}
                location={location}
                weather={currentWeather}
                settings={store.settings}
                onOpen={navigate}
              />
            )}

            {route === 'ramadan' && (
              <RamadanApp
                now={now}
                location={location}
                language={store.settings.language}
                urduTranslation={store.settings.urduTranslation}
                method={store.settings.prayerMethod}
                asrSchool={store.settings.asrSchool}
                clockFormat={store.settings.clockFormat}
                sehriBufferMinutes={store.settings.sehriBufferMinutes}
                voice={store.settings.voice}
                onChangeSehriBuffer={(m) => updateSettings({ sehriBufferMinutes: m })}
                onOpenSettings={() => navigate('settings')}
              />
            )}

            {route === 'quran' && (
              <QuranApp
                language={store.settings.language}
                urduTranslation={store.settings.urduTranslation}
                onChangeUrduTranslation={(id) => {
                  updateSettings({ urduTranslation: id });
                  rememberUrduAudioChoice(id);
                }}
              />
            )}

            {route === 'nearby' && (
              <NearbyTrafficApp
                location={location}
                language={store.settings.language}
                isOnline={isOnline}
                deals={store.deals}
                onAddDeal={handleAddDeal}
                onDeleteDeal={handleDeleteDeal}
                onSetCustomLocation={handleSetCustomLocation}
              />
            )}

            {route === 'radar' && <RadarApp location={location} weather={currentWeather} />}

            {route === 'ical' && (
              <ICalApp
                events={store.events}
                isJafari={isJafariCalendar}
                onAddEvent={handleAddEvent}
                onDeleteEvent={handleDeleteEvent}
                onOpenSettings={() => navigate('settings')}
              />
            )}

            {route === 'weather' && (
              <WeatherApp
                location={location}
                weather={currentWeather}
                loading={weatherLoading}
                error={weatherError}
                language={store.settings.language}
                voice={store.settings.voice}
                onRefresh={() => void refreshWeather()}
              />
            )}

            {route === 'clock' && (
              <ClockApp
                now={now}
                clockFormat={store.settings.clockFormat}
                showSeconds={store.settings.showSeconds}
                timeZone={location.timeZone}
                language={store.settings.language}
                voice={store.settings.voice}
              />
            )}

            {route === 'islamic' && (
              <IslamicCalendarApp
                isJafari={isJafariCalendar}
                onOpenSettings={() => navigate('settings')}
              />
            )}

            {route === 'prayer' && (
              <PrayerTimesApp
                now={now}
                location={location}
                method={store.settings.prayerMethod}
                asrSchool={store.settings.asrSchool}
                clockFormat={store.settings.clockFormat}
                language={store.settings.language}
                voice={store.settings.voice}
                onOpenSettings={() => navigate('settings')}
              />
            )}

            {route === 'calculator' && <CalculatorApp />}

            {route === 'notes' && (
              <NotesApp
                notes={store.notes}
                onCreate={handleCreateNote}
                onUpdate={handleUpdateNote}
                onDelete={handleDeleteNote}
              />
            )}

            {route === 'settings' && (
              <SettingsApp
                store={store}
                onUpdateSettings={updateSettings}
                onImportStore={(next) => setStore(next)}
                onResetDefaults={() => setStore(createDefaultDeskStore())}
              />
            )}
          </main>
        </div>

        <OfflineIndicator />
      </div>
    </div>
  );
}

