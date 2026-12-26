'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Mail, Phone } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import WhatsAppIcon from '@/src/components/WhatsAppIcon';
import { useAdminDialogs } from '@/src/components/admin/AdminDialogProvider';
import { InboxList, useInbox } from '@/src/components/admin/AdminInbox';
import {
  Badge,
  Button,
  IconButton,
  PageHeader,
  RefreshButton,
  appBarClass,
  buttonClass,
  cardClass,
  formatShort,
  formatWhen,
} from '@/src/components/admin/ui';
import { adminFetch, errorText } from '@/src/lib/admin-api';
import { adminHref, closeInAdmin, goToAdmin } from '@/src/lib/admin-nav';
import { cn } from '@/src/lib/utils';
import { COMPANY } from '@/src/constants';

export type EnquiryRow = {
  id: string;
  name: string;
  email: string | null;
  phone: string;
  subject: string | null;
  message: string;
  status: string;
  createdAt: string;
};

/** Visitors sometimes type two numbers ("98… / 97…"); links can only use one. */
const firstNumber = (phone: string) => phone.split(/[/,;]/)[0].trim();

/** The address is typed by a visitor: encode it so it cannot add recipients or text to the reply. */
const mailtoHref = (email: string) =>
  `mailto:${email.split('@').map(encodeURIComponent).join('@')}?subject=${encodeURIComponent(`Your enquiry to ${COMPANY.siteFullName}`)}`;

/** wa.me needs a full international number. Returns null when the visitor's number cannot be one. */
function whatsAppHref(row: EnquiryRow): string | null {
  const phone = firstNumber(row.phone);
  const international = phone.startsWith('+');
  let digits = phone.replace(/\D/g, '');
  if (!international) {
    digits = digits.replace(/^0+/, '');
    if (digits.length === 10) digits = `91${digits}`;
    else if (!(digits.length === 12 && digits.startsWith('91'))) return null;
  }
  if (digits.length < 8 || digits.length > 15) return null;
  const text = `Hello ${row.name}, thank you for your enquiry to ${COMPANY.siteFullName}.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export function ReplyButtons({ row, compact = false }: { row: EnquiryRow; compact?: boolean }) {
  const whatsApp = whatsAppHref(row);
  // Phones: icons only in lists; next to a message the three buttons share one line.
  const size = compact ? 'w-11 px-0 md:w-auto md:px-4' : 'flex-1 px-2 sm:px-4 lg:flex-none';
  const text = compact ? 'sr-only md:not-sr-only' : undefined;
  return (
    <div className={cn('flex gap-2', !compact && 'flex-wrap')}>
      <a
        href={`tel:${firstNumber(row.phone).replace(/[^\d+]/g, '')}`}
        className={buttonClass(compact ? 'secondary' : 'primary', size)}
      >
        <Phone className="h-4 w-4" aria-hidden />
        <span className={text}>Call</span>
        <span className="sr-only"> {row.name}</span>
      </a>
      {whatsApp ? (
        <a href={whatsApp} target="_blank" rel="noopener noreferrer" className={buttonClass('secondary', size)}>
          <WhatsAppIcon size={16} className="text-[#128C4B]" />
          <span className={text}>WhatsApp</span>
          <span className="sr-only"> {row.name}</span>
        </a>
      ) : null}
      {row.email && !compact ? (
        <a
          href={mailtoHref(row.email)}
          className={buttonClass('secondary', size)}
        >
          <Mail className="h-4 w-4" aria-hidden />
          Email
        </a>
      ) : null}
    </div>
  );
}

/** What the visitor wrote, without the form's own labels in front of it. */
function previewText(message: string): string {
  const written = message.split('Detailed requirements:').pop() ?? '';
  return written.replace('Source: Digital profile (/profile)', '').trim() || 'No message written.';
}

/** Name, time and first lines of the message; used here and on the Overview page. */
export function EnquirySummary({
  row,
  stacked = false,
}: {
  row: EnquiryRow;
  /** On phones give the name its own line(s), for lists with buttons beside the text. */
  stacked?: boolean;
}) {
  const isNew = row.status === 'NEW';
  return (
    <>
      <span className={cn('flex items-center gap-2', stacked && 'flex-wrap gap-y-0.5 sm:flex-nowrap')}>
        <span
          className={cn(
            'text-navy',
            stacked ? 'line-clamp-2 w-full sm:line-clamp-1 sm:w-auto' : 'truncate',
            isNew ? 'font-extrabold' : 'font-semibold',
          )}
        >
          {row.name}
        </span>
        {isNew ? <Badge tone="orange">New</Badge> : null}
        <span className={cn('shrink-0 text-[13px] text-muted-grey', stacked ? 'sm:ml-auto' : 'ml-auto')}>{formatShort(row.createdAt)}</span>
      </span>
      <span className={cn('mt-0.5 text-sm text-muted-grey', stacked ? 'line-clamp-1 sm:line-clamp-2' : 'line-clamp-2')}>{previewText(row.message)}</span>
    </>
  );
}

const FILTERS = [
  { value: 'ALL', label: 'All' },
  { value: 'NEW', label: 'New' },
  { value: 'READ', label: 'Read' },
];

export default function AdminEnquiries({
  active,
  onChange,
}: {
  /** True while this section is on screen. */
  active: boolean;
  /** Called after an enquiry was read, marked as new or deleted. */
  onChange: () => void;
}) {
  const { toast } = useAdminDialogs();
  const inbox = useInbox<EnquiryRow, { items: EnquiryRow[]; total: number }>({
    endpoint: '/api/admin/enquiries',
    filterParam: 'status',
    noun: 'enquiry',
    plural: 'enquiries',
  });
  const { data, updateRow, reload } = inbox;

  // The section stays mounted while hidden: fetch again each time the user comes back to it.
  const wasActive = useRef(active);
  useEffect(() => {
    if (active && !wasActive.current) reload();
    wasActive.current = active;
  }, [active, reload]);

  // The open enquiry is in the URL, so the phone's Back button returns to the list.
  const params = useSearchParams();
  const openId = params.get('tab') === 'enquiry' ? params.get('open') : null;
  const inList = data?.items.find((r) => r.id === openId) ?? null;

  // It may be on another page of the list, or hidden by a filter: then load it by itself.
  const [single, setSingle] = useState<{ id: string; row: EnquiryRow | null } | null>(null);
  const lookUp = openId && data && !inList && single?.id !== openId ? openId : null;
  useEffect(() => {
    if (!lookUp) return;
    let stale = false;
    adminFetch<{ item: EnquiryRow | null }>(`/api/admin/enquiries?id=${encodeURIComponent(lookUp)}`)
      .then((r) => !stale && setSingle({ id: lookUp, row: r.item }))
      .catch((e) => !stale && toast(errorText(e), 'error'));
    return () => {
      stale = true;
    };
  }, [lookUp, toast]);
  const found = single && single.id === openId ? single : null;
  const open = inList ?? (found?.row ? inbox.withChanges(found.row) : null);

  // Keyboard and screen reader users follow the message: to its title, and back to its row.
  const title = useRef<HTMLHeadingElement>(null);
  const lastOpen = useRef<string | null>(null);
  const shownId = open?.id ?? null;
  useEffect(() => {
    if (shownId) title.current?.focus({ preventScroll: true });
    else if (lastOpen.current) document.getElementById(`enquiry-${lastOpen.current}`)?.focus({ preventScroll: true });
    lastOpen.current = shownId;
  }, [shownId]);

  async function setStatus(row: EnquiryRow, status: 'NEW' | 'READ') {
    updateRow(row.id, { status });
    try {
      await adminFetch(`/api/admin/enquiries?id=${encodeURIComponent(row.id)}`, { method: 'PATCH', body: { status } });
      onChange();
    } catch (e) {
      updateRow(row.id, { status: row.status });
      toast(`Status not changed. ${errorText(e)}`, 'error');
    }
  }

  // Opening a new enquiry marks it read, once per opening, so "Mark as new" is not undone right away.
  const handledId = useRef<string | null>(null);
  useEffect(() => {
    if (!openId) handledId.current = null;
    if (!open || handledId.current === open.id) return;
    handledId.current = open.id;
    if (open.status === 'NEW') void setStatus(open, 'READ');
  });

  return (
    <>
      {/* `contents`: the sticky bar must be a child of the whole page, not of this small wrapper. */}
      <div className={open ? 'hidden lg:contents' : 'contents'}>
        <PageHeader title="Enquiries" hint="Messages from the enquiry form on your website.">
          <RefreshButton
            busy={inbox.loading}
            onClick={() => {
              reload();
              onChange();
            }}
          />
        </PageHeader>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className={cn('min-w-0', open && 'hidden lg:block', !data?.items.length && 'lg:col-span-2')}>
          <InboxList
            inbox={inbox}
            filters={FILTERS}
            searchHint="Search name, phone, message…"
            emptyHint="They appear here when someone fills in the form on your website."
            onDeleted={onChange}
            activeId={openId}
            renderRow={(row) => (
              <a
                id={`enquiry-${row.id}`}
                href={adminHref('enquiry', row.id)}
                aria-current={row.id === openId ? 'true' : undefined}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                  e.preventDefault();
                  goToAdmin('enquiry', row.id);
                  if (window.innerWidth < 1024) window.scrollTo(0, 0);
                }}
                className={cn(
                  'min-w-0 flex-1 py-3 pl-1 pr-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-machine-orange',
                  row.id !== openId && 'hover:bg-bg-cloud',
                )}
              >
                <EnquirySummary row={row} />
              </a>
            )}
          />
        </div>

        {open ? (
          <article className="min-w-0 pb-8 lg:sticky lg:top-6 lg:pb-0" aria-label={`Enquiry from ${open.name}`}>
            <div className={cn(appBarClass, 'lg:hidden')}>
              <IconButton label="All enquiries" className="-ml-2 border-0" onClick={() => closeInAdmin('enquiry')}>
                <ArrowLeft className="h-5 w-5" aria-hidden />
              </IconButton>
              <span className="text-xl font-extrabold tracking-tight text-navy">Enquiry</span>
            </div>
            <div className={cn(cardClass, 'p-4 lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto lg:p-5')}>
              <h2 ref={title} tabIndex={-1} className="text-xl font-extrabold text-navy outline-none [overflow-wrap:anywhere]">
                {open.name}
              </h2>
              <p className="mt-1 text-sm text-muted-grey">{formatWhen(open.createdAt)}</p>
              {/* Phones: always within thumb reach, in place of the section bar. */}
              <div
                data-reply-bar
                className="fixed inset-x-0 bottom-0 z-40 border-t border-border-grey bg-white px-4 pb-[calc(0.625rem+env(safe-area-inset-bottom))] pt-2.5 lg:static lg:mt-4 lg:border-0 lg:p-0"
              >
                <ReplyButtons row={open} />
              </div>
              <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                <dt className="text-muted-grey">Phone</dt>
                <dd className="font-semibold text-navy">{open.phone}</dd>
                <dt className="text-muted-grey">Email</dt>
                <dd className="font-semibold text-navy [overflow-wrap:anywhere]">{open.email ?? 'Not given'}</dd>
              </dl>
              <p className="mt-5 whitespace-pre-wrap border-t border-border-grey pt-5 leading-relaxed text-navy [overflow-wrap:anywhere]">
                {open.message}
              </p>
              <div className="mt-6 flex justify-between gap-2 border-t border-border-grey pt-3">
                <Button onClick={() => void setStatus(open, open.status === 'NEW' ? 'READ' : 'NEW')}>
                  {open.status === 'NEW' ? 'Mark as read' : 'Mark as new'}
                </Button>
                <Button
                  variant="dangerText"
                  disabled={inbox.removing}
                  onClick={async () => {
                    if (!(await inbox.remove([open]))) return;
                    closeInAdmin('enquiry');
                    onChange();
                  }}
                >
                  {inbox.removing ? 'Deleting…' : 'Delete'}
                </Button>
              </div>
            </div>
          </article>
        ) : data?.items.length ? (
          <div
            role={found ? 'alert' : undefined}
            className={cn(
              'rounded-xl border border-dashed border-border-grey px-6 py-20 text-center text-sm text-muted-grey',
              found ? 'order-first lg:order-none' : 'hidden lg:block',
            )}
          >
            {found ? 'This enquiry no longer exists.' : 'Choose an enquiry to read it and reply.'}
          </div>
        ) : null}
      </div>
    </>
  );
}
