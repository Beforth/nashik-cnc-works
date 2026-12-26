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

/** A card on large screens; on phones one of three numbers in a single slim strip. */
function Stat({
  label,
  phoneLabel,
  value,
  highlight,
  children,
}: {
  label: string;
  phoneLabel: string;
  /** null while unknown: never shown as 0. */
  value: number | null;
  highlight?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col px-3 py-2.5 sm:rounded-xl sm:border sm:border-border-grey sm:bg-white sm:p-5">
      <p className="truncate text-[13px] font-semibold text-muted-grey sm:hidden">{phoneLabel}</p>
      <p className="hidden text-sm font-semibold text-muted-grey sm:block">{label}</p>
      <p className={cn('text-2xl font-extrabold tabular-nums sm:mt-1 sm:text-3xl', highlight ? 'text-orange-700' : 'text-navy')}>
        {value === null ? '–' : value.toLocaleString('en-IN')}
      </p>
      <div className="mt-auto hidden pt-3 text-[13px] text-muted-grey sm:block">{children}</div>
    </div>
  );
}

function ProfileLink() {
  return (
    <a
      href="/profile"
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-navy underline underline-offset-2 sm:min-h-0 sm:text-[13px]"
    >
      Open profile card
      <ExternalLink className="h-3.5 w-3.5" aria-hidden />
    </a>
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

      {error && data ? (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
          Not refreshed. {error}
        </p>
      ) : null}
      {error && !data ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : !data ? (
        <SkeletonRows />
      ) : (
        <div className="space-y-5 sm:space-y-8">
          <div className="grid grid-cols-3 divide-x divide-border-grey rounded-xl border border-border-grey bg-white sm:gap-4 sm:divide-x-0 sm:rounded-none sm:border-0 sm:bg-transparent">
            <Stat label="New enquiries" phoneLabel="New" value={newCount} highlight={Boolean(newCount)}>
              {newCount === null ? 'Not loaded. Tap Refresh.' : newCount ? 'Not opened yet.' : 'You are up to date.'}
            </Stat>
            <Stat
              label={`Enquiries, last ${data.analytics.rangeDays} days`}
              phoneLabel={`Last ${data.analytics.rangeDays} days`}
              value={data.analytics.totalsInRange.enquiries}
            >
              <DailyBars series={data.analytics.series} />
            </Stat>
            <Stat label="Profile card views, all time" phoneLabel="Card views" value={data.analytics.profileViewsTotal}>
              <ProfileLink />
            </Stat>
          </div>

          <section>
            <div className="mb-2 flex items-center justify-between gap-3 sm:mb-3">
              <h2 className="text-lg font-extrabold text-navy">Latest enquiries</h2>
              <Button
                className="max-sm:-mr-3 max-sm:border-0 max-sm:bg-transparent max-sm:px-3"
                onClick={() => {
                  goToAdmin('enquiry');
                  window.scrollTo(0, 0);
                }}
              >
                See all {data.analytics.totalsAllTime.enquiries}
              </Button>
            </div>
            {data.latest.length === 0 ? (
              <EmptyState title="No enquiries yet" hint="They appear here when someone fills in the form on your website." />
            ) : (
              <ul className={cn(cardClass, 'divide-y divide-border-grey')}>
                {data.latest.map((row) => (
                  <li key={row.id} className="flex items-center gap-3 py-3 pl-4 pr-3 sm:p-4">
                    <button
                      type="button"
                      onClick={() => {
                        goToAdmin('enquiry', row.id);
                        window.scrollTo(0, 0);
                      }}
                      className="min-w-0 flex-1 cursor-pointer rounded text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-machine-orange"
                    >
                      <EnquirySummary row={row} stacked />
                    </button>
                    <ReplyButtons row={row} compact />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={cn(cardClass, 'p-4 sm:hidden')} aria-label={`Enquiries per day, last ${data.analytics.rangeDays} days`}>
            <h2 className="mb-3 text-sm font-bold text-navy">Enquiries, last {data.analytics.rangeDays} days</h2>
            <div className="text-muted-grey">
              <DailyBars series={data.analytics.series} />
            </div>
            <div className="mt-3 border-t border-border-grey pt-1">
              <ProfileLink />
            </div>
          </section>
        </div>
      )}
    </>
  );
}
