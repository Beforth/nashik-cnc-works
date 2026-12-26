import { NextResponse } from 'next/server';
import { isCloudinaryConfigured, signUpload } from '@/src/lib/cloudinary-server';
import { requireAdminSession } from '@/src/lib/require-admin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** Admin only: signed form fields so the browser can upload a photo or video straight to Cloudinary. */
export async function POST(request: Request) {
  const unauthorized = await requireAdminSession();
  if (unauthorized) return unauthorized;

  if (!isCloudinaryConfigured()) {
    return NextResponse.json(
      { error: 'Cloudinary is not configured. Set CLOUDINARY_* in .env.' },
      { status: 503 },
    );
  }
  const body = (await request.json().catch(() => ({}))) as { kind?: unknown };
  if (body.kind !== 'image' && body.kind !== 'video') {
    return NextResponse.json({ error: 'kind must be "image" or "video"' }, { status: 400 });
  }
  return NextResponse.json(signUpload(body.kind));
}
