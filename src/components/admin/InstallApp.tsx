'use client';

import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';

declare global {
  interface Window {
    /** Saved by the script in app/admin/layout.tsx. Can be used once. */
    adminInstallPrompt?: Event & { prompt: () => Promise<unknown> };
  }
}

/**
 * "Install app" menu entry. Chrome, Edge and Samsung Internet show their install dialog. iPhones have no
 * such dialog, so there it explains the steps. Hidden when already installed or not supported.
 */
export default function InstallApp({ className }: { className: string }) {
  const [mode, setMode] = useState<'hidden' | 'prompt' | 'ios'>('hidden');

  useEffect(() => {
    const update = () => {
      const installed = window.matchMedia('(display-mode: standalone)').matches;
      // iPads present themselves as Macs, but Macs have no touch screen.
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
      setMode(installed ? 'hidden' : window.adminInstallPrompt ? 'prompt' : ios ? 'ios' : 'hidden');
    };
    update();
    window.addEventListener('admin-install-change', update);
    return () => window.removeEventListener('admin-install-change', update);
  }, []);

  if (mode === 'hidden') return null;

  const label = (
    <>
      <Download className="h-4.5 w-4.5 text-muted-grey" aria-hidden />
      Install app
    </>
  );

  if (mode === 'ios') {
    return (
      <details>
        <summary className={className}>{label}</summary>
        <p className="px-3 pb-2 text-sm text-muted-grey">
          Tap the browser&rsquo;s Share button, then <strong className="text-navy">Add to Home Screen</strong>.
        </p>
      </details>
    );
  }

  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        void window.adminInstallPrompt?.prompt();
        window.adminInstallPrompt = undefined;
        setMode('hidden');
      }}
    >
      {label}
    </button>
  );
}
