// Optional cloud sync via Supabase Auth + PostgREST, using plain fetch so the
// app stays dependency-free and fully usable offline / without an account.
//
// The anon (publishable) key is safe to ship in the client bundle: row-level
// security on public.mydesk_stores restricts every row to its owner. See
// docs/SYNC_SETUP.md for the one-time project setup.

import type { DeskStore } from '../types';
import { parseImportedBackup } from './deskStorage';

const SESSION_KEY = 'mydesk_supabase_session_v1';
const SYNC_META_KEY = 'mydesk_supabase_sync_meta_v1';

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)
  ?.trim()
  .replace(/\/+$/, '');
const SUPABASE_ANON_KEY = (
  import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
)?.trim();

export function isSyncConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

export interface SyncSession {
  accessToken: string;
  refreshToken: string;
  /** Epoch milliseconds when the access token expires. */
  expiresAt: number;
  userId: string | null;
  email: string | null;
}

export interface SyncMeta {
  userId: string | null;
  /** updated_at of the remote row as of the last successful sync. */
  lastSyncedUpdatedAt: string;
  /** Hash of the store JSON as of the last successful sync. */
  lastSyncedHash: string;
}

export interface RemoteStore {
  store: DeskStore;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Store hashing (change detection only — not a security primitive)
// ---------------------------------------------------------------------------

export function hashStore(store: DeskStore): string {
  const raw = JSON.stringify(store);
  // FNV-1a, 32-bit, run twice with different seeds to make collisions
  // (which would only mean a missed auto-push) vanishingly unlikely.
  const fnv = (seed: number): string => {
    let hash = seed;
    for (let i = 0; i < raw.length; i += 1) {
      hash ^= raw.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(16).padStart(8, '0');
  };
  return `${raw.length}:${fnv(0x811c9dc5)}${fnv(0x01000193)}`;
}

// ---------------------------------------------------------------------------
// Sync metadata
// ---------------------------------------------------------------------------

export function getSyncMeta(): SyncMeta | null {
  try {
    const raw = window.localStorage.getItem(SYNC_META_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SyncMeta>;
    if (
      typeof parsed.lastSyncedUpdatedAt !== 'string' ||
      typeof parsed.lastSyncedHash !== 'string'
    ) {
      return null;
    }
    return {
      userId: typeof parsed.userId === 'string' ? parsed.userId : null,
      lastSyncedUpdatedAt: parsed.lastSyncedUpdatedAt,
      lastSyncedHash: parsed.lastSyncedHash,
    };
  } catch {
    return null;
  }
}

export function setSyncMeta(
  userId: string | null,
  updatedAt: string,
  store: DeskStore
): void {
  try {
    const meta: SyncMeta = {
      userId,
      lastSyncedUpdatedAt: updatedAt,
      lastSyncedHash: hashStore(store),
    };
    window.localStorage.setItem(SYNC_META_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota errors; sync still works, just less cleverly.
  }
}

/** True when the local store matches what was last synced (no local edits). */
export function isLocalClean(store: DeskStore, meta: SyncMeta | null): boolean {
  return meta !== null && hashStore(store) === meta.lastSyncedHash;
}

// ---------------------------------------------------------------------------
// Session storage
// ---------------------------------------------------------------------------

function readStoredSession(): SyncSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SyncSession>;
    if (
      typeof parsed.accessToken !== 'string' ||
      typeof parsed.refreshToken !== 'string' ||
      typeof parsed.expiresAt !== 'number'
    ) {
      return null;
    }
    return {
      accessToken: parsed.accessToken,
      refreshToken: parsed.refreshToken,
      expiresAt: parsed.expiresAt,
      userId: typeof parsed.userId === 'string' ? parsed.userId : null,
      email: typeof parsed.email === 'string' ? parsed.email : null,
    };
  } catch {
    return null;
  }
}

function saveSession(session: SyncSession): void {
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors.
  }
}

function clearSession(): void {
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore.
  }
}

/** Best-effort decode of a JWT payload to recover sub/email. */
function decodeJwtClaims(token: string): { sub?: string; email?: string } {
  try {
    const payload = token.split('.')[1];
    if (!payload) return {};
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const json = decodeURIComponent(
      atob(padded)
        .split('')
        .map((c) => `%${c.charCodeAt(0).toString(16).padStart(2, '0')}`)
        .join('')
    );
    const claims = JSON.parse(json) as { sub?: unknown; email?: unknown };
    return {
      sub: typeof claims.sub === 'string' ? claims.sub : undefined,
      email: typeof claims.email === 'string' ? claims.email : undefined,
    };
  } catch {
    return {};
  }
}

function sessionFromTokens(
  accessToken: string,
  refreshToken: string,
  expiresInSeconds: number,
  user?: { id?: unknown; email?: unknown } | null
): SyncSession {
  const claims = decodeJwtClaims(accessToken);
  return {
    accessToken,
    refreshToken,
    expiresAt: Date.now() + Math.max(0, expiresInSeconds) * 1000,
    userId:
      typeof user?.id === 'string' ? user.id : (claims.sub ?? null),
    email:
      typeof user?.email === 'string' ? user.email : (claims.email ?? null),
  };
}

/**
 * If the URL hash carries Supabase magic-link tokens
 * (#access_token=...&refresh_token=...), store the session and clean the
 * hash back to the settings route. The app uses hash routing, so the hash
 * is only treated as auth when it actually contains access_token.
 * Returns true when a session was captured.
 */
export function captureSessionFromUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash.replace(/^#/, '');
  if (!hash.includes('access_token=')) return false;
  try {
    const params = new URLSearchParams(hash);
    const accessToken = params.get('access_token');
    const refreshToken = params.get('refresh_token');
    if (!accessToken || !refreshToken) return false;
    const expiresIn = Number(params.get('expires_in')) || 3600;
    saveSession(sessionFromTokens(accessToken, refreshToken, expiresIn));
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${window.location.search}#settings`
    );
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Auth API
// ---------------------------------------------------------------------------

async function errorMessageFromResponse(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as Record<string, unknown>;
    const message =
      body.msg ?? body.message ?? body.error_description ?? body.error;
    if (typeof message === 'string' && message) return message;
  } catch {
    // Non-JSON error body.
  }
  return `Request failed (${res.status}).`;
}

async function refreshSession(session: SyncSession): Promise<SyncSession | null> {
  if (!isSyncConfigured()) return null;
  try {
    const res = await fetch(
      `${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`,
      {
        method: 'POST',
        headers: {
          apikey: SUPABASE_ANON_KEY as string,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refresh_token: session.refreshToken }),
      }
    );
    if (!res.ok) {
      clearSession();
      return null;
    }
    const body = (await res.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      user?: { id?: unknown; email?: unknown };
    };
    if (!body.access_token || !body.refresh_token) {
      clearSession();
      return null;
    }
    const next = sessionFromTokens(
      body.access_token,
      body.refresh_token,
      body.expires_in ?? 3600,
      body.user
    );
    // Keep known identity if the refresh response omits it.
    next.userId = next.userId ?? session.userId;
    next.email = next.email ?? session.email;
    saveSession(next);
    return next;
  } catch {
    // Network failure: keep the stored session so a later attempt can retry,
    // but report signed-out for now.
    return null;
  }
}

/**
 * Current session, refreshing the access token first if it has expired or
 * is about to. Returns null when sync is unconfigured or signed out.
 */
export async function getSession(): Promise<SyncSession | null> {
  if (!isSyncConfigured()) return null;
  const session = readStoredSession();
  if (!session) return null;
  if (session.expiresAt - Date.now() > 60_000) return session;
  return refreshSession(session);
}

/** Synchronous peek at the stored session (no refresh) for first render. */
export function getStoredSession(): SyncSession | null {
  if (!isSyncConfigured()) return null;
  return readStoredSession();
}

export async function signInWithEmail(
  email: string
): Promise<{ ok: boolean; error?: string }> {
  if (!isSyncConfigured()) {
    return { ok: false, error: 'Cloud sync is not set up yet.' };
  }
  try {
    const redirectTo = `${window.location.origin}${window.location.pathname}`;
    const res = await fetch(
      `${SUPABASE_URL}/auth/v1/otp?redirect_to=${encodeURIComponent(redirectTo)}`,
      {
        method: 'POST',
        headers: {
          apikey: SUPABASE_ANON_KEY as string,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, create_user: true }),
      }
    );
    if (!res.ok) return { ok: false, error: await errorMessageFromResponse(res) };
    return { ok: true };
  } catch {
    return { ok: false, error: 'Could not reach the sync server. Check your connection.' };
  }
}

export async function signOut(): Promise<void> {
  const session = readStoredSession();
  clearSession();
  if (!isSyncConfigured() || !session) return;
  try {
    await fetch(`${SUPABASE_URL}/auth/v1/logout`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY as string,
        Authorization: `Bearer ${session.accessToken}`,
      },
    });
  } catch {
    // Best effort only; the local session is already cleared.
  }
}

// ---------------------------------------------------------------------------
// PostgREST (mydesk_stores)
// ---------------------------------------------------------------------------

async function requireSession(): Promise<SyncSession> {
  const session = await getSession();
  if (!session || !session.userId) {
    throw new Error('Not signed in to cloud sync.');
  }
  return session;
}

/**
 * Fetch this user's remote store, or null if none exists yet.
 * The pulled JSON is validated/normalised through parseImportedBackup
 * before it is handed back, so a malformed row can never be applied.
 */
export async function pullRemoteStore(): Promise<RemoteStore | null> {
  const session = await requireSession();
  const url =
    `${SUPABASE_URL}/rest/v1/mydesk_stores` +
    `?select=store,updated_at&user_id=eq.${encodeURIComponent(session.userId as string)}`;
  const res = await fetch(url, {
    headers: {
      apikey: SUPABASE_ANON_KEY as string,
      Authorization: `Bearer ${session.accessToken}`,
    },
  });
  if (!res.ok) throw new Error(await errorMessageFromResponse(res));
  const rows = (await res.json()) as { store?: unknown; updated_at?: unknown }[];
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const row = rows[0];
  const store = parseImportedBackup(JSON.stringify(row.store ?? null));
  if (!store) throw new Error('Cloud copy could not be read (unexpected format).');
  return {
    store,
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : '',
  };
}

/** Upsert this user's store. Returns the row's updated_at. */
export async function pushRemoteStore(store: DeskStore): Promise<string> {
  const session = await requireSession();
  const updatedAt = new Date().toISOString();
  const res = await fetch(`${SUPABASE_URL}/rest/v1/mydesk_stores?on_conflict=user_id`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY as string,
      Authorization: `Bearer ${session.accessToken}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=representation',
    },
    body: JSON.stringify({
      user_id: session.userId,
      store,
      updated_at: updatedAt,
    }),
  });
  if (!res.ok) throw new Error(await errorMessageFromResponse(res));
  try {
    const rows = (await res.json()) as { updated_at?: unknown }[];
    if (Array.isArray(rows) && typeof rows[0]?.updated_at === 'string') {
      return rows[0].updated_at;
    }
  } catch {
    // Fall through to the timestamp we sent.
  }
  return updatedAt;
}
