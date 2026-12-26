import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <h1 className="text-3xl font-extrabold text-navy sm:text-4xl">Page not found</h1>
      <p className="mt-3 text-muted-grey">This page does not exist or has moved.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/" className="rounded-xl bg-navy px-6 py-3 text-sm font-bold text-white hover:bg-steel">
          Go to the home page
        </Link>
        <Link
          href="/gallery"
          className="rounded-xl border border-border-grey bg-white px-6 py-3 text-sm font-bold text-navy hover:bg-bg-cloud"
        >
          See our work
        </Link>
      </div>
    </main>
  );
}
