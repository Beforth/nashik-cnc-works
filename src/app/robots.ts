import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/src/constants';

/** /admin is not listed here on purpose: Google must be able to open it to see its "noindex". */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: '/api/' },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
