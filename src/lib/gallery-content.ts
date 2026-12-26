import { prisma } from './db';

export async function getGalleryItems() {
  return prisma.galleryItem.findMany({
    orderBy: { sortOrder: 'asc' },
  });
}
