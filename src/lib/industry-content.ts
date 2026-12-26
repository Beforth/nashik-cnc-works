import { prisma } from './db';

export async function getIndustryItems() {
  return prisma.industryItem.findMany({
    orderBy: { sortOrder: 'asc' },
  });
}
