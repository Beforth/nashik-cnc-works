'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { EnquirySummary, ReplyButtons, type EnquiryRow } from '@/src/components/AdminEnquiries';
import {
  Button,
  EmptyState,
  ErrorState,
  PageHeader,
  RefreshButton,
  SkeletonRows,
  cardClass,
} from '@/src/components/admin/ui';
import { adminFetch, errorText } from '@/src/lib/admin-api';
import { goToAdmin } from '@/src/lib/admin-nav';
import { cn } from '@/src/lib/utils';

type Analytics = {
  rangeDays: number;
  series: { date: string; enquiries: number }[];
  totalsInRange: { enquiries: number };
  totalsAllTime: { enquiries: number };
  profileViewsTotal: number;
};

const shortDate = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

function Stat({
  label,
  value,
  className,
  children,
}: {
  label: string;
  /** null while unknown: never shown as 0. */
  value: number | null;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn(cardClass, 'flex flex-col p-4 sm:p-5', className)}>
      <p className="text-sm font-semibold text-muted-grey">{label}</p>
      <p className="mt-1 text-3xl font-extrabold tabular-nums text-navy">
        {value === null ? '–' : value.toLocaleString('en-IN')}
      </p>
      <div className="mt-auto pt-3 text-[13px] text-muted-grey">{children}</div>
    </div>
  );
}

function DailyBars({ series }: { series: Analytics['series'] }) {
  const max = Math.max(1, ...series.map((d) => d.enquiries));
  return (
    <div>
      <div className="flex h-8 items-end gap-0.5" aria-hidden>
        {series.map((d) => (
          <span
            key={d.date}
            title={`${shortDate(d.date)}: ${d.enquiries}`}
            className={cn('flex-1 rounded-t-sm', d.enquiries ? 'bg-machine-orange' : 'bg-border-grey')}
            style={{ height: d.enquiries ? `${Math.max(25, (d.enquiries / max) * 100)}%` : '2px' }}
          />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs">
        <span>{shortDate(series[0].date)}</span>
        <span>{shortDate(series[series.length - 1].date)}</span>
      </div>
    </div>
  );
}

export default function AdminOverview({
  newCount,
  version,
  onRefresh,
}: {
  newCount: number | null;
  /** Goes up whenever an enquiry was read or deleted, or Refresh was tapped. */
  version: number;
  onRefresh: () => void;
}) {
  const [data, setData] = useState<{ analytics: Analytics; latest: EnquiryRow[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [analytics, latest] = await Promise.all([
        adminFetch<Analytics>('/api/admin/analytics'),
        adminFetch<{ items: EnquiryRow[] }>('/api/admin/enquiries?pageSize=5'),
      ]);
      setData({ analytics, latest: latest.items });
      setError(null);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, version]);

  return (
    <>
      <PageHeader title="Overview" hint="What is happening on your website.">
        <RefreshButton
          busy={loading}
          onClick={onRefresh}
        />
      </PageHeader>

      {error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : !data ? (
        <SkeletonRows />
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            <Stat label="New enquiries" value={newCount}>
              {newCount === null ? 'Not loaded. Tap Refresh.' : newCount ? 'Not opened yet.' : 'You are up to date.'}
            </Stat>
            <Stat label={`Last ${data.analytics.rangeDays} days`} value={data.analytics.totalsInRange.enquiries}>
              <DailyBars series={data.analytics.series} />
            </Stat>
            <Stat
              className="col-span-2 sm:col-span-1"
              label="Profile card views, all time"
              value={data.analytics.profileViewsTotal}
            >
              <a
                href="/profile"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-bold text-navy underline underline-offset-2"
              >
                Open profile card
                <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              </a>
            </Stat>
          </div>

          <section>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-lg font-extrabold text-navy">Latest enquiries</h2>
              <Button onClick={() => goToAdmin('enquiry')}>See all {data.analytics.totalsAllTime.enquiries}</Button>
            </div>
            {data.latest.length === 0 ? (
              <EmptyState title="No enquiries yet" hint="They appear here when someone fills in the form on your website." />
            ) : (
              <ul className={cn(cardClass, 'divide-y divide-border-grey')}>
                {data.latest.map((row) => (
                  <li key={row.id} className="flex flex-col gap-3 p-4 md:flex-row md:items-center">
                    <button
                      type="button"
                      onClick={() => goToAdmin('enquiry', row.id)}
                      className="min-w-0 flex-1 cursor-pointer rounded text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-machine-orange"
                    >
                      <EnquirySummary row={row} />
                    </button>
                    <ReplyButtons row={row} compact />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </>
  );
}
