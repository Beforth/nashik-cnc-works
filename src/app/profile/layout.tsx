import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Poppins } from 'next/font/google';
import './profile-card.css';

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-poppins',
});

export const metadata: Metadata = {
  title: 'Digital Business Card',
  description:
    'Call, WhatsApp, get directions or send an enquiry to Karan Engineers & Fabrication: CNC, turning and milling job work in MIDC Ambad, Nashik.',
  alternates: { canonical: '/profile' },
};

export default function ProfileLayout({ children }: { children: ReactNode }) {
  return <div className={poppins.variable}>{children}</div>;
}
