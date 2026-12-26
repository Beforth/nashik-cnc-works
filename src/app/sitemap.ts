import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/src/constants';

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: SITE_URL }, { url: `${SITE_URL}/gallery` }, { url: `${SITE_URL}/profile` }];
}
