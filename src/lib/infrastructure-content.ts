import { prisma } from './db';

export async function getInfrastructureItems() {
  return prisma.infrastructureItem.findMany({
    orderBy: { sortOrder: 'asc' },
  });
}
