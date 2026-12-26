'use client';

import { Trash2 } from 'lucide-react';
import { InboxList, useInbox } from '@/src/components/admin/AdminInbox';
import { Badge, IconButton, PageHeader, RefreshButton, formatShort, formatWhen, type BadgeTone } from '@/src/components/admin/ui';

type FeedbackRow = { id: string; rating: string; name: string; message: string; createdAt: string };
type FeedbackPage = {
  items: FeedbackRow[];
  total: number;
  /** Counts over all feedback, not affected by search or filter. */
  ratingCounts: Record<string, number>;
  grandTotal: number;
};

const RATING_TONES: Record<string, BadgeTone> = {
  Excellent: 'green',
  'Very Good': 'green',
  Average: 'yellow',
  Poor: 'red',
  Terrible: 'red',
};

export default function AdminFeedback() {
  const inbox = useInbox<FeedbackRow, FeedbackPage>({
    endpoint: '/api/admin/feedback',
    filterParam: 'rating',
    noun: 'feedback entry',
    plural: 'feedback entries',
  });
  const { data } = inbox;

  return (
    <>
      <PageHeader title="Feedback" hint="Ratings and comments left on your website.">
        <RefreshButton busy={inbox.loading} onClick={inbox.reload} />
      </PageHeader>
      <InboxList
        inbox={inbox}
        filters={[
          { value: 'ALL', label: 'All', count: data?.grandTotal },
          ...Object.keys(RATING_TONES).map((r) => ({ value: r, label: r, count: data?.ratingCounts[r] ?? 0 })),
        ]}
        searchHint="Search name or comment…"
        emptyHint="It appears here when a visitor leaves feedback on your website."
        renderRow={(row, picking) => (
          <div className="flex min-w-0 flex-1 items-start gap-2 py-3 pl-1 pr-2">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-bold text-navy [overflow-wrap:anywhere]">{row.name}</span>
                <Badge tone={RATING_TONES[row.rating] ?? 'grey'}>{row.rating}</Badge>
                <time dateTime={row.createdAt} title={formatWhen(row.createdAt)} className="text-[13px] text-muted-grey">
                  {formatShort(row.createdAt)}
                </time>
              </div>
              <p className="mt-1 whitespace-pre-wrap text-sm text-navy [overflow-wrap:anywhere]">
                {row.message.trim() || <span className="text-muted-grey">No comment</span>}
              </p>
            </div>
            <IconButton
              variant="dangerText"
              className={picking ? 'hidden lg:inline-flex' : undefined}
              disabled={inbox.removing}
              label={`Delete feedback from ${row.name}`}
              onClick={() => void inbox.remove([row])}
            >
              <Trash2 className="h-4 w-4" aria-hidden />
            </IconButton>
          </div>
        )}
      />
    </>
  );
}
