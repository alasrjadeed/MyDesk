import { createRoot } from 'react-dom/client';
import { AppWithErrorBoundary } from './AppWithErrorBoundary.tsx';
import './index.css';

// Permanently remove any older cached bundle that rendered the WebGL-based
// OpenStreetMap embed (which fails on TV boxes / browsers without WebGL).
const LEGACY_WEBGL_MARKERS = [
  'openstreetmap.org/export/embed.html',
  'OSM.MapLibre.Map',
  'We are sorry, but it seems that your browser does not support WebGL',
];

async function purgeLegacyWebglCache(): Promise<boolean> {
  if (typeof caches === 'undefined') return false;
  try {
    const keys = await caches.keys();
    let found = false;
    for (const key of keys) {
      if (found) break;
      const cache = await caches.open(key);
      for (const req of await cache.keys()) {
        if (!/\.js(\?|$)/.test(req.url)) continue;
        const res = await cache.match(req);
        if (!res) continue;
        const text = await res.text().catch(() => '');
        if (LEGACY_WEBGL_MARKERS.some((marker) => text.includes(marker))) {
          found = true;
          break;
        }
      }
    }
    if (!found) return false;
    await Promise.all(keys.map((k) => caches.delete(k)));
    const regs = (await navigator.serviceWorker?.getRegistrations?.()) ?? [];
    await Promise.all(regs.map((r) => r.unregister()));
    return true;
  } catch {
    return false;
  }
}

function reloadFresh(): boolean {
  let attempts = 0;
  try {
    attempts = Number(window.sessionStorage.getItem('mydesk_webgl_purge') || '0');
    window.sessionStorage.setItem('mydesk_webgl_purge', String(attempts + 1));
  } catch {
    // ignore storage failures
  }
  if (attempts >= 2) return false;
  const url = new URL(window.location.href);
  url.searchParams.set('_mydesk_fresh', String(Date.now()));
  window.location.replace(url.toString());
  return true;
}

async function resetDevServiceWorkersAndCaches(): Promise<boolean> {
  let hadController = false;
  try {
    hadController = Boolean(navigator.serviceWorker?.controller);
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
    if (typeof caches !== 'undefined') {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {
    // Ignore storage errors in dev
  }
  return hadController;
}

if (import.meta.env.DEV) {
  // Never run a service worker in local dev — always serve fresh modules from Vite.
  void resetDevServiceWorkersAndCaches().then((hadController) => {
    if (hadController && navigator.serviceWorker?.controller) {
      window.location.reload();
      return;
    }
    createRoot(document.getElementById('root')!).render(<AppWithErrorBoundary />);
  });
} else {
  void purgeLegacyWebglCache().then((purged) => {
    if (purged && reloadFresh()) return;
    createRoot(document.getElementById('root')!).render(<AppWithErrorBoundary />);
  });
}
