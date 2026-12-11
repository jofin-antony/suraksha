import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';

export const PWAInstallBanner: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled || dismissed || (!isInstallable && !isIOS)) {
    return null;
  }

  return (
    <section
      aria-label="Install app on phone"
      className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 flex items-center justify-between gap-3"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <Smartphone className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
        <p className="text-sm font-semibold text-slate-800 truncate">
          Install Suraksha AI on Phone (ഫോണിൽ ഇൻസ്റ്റാൾ ചെയ്യുക)
        </p>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {isInstallable ? (
          <button
            type="button"
            onClick={install}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Install</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Add to iPhone</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Hide install prompt"
          className="min-h-[44px] min-w-[44px] rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 border border-slate-200 shadow-xl">
            <h3 id="pwa-guide-title" className="text-lg font-bold text-slate-950">
              Install on iPhone / iPad
            </h3>
            <ol className="mt-4 space-y-2 text-base text-slate-800 list-decimal list-inside">
              <li>
                Tap <strong>Share</strong> in Safari&apos;s bottom bar.
              </li>
              <li>
                Tap <strong>Add to Home Screen</strong>.
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-base font-bold cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </section>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 right-4 sm:right-auto z-40 flex items-center gap-2.5 rounded-xl bg-amber-700 px-4 py-2.5 text-sm font-semibold text-white shadow-lg"
    >
      <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>Offline — Instant keyword check active.</span>
    </div>
  );
};
