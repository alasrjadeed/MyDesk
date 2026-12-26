import { Component, ReactNode, useState } from 'react';
import App from './App.tsx';

interface Props {
  children: ReactNode;
  fallback: (error: Error, reset: () => void) => ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  reset = () => {
    this.setState({ error: null });
  };

  render() {
    if (this.state.error) {
      return this.props.fallback(this.state.error, this.reset);
    }
    return this.props.children;
  }
}

export async function clearMyDeskCacheAndReload(): Promise<void> {
  try {
    if (typeof caches !== 'undefined') {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    const regs = (await navigator.serviceWorker?.getRegistrations?.()) ?? [];
    await Promise.all(regs.map((r) => r.unregister()));
  } catch {
    // ignore
  }
  const url = new URL(window.location.href);
  url.searchParams.set('_mydesk_fresh', String(Date.now()));
  window.location.replace(url.toString());
}

export function AppWithErrorBoundary() {
  const [clearing, setClearing] = useState(false);
  return (
    <ErrorBoundary
      fallback={(error, reset) => (
        <div style={{ padding: 20, color: '#181614', backgroundColor: '#f7f4ec', fontFamily: 'system-ui, sans-serif', textAlign: 'center', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <h1 style={{ fontSize: 24, marginBottom: 12 }}>MyDesk failed to load</h1>
          <pre style={{ textAlign: 'left', maxWidth: 500, whiteSpace: 'pre-wrap', wordBreak: 'break-word', color: '#c0392b' }}>{error.message}</pre>
          <div style={{ display: 'flex', gap: 12, marginTop: 16, flexWrap: 'wrap', justifyContent: 'center' }}>
            <button onClick={reset} style={{ padding: '10px 20px', backgroundColor: '#181614', color: '#f7f4ec', border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: 16 }}>
              Try Again
            </button>
            <button
              disabled={clearing}
              onClick={() => { setClearing(true); void clearMyDeskCacheAndReload(); }}
              style={{ padding: '10px 20px', backgroundColor: '#e67c2a', color: '#181614', border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: 16 }}
            >
              {clearing ? 'Clearing…' : 'Clear Cache & Reload'}
            </button>
          </div>
        </div>
      )}
    >
      <App />
    </ErrorBoundary>
  );
}
