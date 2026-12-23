import { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return (
      <p className="text-sm text-[var(--ink-muted)]">
        App is installed. You can open it from your home screen.
      </p>
    );
  }

  if (isInstallable) {
    return (
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => void install()}
          className={`ink-btn-primary inline-flex items-center justify-center gap-2 font-medium whitespace-nowrap shrink-0 ${
            compact ? 'min-h-[40px] px-3.5 py-2 text-xs' : 'min-h-[44px] px-4 py-2.5 text-sm'
          }`}
        >
          <Download className="h-4 w-4 shrink-0" />
          <span>Install App</span>
        </button>
        <p className="text-xs text-[var(--ink-muted)]">
          Installs this live web app for offline use on PC, mobile, tablet, or Android TV.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={`ink-btn inline-flex items-center justify-center gap-2 font-medium whitespace-nowrap shrink-0 ${
            compact ? 'min-h-[40px] px-3.5 py-2 text-xs' : 'min-h-[44px] px-4 py-2.5 text-sm'
          }`}
        >
          <Download className="h-4 w-4 shrink-0" />
          <span>{isIOS ? 'Install on iPad / iPhone' : 'Install / Add to Home screen'}</span>
        </button>
        <p className="text-xs text-[var(--ink-muted)]">
          If the install prompt doesn’t appear, use your browser menu (Chrome: “Install app” or “Add to Home screen”).
        </p>
      </div>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
        >
          <div className="ink-window w-full max-w-md p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <h3 id="install-guide-title" className="font-display text-lg font-semibold">
                Install Arooj Aamir Home
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg hover:bg-[var(--ink-surface)]"
                aria-label="Close instructions"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-4 text-sm text-[var(--ink-muted)] leading-relaxed">
              <div>
                <p className="font-medium text-[var(--ink-text)]">Android / Chrome / TV box</p>
                <ol className="mt-1 list-decimal list-inside space-y-1">
                  <li>Open this page in Chrome.</li>
                  <li>Open browser menu (⋮).</li>
                  <li>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                  <li>Launch it from the home screen for full-screen app mode.</li>
                </ol>
              </div>
              <div>
                <p className="font-medium text-[var(--ink-text)]">iPhone / iPad (Safari)</p>
                <ol className="mt-1 list-decimal list-inside space-y-1">
                  <li>Tap <strong>Share</strong>.</li>
                  <li>Choose <strong>Add to Home Screen</strong>.</li>
                  <li>Tap <strong>Add</strong>.</li>
                </ol>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="ink-btn-primary mt-6 w-full min-h-[44px] py-2.5 text-sm font-medium"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
}
