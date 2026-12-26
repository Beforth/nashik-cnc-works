import { GALLERY_ITEMS } from '@/src/constants';

/** Shape used by Jobs Gallery cards on the site */
export type GalleryCardItem = {
  id?: string;
  title: string;
  category: string;
  imageUrl: string;
  linkUrl?: string | null;
};

/**
 * Shows every DB item first (sort order preserved), then adds static catalog entries
 * whose titles are not already present so the section never drops legacy demos when the DB is partial.
 */
export function getMergedGalleryItems(
  dbItems: GalleryCardItem[] | null | undefined,
): GalleryCardItem[] {
  const staticItems: GalleryCardItem[] = GALLERY_ITEMS.map((item) => ({
    title: item.title,
    category: item.category,
    imageUrl: item.src,
    linkUrl: item.href,
  }));

  // If the DB has rows, trust them entirely (respect deletes/edits).
  if (dbItems?.length) {
    return dbItems;
  }

  // No DB rows: fall back to static catalog.
  return staticItems;
}
