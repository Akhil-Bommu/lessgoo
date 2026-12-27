import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from './usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="neo-press inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl border-[2.5px] border-[#111111] bg-[#FFC83D] px-3 text-xs font-extrabold text-[#111111] neo-shadow-sm"
      >
        <Download className="h-4 w-4" />
        <span className={compact ? 'hidden sm:inline' : ''}>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="neo-press inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl border-[2.5px] border-[#111111] bg-[#FFC83D] px-3 text-xs font-extrabold text-[#111111] neo-shadow-sm"
        >
          <Share className="h-4 w-4" />
          <span className={compact ? 'hidden sm:inline' : ''}>Install</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-sm rounded-[22px] border-[3px] border-[#111111] bg-[#FAF7F0] p-6 neo-shadow-lg">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-display text-lg font-extrabold text-[#111111]">
                  Install lessgoo on iPhone
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close"
                  className="rounded-lg border-2 border-[#111111] bg-white p-1 text-[#111111]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-4 space-y-2 text-sm text-[#111111]">
                <li>
                  1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.
                </li>
                <li>
                  2. Scroll down and tap <strong>Add to Home Screen</strong>.
                </li>
                <li>
                  3. Tap <strong>Add</strong> to launch lessgoo full-screen from your home screen.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="neo-press mt-5 w-full rounded-xl border-[2.5px] border-[#111111] bg-[#FFC83D] py-2.5 text-sm font-extrabold text-[#111111] neo-shadow-sm"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
