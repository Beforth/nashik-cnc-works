import type { Metadata, Viewport } from 'next';

/** The manifest is linked here, not in the root layout, so only the admin panel can be installed as an app. */
export const metadata: Metadata = {
  title: 'Admin',
  robots: { index: false, follow: false },
  manifest: '/admin-app/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'KE Admin' },
};

/**
 * `cover` makes the safe-area insets work, so the bottom bar clears the iPhone home indicator.
 * `resizes-content` keeps Save above the on-screen keyboard (Android).
 */
export const viewport: Viewport = {
  themeColor: '#FFFFFF',
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
};

/** The browser may offer installing before React has loaded; keep the offer for the "Install app" button. */
const KEEP_INSTALL_PROMPT = `
addEventListener('beforeinstallprompt', function (e) {
  e.preventDefault();
  window.adminInstallPrompt = e;
  dispatchEvent(new Event('admin-install-change'));
});`;

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-bg-cloud text-navy antialiased">
      <script dangerouslySetInnerHTML={{ __html: KEEP_INSTALL_PROMPT }} />
      {children}
    </div>
  );
}
