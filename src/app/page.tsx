import type { Metadata } from 'next';
import HomePage from '@/src/components/HomePage';
import { SERVICES } from '@/src/constants';
import { getHomeCmsBundle } from '@/src/lib/cms-cache';
import { getMergedGalleryItems } from '@/src/lib/gallery-display';
import { homeStructuredData } from '@/src/lib/structured-data';

/** Served as a ready-made page and rebuilt at most once a minute; admin saves refresh it at once. */
export const revalidate = 60;

export const metadata: Metadata = { alternates: { canonical: '/' } };

export default async function Page() {
  const { settings, heroImages, services, galleryRaw, infrastructureItems, industryItems } =
    await getHomeCmsBundle();
  const galleryItems = getMergedGalleryItems(galleryRaw);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: homeStructuredData(settings, services.length ? services : SERVICES) }}
      />
      <HomePage
        settings={settings}
        heroImages={heroImages}
        services={services}
        galleryItems={galleryItems}
        infrastructureItems={infrastructureItems}
        industryItems={industryItems}
      />
    </>
  );
}
