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

export function AppWithErrorBoundary() {
  return (
    <ErrorBoundary fallback={(error, reset) => (
      <div style={{ padding: 20, color: '#181614', backgroundColor: '#f7f4ec', fontFamily: 'system-ui, sans-serif', textAlign: 'center', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <h1 style={{ fontSize: 24, marginBottom: 12 }}>MyDesk failed to load</h1>
        <pre style={{ textAlign: 'left', maxWidth: 500, whiteSpace: 'pre-wrap', wordBreak: 'break-word', color: '#c0392b' }}>{error.message}</pre>
        <button onClick={reset} style={{ marginTop: 16, padding: '10px 20px', backgroundColor: '#181614', color: '#f7f4ec', border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: 16 }}>
          Try Again
        </button>
      </div>
    )}>
      <App />
    </ErrorBoundary>
  );
}
