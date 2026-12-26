import { prisma } from './db';

export async function getServices() {
  return prisma.service.findMany({
    orderBy: { sortOrder: 'asc' },
  });
}
