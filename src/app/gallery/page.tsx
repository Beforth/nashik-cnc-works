import type { Metadata } from 'next';
import Navbar from '@/src/components/Navbar';
import Footer from '@/src/components/Footer';
import StickyActions from '@/src/components/StickyActions';
import JobsGallerySection from '@/src/components/JobsGallerySection';
import { getGalleryPageCmsBundle } from '@/src/lib/cms-cache';
import { getMergedGalleryItems } from '@/src/lib/gallery-display';

/** Served as a ready-made page and rebuilt at most once a minute; admin saves refresh it at once. */
export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Job Work Gallery, Nashik',
  description:
    'Photos and videos of CNC, turning and milling job work, machined components and laser welding from our workshop in MIDC Ambad, Nashik.',
  alternates: { canonical: '/gallery' },
};

export default async function GalleryPage() {
  const { settings, galleryRaw } = await getGalleryPageCmsBundle();
  const items = getMergedGalleryItems(galleryRaw);

  return (
    <div className="min-h-screen">
      <Navbar settings={settings} />
      <JobsGallerySection
        items={items}
        settings={settings}
        topPaddingClassName="pt-28 sm:pt-32"
        headingAs="h1"
      />
      <Footer settings={settings} />
      <StickyActions settings={settings} />
    </div>
  );
}
