import { prisma } from './db';

export async function getSiteSettings() {
  return prisma.siteSettings.findUnique({
    where: { id: 'site-settings' },
  });
}

export async function getHeroImages() {
  return prisma.heroImage.findMany({
    orderBy: { sortOrder: 'asc' },
  });
}
