import { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import { revalidatePublicCmsCache } from '@/src/lib/cms-cache';
import { prisma } from '@/src/lib/db';
import { requireAdminSession } from '@/src/lib/require-admin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const TABLES = {
  services: Prisma.sql`"Service"`,
  machines: Prisma.sql`"InfrastructureItem"`,
  industries: Prisma.sql`"IndustryItem"`,
  gallery: Prisma.sql`"GalleryItem"`,
  photos: Prisma.sql`"HeroImage"`,
} as const;

/** Saves a whole list order in one statement, so the website can never show a half-saved order. */
export async function PUT(request: Request) {
  const unauthorized = await requireAdminSession();
  if (unauthorized) return unauthorized;

  const body = (await request.json().catch(() => ({}))) as { list?: unknown; ids?: unknown };
  const table =
    typeof body.list === 'string' && Object.hasOwn(TABLES, body.list)
      ? TABLES[body.list as keyof typeof TABLES]
      : null;
  const ids = body.ids;
  if (!table || !Array.isArray(ids) || ids.length === 0 || ids.length > 1000 || !ids.every((id) => typeof id === 'string')) {
    return NextResponse.json({ error: 'Provide a list name and its item ids.' }, { status: 400 });
  }

  try {
    await prisma.$executeRaw`
      UPDATE ${table} AS item SET "sortOrder" = (sorted.position - 1)::int
      FROM unnest(${ids}::text[]) WITH ORDINALITY AS sorted(id, position)
      WHERE item.id = sorted.id`;
  } catch (e) {
    console.error('[PUT /api/admin/order]', e);
    return NextResponse.json({ error: 'Could not save the order.' }, { status: 500 });
  }
  revalidatePublicCmsCache();
  return NextResponse.json({ success: true });
}
