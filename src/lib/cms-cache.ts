import { unstable_cache, revalidatePath, revalidateTag } from 'next/cache';
import { getSiteSettings, getHeroImages } from './site-content';
import { getServices } from './service-content';
import { getGalleryItems } from './gallery-content';
import { getInfrastructureItems } from './infrastructure-content';
import { getIndustryItems } from './industry-content';

/** Tag for all public CMS read caches (home, gallery, page-sections API). */
export const CMS_PUBLIC_CACHE_TAG = 'cms-public';

/** How long cached CMS reads stay fresh between manual invalidations. */
const REVALIDATE_SECONDS = 60;

/**
 * Caches one query. A failed query throws inside the cache, so Next never stores it and keeps serving
 * the last good value. Only when there is no good value either do we retry once, then use `fallback`
 * (the page then shows the built-in content from constants.ts). One failed query affects one section.
 */
function cachedRead<T>(key: string, load: () => Promise<T>, fallback: T): () => Promise<T> {
  const read = unstable_cache(load, [key], {
    revalidate: REVALIDATE_SECONDS,
    tags: [CMS_PUBLIC_CACHE_TAG],
  });
  return async () => {
    try {
      return await read().catch(read);
    } catch (error) {
      console.error(`CMS read failed, using built-in content: ${key}`, error);
      return fallback;
    }
  };
}

const readSettings = cachedRead('cms-settings', getSiteSettings, null);
const readHeroImages = cachedRead('cms-hero', getHeroImages, []);
const readServices = cachedRead('cms-services', getServices, []);
const readGallery = cachedRead('cms-gallery', getGalleryItems, []);
const readInfrastructure = cachedRead('cms-infrastructure', getInfrastructureItems, []);
const readIndustries = cachedRead('cms-industries', getIndustryItems, []);

export async function getHomeCmsBundle() {
  const [settings, heroImages, services, galleryRaw, infrastructureItems, industryItems] = await Promise.all([
    readSettings(),
    readHeroImages(),
    readServices(),
    readGallery(),
    readInfrastructure(),
    readIndustries(),
  ]);
  return { settings, heroImages, services, galleryRaw, infrastructureItems, industryItems };
}

/** Profile page only needs settings + services + gallery. */
export async function getProfileCmsBundle() {
  const [settings, services, galleryRaw] = await Promise.all([readSettings(), readServices(), readGallery()]);
  return { settings, services, galleryRaw };
}

export async function getGalleryPageCmsBundle() {
  const [settings, galleryRaw] = await Promise.all([readSettings(), readGallery()]);
  return { settings, galleryRaw };
}

export async function getPageSectionsCmsBundle() {
  const [heroImages, settings, galleryRaw] = await Promise.all([readHeroImages(), readSettings(), readGallery()]);
  return { heroImages, settings, galleryRaw };
}

/**
 * Call after admin (or API) mutations that affect the public site.
 * Revalidates the `unstable_cache` tag and the root layout so home, /gallery and /profile pick up new
 * content without waiting for the 60s TTL.
 */
export function revalidatePublicCmsCache() {
  revalidateTag(CMS_PUBLIC_CACHE_TAG);
  revalidatePath('/', 'layout');
}
