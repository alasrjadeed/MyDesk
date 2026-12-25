import { createDefaultDeskStore } from '../data/presets';
import type { DeskStore } from '../types';

const STORAGE_KEY = 'mydesk_eink_store_v1';

// Clear stale Riyadh selection from older installs; GPS / Bahrain is the default.
function normalizeLocation(settings: DeskStore['settings']): DeskStore['settings'] {
  const customCity = settings.customLocation?.city ?? '';
  const isLegacyRiyadh =
    settings.locationId === 'riyadh' || /riyadh/i.test(customCity);
  return isLegacyRiyadh
    ? { ...settings, locationId: 'bahrain', customLocation: null }
    : settings;
}

export function loadDeskStore(): DeskStore {
  if (typeof window === 'undefined') return createDefaultDeskStore();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultDeskStore();
    const parsed = JSON.parse(raw) as Partial<DeskStore>;
    const defaults = createDefaultDeskStore();
    if (!parsed || typeof parsed !== 'object') return defaults;

    return {
      version: 1,
      settings: normalizeLocation({
        ...defaults.settings,
        ...(parsed.settings ?? {}),
        // Migrate older installs to the new orange/black default theme.
        colorTheme: (parsed.settings as { colorTheme?: unknown } | undefined)?.colorTheme
          ? ((parsed.settings as { colorTheme: DeskStore['settings']['colorTheme'] }).colorTheme)
          : 'orange',
        customAccent:
          typeof (parsed.settings as { customAccent?: unknown } | undefined)?.customAccent === 'string'
            ? ((parsed.settings as { customAccent: string }).customAccent)
            : defaults.settings.customAccent,
        deskName:
          (parsed.settings as { deskName?: unknown } | undefined)?.deskName === 'Arooj Aamir Home'
            ? defaults.settings.deskName
            : (typeof (parsed.settings as { deskName?: unknown } | undefined)?.deskName === 'string'
              ? ((parsed.settings as { deskName: string }).deskName)
              : defaults.settings.deskName),
        showAppsOnHome: {
          ...defaults.settings.showAppsOnHome,
          ...(parsed.settings?.showAppsOnHome ?? {}),
        },
        voice: {
          ...defaults.settings.voice,
          ...(parsed.settings?.voice ?? {}),
        },
      }),
      events: Array.isArray(parsed.events) ? parsed.events : defaults.events,
      notes: Array.isArray(parsed.notes) ? parsed.notes : defaults.notes,
      deals: Array.isArray(parsed.deals) ? parsed.deals : defaults.deals,
      weatherCache: parsed.weatherCache ?? null,
    };
  } catch {
    return createDefaultDeskStore();
  }
}

export function saveDeskStore(store: DeskStore): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

export function exportDeskBackup(store: DeskStore): void {
  const blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `arooj-aamir-home-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseImportedBackup(raw: string): DeskStore | null {
  try {
    const parsed = JSON.parse(raw) as Partial<DeskStore>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (!parsed.settings && !Array.isArray(parsed.notes) && !Array.isArray(parsed.events)) {
      return null;
    }
    const defaults = createDefaultDeskStore();
    return {
      version: 1,
      settings: normalizeLocation({
        ...defaults.settings,
        ...(parsed.settings ?? {}),
        // Migrate older installs to the new orange/black default theme.
        colorTheme: (parsed.settings as { colorTheme?: unknown } | undefined)?.colorTheme
          ? ((parsed.settings as { colorTheme: DeskStore['settings']['colorTheme'] }).colorTheme)
          : 'orange',
        customAccent:
          typeof (parsed.settings as { customAccent?: unknown } | undefined)?.customAccent === 'string'
            ? ((parsed.settings as { customAccent: string }).customAccent)
            : defaults.settings.customAccent,
        deskName:
          (parsed.settings as { deskName?: unknown } | undefined)?.deskName === 'Arooj Aamir Home'
            ? defaults.settings.deskName
            : (typeof (parsed.settings as { deskName?: unknown } | undefined)?.deskName === 'string'
              ? ((parsed.settings as { deskName: string }).deskName)
              : defaults.settings.deskName),
        showAppsOnHome: {
          ...defaults.settings.showAppsOnHome,
          ...(parsed.settings?.showAppsOnHome ?? {}),
        },
        voice: {
          ...defaults.settings.voice,
          ...(parsed.settings?.voice ?? {}),
        },
      }),
      events: Array.isArray(parsed.events) ? parsed.events : defaults.events,
      notes: Array.isArray(parsed.notes) ? parsed.notes : defaults.notes,
      deals: Array.isArray(parsed.deals) ? parsed.deals : defaults.deals,
      weatherCache: parsed.weatherCache ?? null,
    };
  } catch {
    return null;
  }
}
