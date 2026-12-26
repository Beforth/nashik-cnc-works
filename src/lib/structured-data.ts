import { COMPANY, SERVICE_AREAS, SITE_URL } from '@/src/constants';
import { workshopMapsUrl } from '@/src/lib/maps-url';

type Settings = {
  companyName?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  gstin?: string | null;
  googleMapsUrl?: string | null;
} | null;

/**
 * schema.org data for the home page. Only facts already shown on the site: no ratings, opening hours
 * or claims. Returns a string that is safe inside a <script> tag.
 */
export function homeStructuredData(
  settings: Settings,
  services: readonly { name: string; description: string }[],
): string {
  const name = settings?.companyName?.trim() || 'Karan Engineers & Fabrication';
  const address = settings?.address?.trim() || COMPANY.tagline;
  const phone = (settings?.phone || COMPANY.phone).replace(/\D/g, '').slice(-10);
  const data = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'LocalBusiness',
        '@id': `${SITE_URL}/#business`,
        name,
        url: SITE_URL,
        logo: `${SITE_URL}/logo.png`,
        image: `${SITE_URL}/opengraph-image.jpg`,
        telephone: `+91${phone}`,
        email: settings?.email?.trim() || COMPANY.email,
        taxID: settings?.gstin?.trim() || COMPANY.gstin,
        address: {
          '@type': 'PostalAddress',
          streetAddress: address.split(/,?\s*Nashik/i)[0],
          addressLocality: 'Nashik',
          addressRegion: 'Maharashtra',
          postalCode: address.match(/\b\d{6}\b/)?.[0] ?? '422010',
          addressCountry: 'IN',
        },
        geo: { '@type': 'GeoCoordinates', latitude: 19.9585443, longitude: 73.7463225 },
        hasMap: workshopMapsUrl(settings?.googleMapsUrl),
        areaServed: SERVICE_AREAS.map((city) => ({ '@type': 'City', name: city })),
        sameAs: [COMPANY.indiaMartUrl],
        hasOfferCatalog: {
          '@type': 'OfferCatalog',
          name: 'Job work services',
          itemListElement: services.map((s) => ({
            '@type': 'Offer',
            itemOffered: { '@type': 'Service', name: s.name, description: s.description },
          })),
        },
      },
      { '@type': 'WebSite', '@id': `${SITE_URL}/#website`, name, url: SITE_URL },
    ],
  };
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
