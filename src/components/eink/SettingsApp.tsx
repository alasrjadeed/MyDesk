import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  Database,
  Download,
  Grid,
  Info,
  MapPin,
  Monitor,
  RotateCcw,
  Settings,
  Square,
  Upload,
  Volume2,
} from 'lucide-react';
import { TRANSLATIONS } from '../../data/i18n';
import { PRESET_LOCATIONS } from '../../data/presets';
import type {
  AppLanguage,
  AsrSchool,
  DeskSettings,
  DeskStore,
  DisplayProfile,
  PrayerMethod,
  UrduTranslationId,
  VoiceLanguage,
  VoiceSettings,
} from '../../types';
import { exportDeskBackup, parseImportedBackup } from '../../utils/deskStorage';
import {
  getSession,
  getStoredSession,
  getSyncMeta,
  isLocalClean,
  isSyncConfigured,
  pullRemoteStore,
  pushRemoteStore,
  setSyncMeta,
  signInWithEmail,
  signOut,
  type SyncSession,
} from '../../utils/supabaseSync';
import { URDU_TRANSLATIONS } from '../../utils/freeApis';
import { rememberUrduAudioChoice } from '../../utils/quranPrefs';
import { calculatePrayerTimes, getNextPrayer } from '../../utils/prayer';
import { getRamadanStatus } from '../../utils/ramadan';
import {
  buildNextPrayerAnnouncement,
  buildRamadanSummaryAnnouncement,
  buildTimeDateAnnouncement,
  buildWeatherAnnouncement,
  getAvailableVoices,
  getVoicesForLanguage,
  isSpeechSupported,
  resolveVoiceLanguage,
  speakText,
  stopSpeaking,
} from '../../utils/voice';
import { PWAInstallButton } from '../PWAInstallButton';

interface SettingsAppProps {
  store: DeskStore;
  onUpdateSettings: (patch: Partial<DeskSettings>) => void;
  onImportStore: (next: DeskStore) => void;
  onResetDefaults: () => void;
}

type SettingsTab = 'general' | 'display' | 'voice' | 'data' | 'location' | 'apps' | 'about';

function SwitchRow({
  label,
  hint,
  checked,
  onToggle,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5">
      <div>
        <p className="text-sm font-medium">{label}</p>
        {hint && <p className="text-xs text-[var(--ink-muted)] mt-0.5">{hint}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onToggle}
        className={`relative inline-flex h-7 w-13 shrink-0 items-center rounded-full border-2 border-[var(--ink-border)] transition-colors ${
          checked ? 'bg-[var(--ink-invert-bg)]' : 'bg-[var(--ink-paper)]'
        }`}
      >
        <span className="sr-only">{label}</span>
        <span
          className={`inline-block h-4.5 w-4.5 rounded-full transition-transform ${
            checked
              ? 'translate-x-6.5 bg-[var(--ink-invert-text)]'
              : 'translate-x-1 bg-[var(--ink-border)]'
          }`}
        />
      </button>
    </div>
  );
}

export function SettingsApp({
  store,
  onUpdateSettings,
  onImportStore,
  onResetDefaults,
}: SettingsAppProps) {
  const { settings } = store;
  const t = TRANSLATIONS[settings.language];
  const [tab, setTab] = useState<SettingsTab>('general');
  const [message, setMessage] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 0,
    h: typeof window !== 'undefined' ? window.innerHeight : 0,
  }));
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => getAvailableVoices());
  const fileRef = useRef<HTMLInputElement>(null);
  const [syncEmail, setSyncEmail] = useState('');
  const [syncSession, setSyncSession] = useState<SyncSession | null>(() =>
    getStoredSession()
  );
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [confirmPull, setConfirmPull] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(
    () => getSyncMeta()?.lastSyncedUpdatedAt ?? null
  );

  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!isSpeechSupported()) return;
    const syncVoices = () => setVoices(getAvailableVoices());
    syncVoices();
    const synth = window.speechSynthesis;
    synth.addEventListener?.('voiceschanged', syncVoices);
    return () => synth.removeEventListener?.('voiceschanged', syncVoices);
  }, []);

  const updateVoice = (patch: Partial<VoiceSettings>) =>
    onUpdateSettings({ voice: { ...settings.voice, ...patch } });

  const tabs: { id: SettingsTab; label: string; icon: typeof Settings }[] = [
    { id: 'general', label: t.general, icon: Settings },
    { id: 'display', label: t.display, icon: Monitor },
    { id: 'voice', label: 'Voice', icon: Volume2 },
    { id: 'data', label: t.dataSync, icon: Database },
    { id: 'location', label: t.location, icon: MapPin },
    { id: 'apps', label: t.applications, icon: Grid },
    { id: 'about', label: t.about, icon: Info },
  ];

  const homeAppList = [
    { id: 'ramadan', label: t.ramadan },
    { id: 'quran', label: t.quran },
    { id: 'nearby', label: t.nearby },
    { id: 'prayer', label: t.prayer },
    { id: 'islamic', label: t.islamic },
    { id: 'ical', label: t.ical },
    { id: 'weather', label: t.weather },
    { id: 'radar', label: t.radar },
    { id: 'clock', label: t.clock },
    { id: 'calculator', label: t.calculator },
    { id: 'notes', label: t.notes },
  ];

  const selectedLocation =
    settings.customLocation ??
    PRESET_LOCATIONS.find((l) => l.id === settings.locationId) ??
    PRESET_LOCATIONS[0];

  const handleImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = parseImportedBackup(await file.text());
      if (!parsed) {
        setMessage('Invalid backup file.');
      } else {
        onImportStore(parsed);
        setMessage('Backup restored successfully.');
      }
    } catch {
      setMessage('Could not read file.');
    } finally {
      e.target.value = '';
    }
  };

  // Refresh the (possibly expired) session when Settings opens.
  useEffect(() => {
    if (!isSyncConfigured()) return;
    let cancelled = false;
    void getSession().then((session) => {
      if (!cancelled) setSyncSession(session);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const runSyncAction = async (action: () => Promise<string>) => {
    setSyncBusy(true);
    setSyncMessage(null);
    try {
      setSyncMessage(await action());
      setLastSyncedAt(getSyncMeta()?.lastSyncedUpdatedAt ?? null);
    } catch (err) {
      setSyncMessage(
        err instanceof Error ? err.message : 'Sync failed. Please try again.'
      );
    } finally {
      setSyncBusy(false);
      setConfirmPull(false);
    }
  };

  const handleSignIn = () =>
    runSyncAction(async () => {
      const email = syncEmail.trim();
      if (!email.includes('@')) throw new Error('Enter a valid email address.');
      const result = await signInWithEmail(email);
      if (!result.ok) throw new Error(result.error ?? 'Could not send sign-in link.');
      return `Sign-in link sent to ${email}. Open it on this device to finish signing in.`;
    });

  const handleSyncNow = () =>
    runSyncAction(async () => {
      const session = await getSession();
      setSyncSession(session);
      if (!session) throw new Error('You are signed out. Sign in again to sync.');
      const meta = getSyncMeta();
      const ownMeta =
        meta && (!meta.userId || meta.userId === session.userId) ? meta : null;
      const remote = await pullRemoteStore();
      if (remote && !ownMeta) {
        return 'A cloud copy already exists, but this device has never synced. Use Pull from cloud to load it here, or Push to cloud to replace it with this device’s data.';
      }
      if (remote && ownMeta && remote.updatedAt > ownMeta.lastSyncedUpdatedAt) {
        if (!isLocalClean(store, ownMeta)) {
          return 'Both this device and the cloud have changes since the last sync. Use Pull from cloud or Push to cloud to choose which copy wins.';
        }
        onImportStore(remote.store);
        setSyncMeta(session.userId, remote.updatedAt, remote.store);
        return 'Pulled the latest copy from the cloud.';
      }
      if (ownMeta && isLocalClean(store, ownMeta)) {
        return 'Already up to date.';
      }
      const updatedAt = await pushRemoteStore(store);
      setSyncMeta(session.userId, updatedAt, store);
      return 'Pushed this device’s data to the cloud.';
    });

  const handlePull = () =>
    runSyncAction(async () => {
      const session = await getSession();
      setSyncSession(session);
      if (!session) throw new Error('You are signed out. Sign in again to sync.');
      const remote = await pullRemoteStore();
      if (!remote) return 'No cloud copy yet. Use Push to cloud to create one.';
      onImportStore(remote.store);
      setSyncMeta(session.userId, remote.updatedAt, remote.store);
      return 'Cloud copy loaded. This device now matches the cloud.';
    });

  const handlePush = () =>
    runSyncAction(async () => {
      const session = await getSession();
      setSyncSession(session);
      if (!session) throw new Error('You are signed out. Sign in again to sync.');
      const updatedAt = await pushRemoteStore(store);
      setSyncMeta(session.userId, updatedAt, store);
      return 'This device’s data is now the cloud copy.';
    });

  const handleSignOut = () =>
    runSyncAction(async () => {
      await signOut();
      setSyncSession(null);
      return 'Signed out. Your data stays on this device; cloud sync is paused.';
    });

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 min-h-[420px] divide-y-2 md:divide-y-0 md:divide-x-2 divide-[var(--ink-border)]">
      {/* Left Navigation Column matching screenshot */}
      <nav
        aria-label="Settings sections"
        className="md:col-span-4 p-3 flex md:flex-col gap-1 overflow-x-auto md:overflow-x-visible"
      >
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setMessage(null);
              }}
              data-tv-focusable="true"
              className={`flex min-h-[44px] items-center gap-3 rounded-lg px-3.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-[var(--ink-invert-bg)] text-[var(--ink-invert-text)]'
                  : 'hover:bg-[var(--ink-surface)]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Right Settings Content */}
      <div className="md:col-span-8 p-5 sm:p-6">
        {tab === 'general' && (
          <div className="divide-y divide-[var(--ink-hairline)]">
            <h2 className="font-display text-lg font-bold pb-3">{t.general}</h2>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 py-3.5">
              <div>
                <label htmlFor="desk-name-input" className="text-sm font-medium">
                  Desk / Home Name
                </label>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  Shown in the top bar and browser tab
                </p>
              </div>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <input
                  id="desk-name-input"
                  type="text"
                  maxLength={40}
                  value={settings.deskName}
                  onChange={(e) => onUpdateSettings({ deskName: e.target.value })}
                  placeholder="MyDesk"
                  className="ink-input min-h-[40px] px-3 text-sm flex-1 sm:w-56"
                />
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ deskName: 'MyDesk' })}
                  className="ink-btn min-h-[40px] px-3 text-xs font-medium shrink-0"
                >
                  Reset
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 py-3.5">
              <label htmlFor="lang-select" className="text-sm font-medium">
                {t.language}
              </label>
              <select
                id="lang-select"
                value={settings.language}
                onChange={(e) =>
                  onUpdateSettings({ language: e.target.value as AppLanguage })
                }
                className="ink-input min-h-[40px] px-3 text-sm"
              >
                <option value="en">English</option>
                <option value="ur">اردو (Urdu)</option>
                <option value="ar">العربية (Arabic)</option>
              </select>
            </div>

            <div className="flex items-center justify-between gap-4 py-3.5">
              <span className="text-sm font-medium">{t.theme}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ darkInvert: false })}
                  className={`min-h-[38px] rounded-lg border-[1.5px] border-[var(--ink-border)] px-3 text-xs sm:text-sm font-medium ${
                    !settings.darkInvert
                      ? 'bg-[var(--ink-invert-bg)] text-[var(--ink-invert-text)]'
                      : 'bg-[var(--ink-paper)] hover:bg-[var(--ink-surface)]'
                  }`}
                >
                  {t.light}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ darkInvert: true })}
                  className={`min-h-[38px] rounded-lg border-[1.5px] border-[var(--ink-border)] px-3 text-xs sm:text-sm font-medium ${
                    settings.darkInvert
                      ? 'bg-[var(--ink-invert-bg)] text-[var(--ink-invert-text)]'
                      : 'bg-[var(--ink-paper)] hover:bg-[var(--ink-surface)]'
                  }`}
                >
                  {t.dark}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 py-3.5">
              <label htmlFor="startup-app" className="text-sm font-medium">
                Default Startup App
              </label>
              <select
                id="startup-app"
                value={settings.defaultStartup}
                onChange={(e) =>
                  onUpdateSettings({
                    defaultStartup: e.target.value as DeskSettings['defaultStartup'],
                  })
                }
                className="ink-input min-h-[40px] px-3 text-sm"
              >
                <option value="home">{t.home}</option>
                <option value="ramadan">{t.ramadan}</option>
                <option value="quran">{t.quran}</option>
                <option value="nearby">{t.nearby}</option>
                <option value="clock">{t.clock}</option>
                <option value="weather">{t.weather}</option>
                <option value="prayer">{t.prayer}</option>
                <option value="ical">{t.ical}</option>
                <option value="notes">{t.notes}</option>
              </select>
            </div>

            <div className="flex items-center justify-between gap-4 py-3.5">
              <span className="text-sm font-medium">Time Zone</span>
              <span className="font-mono text-xs text-[var(--ink-muted)]">
                {selectedLocation.timeZone} (UTC{selectedLocation.utcOffsetHours >= 0 ? '+' : ''}
                {selectedLocation.utcOffsetHours})
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 py-3.5">
              <span className="text-sm font-medium">Clock Format</span>
              <div className="flex items-center gap-4 text-sm">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="clock-fmt"
                    checked={settings.clockFormat === '12'}
                    onChange={() => onUpdateSettings({ clockFormat: '12' })}
                  />
                  <span>12-hour</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="clock-fmt"
                    checked={settings.clockFormat === '24'}
                    onChange={() => onUpdateSettings({ clockFormat: '24' })}
                  />
                  <span>24-hour</span>
                </label>
              </div>
            </div>

            <SwitchRow
              label="Show Seconds on Clock"
              checked={settings.showSeconds}
              onToggle={() => onUpdateSettings({ showSeconds: !settings.showSeconds })}
            />

            <SwitchRow
              label="E-Ink Simulation"
              hint="High-contrast grayscale paper feel without transitions"
              checked={settings.einkSimulation}
              onToggle={() => onUpdateSettings({ einkSimulation: !settings.einkSimulation })}
            />
          </div>
        )}

        {tab === 'display' && (
          <div className="divide-y divide-[var(--ink-hairline)]">
            <h2 className="font-display text-lg font-bold pb-3">{t.display}</h2>

            <div className="py-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <label htmlFor="display-profile" className="text-sm font-medium">
                    Device Resolution / Layout Preset
                  </label>
                  <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                    Detected screen: <span className="font-mono tabular-nums">{viewport.w} × {viewport.h}px</span>
                  </p>
                </div>
                <select
                  id="display-profile"
                  value={settings.displayProfile}
                  onChange={(e) => {
                    const next = e.target.value as DisplayProfile;
                    const enableTv =
                      next === 'tv720' || next === 'tv1080' || next === 'tv4k';
                    onUpdateSettings({
                      displayProfile: next,
                      ...(enableTv ? { tvMode: true } : {}),
                    });
                  }}
                  className="ink-input min-h-[40px] px-3 text-sm"
                >
                  <option value="auto">Auto (Fit Current Screen)</option>
                  <option value="mobile">Mobile (390–430px)</option>
                  <option value="tablet">Tablet (768–1024px)</option>
                  <option value="desktop">Desktop / PC (1280px+)</option>
                  <option value="tv720">Android TV — 720p HD</option>
                  <option value="tv1080">Android TV — 1080p Full HD</option>
                  <option value="tv4k">Android TV — 4K UHD</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 py-3.5">
              <div>
                <label htmlFor="ui-scale" className="text-sm font-medium">
                  Text &amp; UI Scale
                </label>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  Fine-tune zoom level on this device
                </p>
              </div>
              <select
                id="ui-scale"
                value={settings.uiScale}
                onChange={(e) => onUpdateSettings({ uiScale: Number(e.target.value) })}
                className="ink-input min-h-[40px] px-3 text-sm font-mono tabular-nums"
              >
                <option value={85}>85% (Compact)</option>
                <option value={95}>95%</option>
                <option value={100}>100% (Default)</option>
                <option value={110}>110%</option>
                <option value={120}>120% (Large)</option>
                <option value={135}>135% (Extra Large)</option>
                <option value={150}>150% (TV Distance)</option>
              </select>
            </div>

            <div className="py-3.5 space-y-2.5">
              <div>
                <p className="text-sm font-medium">Color Theme</p>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">Default is orange accent with black. E-Ink stays available.</p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {([
                  ['orange', 'Orange / Black'],
                  ['ink', 'E-Ink Paper'],
                  ['oled', 'OLED Black'],
                  ['custom', 'Custom'],
                ] as const).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onUpdateSettings({ colorTheme: id })}
                    className={`min-h-[44px] rounded-lg border-2 px-3 py-2 text-sm font-medium transition-colors ${
                      settings.colorTheme === id
                        ? 'bg-[var(--ink-invert-bg)] text-[var(--ink-invert-text)] border-[var(--ink-border)]'
                        : 'bg-[var(--ink-paper)] text-[var(--ink-text)] border-[var(--ink-hairline)]'
                    }`}
                    aria-pressed={settings.colorTheme === id}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {settings.colorTheme === 'custom' && (
                <label className="flex items-center gap-3 text-sm pt-1">
                  <span className="text-[var(--ink-muted)]">Accent color</span>
                  <input
                    type="color"
                    value={settings.customAccent || '#e67c2a'}
                    onChange={(e) => onUpdateSettings({ customAccent: e.target.value })}
                    className="h-10 w-16 rounded border border-[var(--ink-hairline)] bg-transparent p-1"
                    aria-label="Custom accent color"
                  />
                  <span className="font-mono text-xs text-[var(--ink-muted)]">{settings.customAccent || '#e67c2a'}</span>
                </label>
              )}
            </div>

            <SwitchRow
              label={`${t.dark} ${t.theme}`}
              hint="Dark mode for low light (works with all color themes)"
              checked={settings.darkInvert}
              onToggle={() => onUpdateSettings({ darkInvert: !settings.darkInvert })}
            />

            <SwitchRow
              label="E-Ink Simulation"
              hint="Crisp grayscale paper contrast and instant page turns"
              checked={settings.einkSimulation}
              onToggle={() => onUpdateSettings({ einkSimulation: !settings.einkSimulation })}
            />

            <SwitchRow
              label="TV / Android Box Mode"
              hint="Larger text and stronger remote D-pad focus outlines"
              checked={settings.tvMode}
              onToggle={() => onUpdateSettings({ tvMode: !settings.tvMode })}
            />

            <div className="pt-4">
              <p className="text-sm font-medium mb-2">Install as App</p>
              <PWAInstallButton />
            </div>
          </div>
        )}

        {tab === 'voice' && (() => {
          const speechOk = isSpeechSupported();
          const activeLang = resolveVoiceLanguage(settings.voice, settings.language);
          const enVoices = getVoicesForLanguage(voices, 'en');
          const urVoices = getVoicesForLanguage(voices, 'ur');
          const arVoices = getVoicesForLanguage(voices, 'ar');
          const currentWeather =
            store.weatherCache?.locationId === selectedLocation.id
              ? store.weatherCache
              : null;

          const runTest = (kind: 'time' | 'weather' | 'prayer' | 'ramadan') => {
            const now = new Date();
            if (kind === 'time') {
              speakText(
                buildTimeDateAnnouncement(now, activeLang, settings.clockFormat),
                activeLang,
                settings.voice,
                { chime: true }
              );
              return;
            }
            if (kind === 'weather') {
              speakText(
                buildWeatherAnnouncement(selectedLocation, currentWeather, activeLang),
                activeLang,
                settings.voice,
                { chime: true }
              );
              return;
            }
            if (kind === 'prayer') {
              const sched = calculatePrayerTimes(
                now,
                selectedLocation,
                settings.prayerMethod,
                settings.asrSchool
              );
              const next = getNextPrayer(now, sched);
              speakText(
                buildNextPrayerAnnouncement(
                  next.name,
                  next.time,
                  next.remainingSeconds,
                  sched,
                  activeLang,
                  settings.clockFormat
                ),
                activeLang,
                settings.voice,
                { chime: true }
              );
              return;
            }
            const ram = getRamadanStatus(
              now,
              selectedLocation,
              settings.prayerMethod,
              settings.asrSchool,
              settings.sehriBufferMinutes
            );
            speakText(
              buildRamadanSummaryAnnouncement(
                ram.todaySehriEnd,
                ram.todayIftari,
                ram.nextEventLabel,
                ram.secondsUntilNextEvent,
                activeLang,
                settings.clockFormat
              ),
              activeLang,
              settings.voice,
              { chime: true }
            );
          };

          const voicePickers: {
            lang: AppLanguage;
            label: string;
            list: SpeechSynthesisVoice[];
            value: string;
            onChange: (v: string) => void;
          }[] = [
            {
              lang: 'en',
              label: 'English Device Voice',
              list: enVoices,
              value: settings.voice.voiceNameEn,
              onChange: (v) => updateVoice({ voiceNameEn: v }),
            },
            {
              lang: 'ur',
              label: 'Urdu (اردو) Device Voice',
              list: urVoices,
              value: settings.voice.voiceNameUr,
              onChange: (v) => updateVoice({ voiceNameUr: v }),
            },
            {
              lang: 'ar',
              label: 'Arabic (العربية) Device Voice',
              list: arVoices,
              value: settings.voice.voiceNameAr,
              onChange: (v) => updateVoice({ voiceNameAr: v }),
            },
          ];

          return (
            <div className="divide-y divide-[var(--ink-hairline)]">
              <div className="pb-3 flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold">Voice &amp; Reminders</h2>
                  <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                    Uses your device’s built-in offline voices — no API key needed.
                  </p>
                </div>
              </div>

              {!speechOk && (
                <div className="py-3 text-sm text-[var(--ink-muted)]">
                  This browser or TV WebView does not support built-in text-to-speech.
                </div>
              )}

              <SwitchRow
                label="Automatic Voice Reminders"
                hint="Speak alerts automatically for prayers, Ramadan Sehri/Iftari, and hourly clock"
                checked={settings.voice.enabled}
                onToggle={() => updateVoice({ enabled: !settings.voice.enabled })}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-3.5">
                <div className="space-y-1.5">
                  <label htmlFor="voice-lang" className="block text-sm font-medium">
                    Voice Language
                  </label>
                  <select
                    id="voice-lang"
                    value={settings.voice.language}
                    onChange={(e) =>
                      updateVoice({ language: e.target.value as VoiceLanguage })
                    }
                    className="ink-input min-h-[42px] w-full px-3 text-sm"
                  >
                    <option value="auto">Follow App Language ({settings.language.toUpperCase()})</option>
                    <option value="en">English</option>
                    <option value="ur">اردو (Urdu)</option>
                    <option value="ar">العربية (Arabic)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="voice-rate" className="block text-sm font-medium">
                    Speech Speed
                  </label>
                  <select
                    id="voice-rate"
                    value={settings.voice.rate}
                    onChange={(e) => updateVoice({ rate: Number(e.target.value) })}
                    className="ink-input min-h-[42px] w-full px-3 text-sm"
                  >
                    <option value={0.8}>Slow (0.8×)</option>
                    <option value={0.95}>Natural (0.95×)</option>
                    <option value={1}>Clear (1.0×)</option>
                    <option value={1.15}>Fast (1.15×)</option>
                  </select>
                </div>
              </div>

              <SwitchRow
                label="Prayer Time Voice Alerts"
                hint="Announces Fajr, Dhuhr, Asr, Maghrib & Isha"
                checked={settings.voice.prayerReminders}
                onToggle={() =>
                  updateVoice({ prayerReminders: !settings.voice.prayerReminders })
                }
              />

              <SwitchRow
                label="Ramadan Sehri & Iftari Alerts"
                hint="Announces Sehri end and Iftari time automatically during Ramadan"
                checked={settings.voice.ramadanReminders}
                onToggle={() =>
                  updateVoice({ ramadanReminders: !settings.voice.ramadanReminders })
                }
              />

              <div className="flex flex-wrap items-center justify-between gap-4 py-3.5">
                <div>
                  <label htmlFor="voice-before" className="text-sm font-medium">
                    Remind Before Time
                  </label>
                  <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                    Applies to Prayer, Sehri &amp; Iftari reminders
                  </p>
                </div>
                <select
                  id="voice-before"
                  value={settings.voice.reminderMinutesBefore}
                  onChange={(e) =>
                    updateVoice({ reminderMinutesBefore: Number(e.target.value) })
                  }
                  className="ink-input min-h-[40px] px-3 text-sm"
                >
                  <option value={0}>At exact time</option>
                  <option value={5}>5 minutes before</option>
                  <option value={10}>10 minutes before</option>
                  <option value={15}>15 minutes before</option>
                </select>
              </div>

              <SwitchRow
                label="Hourly Time & Date Announcement"
                hint="Speaks the current time and date at the top of every hour"
                checked={settings.voice.hourlyTimeAnnouncement}
                onToggle={() =>
                  updateVoice({
                    hourlyTimeAnnouncement: !settings.voice.hourlyTimeAnnouncement,
                  })
                }
              />

              <div className="py-3.5 space-y-3">
                <p className="text-sm font-medium">Device Voices (EN / UR / AR)</p>
                <div className="space-y-2.5">
                  {voicePickers.map((vp) => (
                    <div key={vp.lang} className="space-y-1">
                      <label className="block text-xs text-[var(--ink-muted)]">
                        {vp.label}
                      </label>
                      {vp.list.length > 0 ? (
                        <select
                          value={vp.value}
                          onChange={(e) => vp.onChange(e.target.value)}
                          className="ink-input min-h-[40px] w-full px-3 text-xs"
                        >
                          <option value="">Auto-select best device voice</option>
                          {vp.list.map((v) => (
                            <option key={v.name} value={v.name}>
                              {v.name} ({v.lang})
                            </option>
                          ))}
                        </select>
                      ) : (
                        <p className="text-xs text-[var(--ink-muted)] ink-panel px-3 py-2">
                          No {vp.lang === 'ur' ? 'Urdu' : vp.lang === 'ar' ? 'Arabic' : 'English'} voice installed on this device — will request system default.
                          {(vp.lang === 'ur' || vp.lang === 'ar') &&
                            ' On Android/TV box, install it in Settings → Accessibility → Text-to-Speech.'}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 space-y-2.5">
                <p className="text-sm font-medium">
                  Test Announcements ({activeLang === 'ur' ? 'اردو' : activeLang === 'ar' ? 'العربية' : 'English'})
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={!speechOk}
                    onClick={() => runTest('time')}
                    className="ink-btn inline-flex min-h-[40px] items-center gap-1.5 px-3 text-xs font-medium disabled:opacity-40"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>Time &amp; Date</span>
                  </button>
                  <button
                    type="button"
                    disabled={!speechOk}
                    onClick={() => runTest('weather')}
                    className="ink-btn inline-flex min-h-[40px] items-center gap-1.5 px-3 text-xs font-medium disabled:opacity-40"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>Weather</span>
                  </button>
                  <button
                    type="button"
                    disabled={!speechOk}
                    onClick={() => runTest('prayer')}
                    className="ink-btn inline-flex min-h-[40px] items-center gap-1.5 px-3 text-xs font-medium disabled:opacity-40"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>Prayer Time</span>
                  </button>
                  <button
                    type="button"
                    disabled={!speechOk}
                    onClick={() => runTest('ramadan')}
                    className="ink-btn inline-flex min-h-[40px] items-center gap-1.5 px-3 text-xs font-medium disabled:opacity-40"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>Sehri &amp; Iftari</span>
                  </button>
                  <button
                    type="button"
                    onClick={stopSpeaking}
                    className="ink-btn inline-flex min-h-[40px] items-center gap-1.5 px-3 text-xs font-medium"
                  >
                    <Square className="h-3 w-3 fill-current" />
                    <span>Stop</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {tab === 'data' && (
          <div className="space-y-5">
            <h2 className="font-display text-lg font-bold border-b border-[var(--ink-hairline)] pb-3">
              {t.dataSync}
            </h2>
            <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
              {isSyncConfigured()
                ? 'Your calendar events, notes, saved deals, and settings are stored on this device and, once you sign in below, also sync to your private cloud copy so your other devices stay up to date. You can still export a backup file at any time.'
                : 'Your calendar events, notes, saved deals, and settings stay directly on this device. Export a backup file to copy your setup between PC, tablet, and Android TV box.'}
            </p>

            <div className="ink-panel p-4 space-y-3">
              <h3 className="text-sm font-bold">Cloud sync</h3>
              {!isSyncConfigured() ? (
                <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
                  Cloud sync is not set up yet. Your data stays on this device
                  until sync is configured for this build of MyDesk.
                </p>
              ) : !syncSession ? (
                <div className="space-y-3">
                  <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
                    Sign in to sync this device with your private cloud copy.
                    We’ll email you a sign-in link — no password needed.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="email"
                      value={syncEmail}
                      onChange={(e) => setSyncEmail(e.target.value)}
                      placeholder="you@example.com"
                      aria-label="Email for cloud sync sign-in"
                      className="ink-input min-h-[44px] px-3 text-sm flex-1"
                    />
                    <button
                      type="button"
                      disabled={syncBusy}
                      onClick={() => void handleSignIn()}
                      className="ink-btn-primary inline-flex min-h-[44px] items-center justify-center px-4 text-sm font-medium disabled:opacity-40"
                    >
                      Email me a sign-in link
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
                    Signed in{syncSession.email ? ` as ${syncSession.email}` : ''}.
                    Changes on this device sync automatically.
                    {lastSyncedAt
                      ? ` Last synced ${new Date(lastSyncedAt).toLocaleString()}.`
                      : ' Not synced yet on this device.'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={syncBusy}
                      onClick={() => void handleSyncNow()}
                      className="ink-btn-primary inline-flex min-h-[44px] items-center px-4 text-sm font-medium disabled:opacity-40"
                    >
                      Sync now
                    </button>
                    {!confirmPull ? (
                      <button
                        type="button"
                        disabled={syncBusy}
                        onClick={() => setConfirmPull(true)}
                        className="ink-btn inline-flex min-h-[44px] items-center px-4 text-sm font-medium disabled:opacity-40"
                      >
                        Pull from cloud
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={syncBusy}
                          onClick={() => void handlePull()}
                          className="ink-btn-primary inline-flex min-h-[44px] items-center px-4 text-sm font-medium disabled:opacity-40"
                        >
                          Replace this device with cloud copy?
                        </button>
                        <button
                          type="button"
                          disabled={syncBusy}
                          onClick={() => setConfirmPull(false)}
                          className="ink-btn inline-flex min-h-[44px] items-center px-3 text-sm disabled:opacity-40"
                        >
                          Cancel
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      disabled={syncBusy}
                      onClick={() => void handlePush()}
                      className="ink-btn inline-flex min-h-[44px] items-center px-4 text-sm font-medium disabled:opacity-40"
                    >
                      Push to cloud
                    </button>
                    <button
                      type="button"
                      disabled={syncBusy}
                      onClick={() => void handleSignOut()}
                      className="ink-btn inline-flex min-h-[44px] items-center px-4 text-sm font-medium disabled:opacity-40"
                    >
                      Sign out
                    </button>
                  </div>
                </div>
              )}
              {syncMessage && (
                <p className="text-sm font-medium" role="status">
                  {syncMessage}
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  exportDeskBackup(store);
                  setMessage('Backup downloaded.');
                }}
                className="ink-btn-primary inline-flex min-h-[44px] items-center gap-2 px-4 text-sm font-medium"
              >
                <Download className="h-4 w-4" />
                <span>Export Backup</span>
              </button>

              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="ink-btn inline-flex min-h-[44px] items-center gap-2 px-4 text-sm font-medium"
              >
                <Upload className="h-4 w-4" />
                <span>Import Backup</span>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                onChange={(e) => void handleImport(e)}
                className="hidden"
              />

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="ink-btn inline-flex min-h-[44px] items-center gap-2 px-4 text-sm font-medium"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Reset Defaults</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResetDefaults();
                      setConfirmReset(false);
                      setMessage('Reset to defaults complete.');
                    }}
                    className="ink-btn-primary min-h-[44px] px-4 text-sm font-medium"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="ink-btn min-h-[44px] px-3 text-sm"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
            {message && (
              <p className="text-sm font-medium" role="status">
                {message}
              </p>
            )}
          </div>
        )}

        {tab === 'location' && (
          <div className="space-y-5">
            <h2 className="font-display text-lg font-bold border-b border-[var(--ink-hairline)] pb-3">
              Location &amp; Prayer Settings
            </h2>

            <div className="space-y-1.5">
              <label htmlFor="loc-select" className="block text-sm font-medium">
                City / Station
              </label>
              <select
                id="loc-select"
                value={settings.locationId}
                onChange={(e) =>
                  onUpdateSettings({ locationId: e.target.value, customLocation: null })
                }
                className="ink-input min-h-[44px] w-full px-3 text-sm"
              >
                {PRESET_LOCATIONS.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.city} — {loc.country} ({loc.icao})
                  </option>
                ))}
              </select>
              {settings.customLocation && (
                <p className="text-xs text-[var(--ink-muted)] pt-1">
                  Active custom location: <strong>{settings.customLocation.city}</strong> (selecting a preset city above resets this).
                </p>
              )}
            </div>

            <div className="space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="method-select" className="block text-sm font-medium">
                    Prayer Method
                  </label>
                  <select
                    id="method-select"
                    value={settings.prayerMethod}
                    onChange={(e) =>
                      onUpdateSettings({ prayerMethod: e.target.value as PrayerMethod })
                    }
                    className="ink-input min-h-[44px] w-full px-3 text-sm"
                  >
                    <option value="Jafari">Shia (Jafari) — Ithna-Ashari / Leva Qum</option>
                    <option value="MWL">MWL (Muslim World League)</option>
                    <option value="UmmAlQura">Umm al-Qura</option>
                    <option value="ISNA">ISNA</option>
                    <option value="Karachi">Karachi</option>
                    <option value="Egyptian">Egyptian</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="asr-select" className="block text-sm font-medium">
                    Asr School
                  </label>
                  <select
                    id="asr-select"
                    value={settings.asrSchool}
                    onChange={(e) =>
                      onUpdateSettings({ asrSchool: e.target.value as AsrSchool })
                    }
                    className="ink-input min-h-[44px] w-full px-3 text-sm"
                  >
                    <option value="Jafari">Shia (Jafari)</option>
                    <option value="Standard">Standard (Shafi / Maliki / Hanbali)</option>
                    <option value="Hanafi">Hanafi</option>
                  </select>
                </div>
              </div>
              {(settings.prayerMethod === 'Jafari' || settings.asrSchool === 'Jafari') && (
                <p className="text-xs text-[var(--ink-muted)]">
                  Shia (Jafari) uses Fajr 16°, Maghrib 4° after sunset, Isha 14° (AlAdhan method 0), standard Asr shadow factor, and enables Shia (Jafari) events in both Calendar and Islamic Calendar.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sehri-buffer" className="block text-sm font-medium">
                Ramadan Sehri Safety Buffer
              </label>
              <select
                id="sehri-buffer"
                value={settings.sehriBufferMinutes}
                onChange={(e) =>
                  onUpdateSettings({ sehriBufferMinutes: Number(e.target.value) })
                }
                className="ink-input min-h-[44px] w-full px-3 text-sm"
              >
                <option value={0}>0 minutes (Exact Fajr)</option>
                <option value={5}>5 minutes before Fajr</option>
                <option value={10}>10 minutes before Fajr</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="urdu-translator" className="block text-sm font-medium">
                Quran Urdu Translation
              </label>
              <select
                id="urdu-translator"
                value={settings.urduTranslation}
                onChange={(e) => {
                  const next = e.target.value as UrduTranslationId;
                  onUpdateSettings({ urduTranslation: next });
                  rememberUrduAudioChoice(next);
                }}
                className="ink-input min-h-[44px] w-full px-3 text-sm"
              >
                {URDU_TRANSLATIONS.map((tr) => (
                  <option key={tr.id} value={tr.id}>
                    {tr.label} ({tr.urduName})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {tab === 'apps' && (
          <div className="space-y-3">
            <h2 className="font-display text-lg font-bold border-b border-[var(--ink-hairline)] pb-3">
              {t.applications}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {homeAppList.map((app) => {
                const enabled = settings.showAppsOnHome[app.id] !== false;
                return (
                  <label
                    key={app.id}
                    className="ink-panel flex min-h-[46px] cursor-pointer items-center justify-between px-3.5 text-sm"
                  >
                    <span>{app.label}</span>
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={() =>
                        onUpdateSettings({
                          showAppsOnHome: {
                            ...settings.showAppsOnHome,
                            [app.id]: !enabled,
                          },
                        })
                      }
                      className="h-4 w-4"
                    />
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'about' && (
          <div className="space-y-4">
            <h2 className="font-display text-lg font-bold border-b border-[var(--ink-hairline)] pb-3">
              {settings.deskName?.trim() || t.appName} — E-Ink Edition
            </h2>
            <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
              Personal desktop companion with <strong>no API key required</strong>. Built to run locally and offline on mobile, tablet, PC, and Android TV box — with optional free live sync when Wi-Fi is connected.
            </p>
            <div className="ink-panel p-4 space-y-2 text-xs leading-relaxed">
              <p className="font-bold text-sm">Built-In Offline &amp; Optional Free Feeds</p>
              <ul className="list-disc list-inside space-y-1 text-[var(--ink-muted)]">
                <li><strong>100% Offline Ready</strong> — Clock, iCal, Notes, Calculator, Saved Deals, Islamic Calendar (with Muslim Holidays &amp; Shia/Jafari events), Prayer Times, Ramadan Sehri/Iftari &amp; 30 Daily Ayats</li>
                <li><strong>Device Voice Reminders (No API)</strong> — Built-in English, Urdu &amp; Arabic speech for prayers, Ramadan Sehri/Iftari, weather, and hourly time &amp; date</li>
                <li><strong>OpenStreetMap + Direct Traffic</strong> — Zero-key map view &amp; one-tap live traffic / nearby store links</li>
                <li><strong>Open-Meteo</strong> — Free live weather, AQI &amp; UV Index (no key)</li>
                <li><strong>AlAdhan &amp; Al-Quran Cloud</strong> — Free live prayer times (incl. Shia/Jafari) &amp; 114-Surah Arabic/Urdu/English audio with offline caching (no key)</li>
                <li><strong>BigDataCloud &amp; OpenSky</strong> — Optional city lookup &amp; live GCC radar (no key)</li>
              </ul>
            </div>
            <div className="ink-panel p-4 text-center text-sm leading-relaxed space-y-1">
              <p className="font-medium text-[var(--ink-text)]">
                An effort from{' '}
                <a
                  href="https://www.alasarjadeed.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Visit AL ASAR JADEED website"
                  className="font-bold underline underline-offset-4 hover:opacity-80"
                >
                  AL ASAR JADEED
                </a>
              </p>
              <p className="text-xs text-[var(--ink-muted)]">
                Built with the help of Google Gemini
              </p>
            </div>
            <footer className="border-t border-[var(--ink-hairline)] pt-4 text-center text-sm font-medium text-[var(--ink-text)] leading-relaxed">
              {t.aboutFooter}
            </footer>
          </div>
        )}
      </div>
    </div>
  );
}
