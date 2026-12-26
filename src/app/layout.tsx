import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { COMPANY, SITE_URL } from '@/src/constants';

const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], display: 'swap', variable: '--font-jakarta' });

/**
 * Pages set only `title`, `description` and `alternates.canonical`. Do not add `openGraph` to a page: it
 * would replace this whole object. Link previews use the page's own title and description, and the
 * picture from opengraph-image.jpg.
 */
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'CNC Job Work in Nashik | Karan Engineers & Fabrication',
    template: '%s | Karan Engineers & Fabrication',
  },
  description:
    `CNC, turning and milling job work, machined parts and laser welding in MIDC Ambad, Nashik. Send your drawing on WhatsApp or call ${COMPANY.phoneFormatted}.`,
  openGraph: { type: 'website', siteName: 'Karan Engineers & Fabrication', locale: 'en_IN' },
  twitter: { card: 'summary_large_image' },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-IN" className={jakarta.variable}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
