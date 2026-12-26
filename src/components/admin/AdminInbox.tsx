'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, Trash2 } from 'lucide-react';
import { adminFetch, errorText } from '@/src/lib/admin-api';
import { cn } from '@/src/lib/utils';
import { useAdminDialogs } from '@/src/components/admin/AdminDialogProvider';
import {
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  SkeletonRows,
  cardClass,
  inputClass,
  useReloadOnReturn,
} from '@/src/components/admin/ui';

type Row = { id: string; name: string };
type Page<T> = { items: T[]; total: number };

const PAGE_SIZES = [10, 20, 50];

/** Data for a list of messages from visitors: search, one filter, paging, selection and delete. */
export function useInbox<T extends Row, P extends Page<T>>({
  endpoint,
  filterParam,
  noun,
  plural,
}: {
  endpoint: string;
  filterParam: string;
  noun: string;
  plural: string;
}) {
  const { confirm, toast } = useAdminDialogs();
  const [query, setQuery] = useState({ q: '', filter: 'ALL', page: 1, pageSize: 20 });
  const [data, setData] = useState<P | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloads, setReloads] = useState(0);
  const [removing, setRemoving] = useState(false);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  /** Changes made here win over list replies, which may have been sent before the change was saved. */
  const [changes, setChanges] = useState<Record<string, Partial<T>>>({});

  useEffect(() => {
    let stale = false;
    setLoading(true);
    setSelected(new Set());
    const params = new URLSearchParams({ page: String(query.page), pageSize: String(query.pageSize) });
    if (query.filter !== 'ALL') params.set(filterParam, query.filter);
    if (query.q) params.set('q', query.q);
    adminFetch<P>(`${endpoint}?${params}`)
      .then((next) => {
        if (stale) return;
        const lastPage = Math.max(1, Math.ceil(next.total / query.pageSize));
        if (query.page > lastPage) return setQuery((prev) => ({ ...prev, page: lastPage }));
        setData(next);
        setError(null);
        setLoading(false);
      })
      .catch((e) => {
        if (stale) return;
        setError(errorText(e));
        setLoading(false);
      });
    return () => {
      stale = true;
    };
  }, [endpoint, filterParam, query, reloads]);

  const reload = useCallback(() => setReloads((n) => n + 1), []);
  useReloadOnReturn(reload);

  const updateRow = useCallback(
    (id: string, patch: Partial<T>) => setChanges((c) => ({ ...c, [id]: { ...c[id], ...patch } })),
    [],
  );
  const withChanges = useCallback((row: T): T => ({ ...row, ...changes[row.id] }), [changes]);

  /** Resolves to true once the rows are gone. */
  async function remove(rows: T[]): Promise<boolean> {
    const what = rows.length === 1 ? `this ${noun}` : `${rows.length} ${plural}`;
    const ok = await confirm({
      title: `Delete ${what}?`,
      message:
        rows.length === 1
          ? `The ${noun} from “${rows[0].name}” will be deleted. This cannot be undone.`
          : `The ${rows.length} selected ${plural} will be deleted. This cannot be undone.`,
      confirmText: rows.length === 1 ? `Delete ${noun}` : `Delete ${rows.length}`,
    });
    if (!ok) return false;
    setRemoving(true);
    try {
      if (rows.length === 1) {
        await adminFetch(`${endpoint}?id=${encodeURIComponent(rows[0].id)}`, { method: 'DELETE' });
      } else {
        await adminFetch(`${endpoint}/bulk-delete`, { method: 'POST', body: { ids: rows.map((r) => r.id) } });
      }
      toast(rows.length === 1 ? 'Deleted.' : `${rows.length} ${plural} deleted.`);
      reload();
      return true;
    } catch (e) {
      toast(`Not deleted. ${errorText(e)}`, 'error');
      return false;
    } finally {
      setRemoving(false);
    }
  }

  return {
    query,
    setQuery,
    data: data && { ...data, items: data.items.map(withChanges) },
    error,
    loading,
    reload,
    updateRow,
    withChanges,
    remove,
    removing,
    selected,
    setSelected,
    noun,
    plural,
  };
}

export type Inbox<T extends Row, P extends Page<T>> = ReturnType<typeof useInbox<T, P>>;

export function InboxList<T extends Row, P extends Page<T>>({
  inbox,
  filters,
  searchHint,
  emptyHint,
  onDeleted,
  activeId,
  renderRow,
}: {
  inbox: Inbox<T, P>;
  filters: { value: string; label: string; count?: number }[];
  searchHint: string;
  emptyHint: string;
  onDeleted?: () => void;
  activeId?: string | null;
  /** `picking` is true while rows are being selected on a phone. */
  renderRow: (row: T, picking: boolean) => React.ReactNode;
}) {
  const { query, setQuery, data, error, loading, reload, remove, removing, selected, setSelected, noun, plural } = inbox;
  const [search, setSearch] = useState(query.q);
  const countLine = useRef<HTMLDivElement>(null);
  /** Phones show the checkboxes only after "Select"; large screens always do. */
  const [selecting, setSelecting] = useState(false);
  const picking = selecting || selected.size > 0;
  const card = useRef<HTMLDivElement>(null);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  function goToPage(page: number) {
    setQuery((prev) => ({ ...prev, page }));
    countLine.current?.focus({ preventScroll: true });
    card.current?.scrollIntoView({ block: 'start' });
  }

  useEffect(() => {
    const q = search.trim();
    if (q === query.q) return;
    const t = window.setTimeout(() => setQuery((prev) => ({ ...prev, q, page: 1 })), 300);
    return () => window.clearTimeout(t);
  }, [search, query.q, setQuery]);

  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <SkeletonRows />;

  const { items, total } = data;
  const filtered = query.q !== '' || query.filter !== 'ALL';
  if (total === 0 && !filtered) return <EmptyState title={`No ${plural} yet`} hint={emptyHint} />;

  const chosen = items.filter((r) => selected.has(r.id));
  const from = (query.page - 1) * query.pageSize;

  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-grey" aria-hidden />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={searchHint}
          aria-label={`Search ${plural}`}
          className={cn(inputClass, 'pl-9')}
        />
      </div>
      <div
        className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:overflow-visible lg:p-0"
        role="group"
        aria-label={`Filter ${plural}`}
      >
        {filters.map((f) => {
          const active = query.filter === f.value;
          return (
            <button
              key={f.value}
              type="button"
              aria-pressed={active}
              onClick={() => setQuery((prev) => ({ ...prev, filter: f.value, page: 1 }))}
              className={cn(
                'inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-machine-orange lg:min-h-8',
                active ? 'border-navy bg-navy text-white' : 'border-border-grey bg-white text-navy hover:bg-bg-cloud',
              )}
            >
              {f.label}
              {f.count === undefined ? null : (
                <span className={cn('tabular-nums', active ? 'text-white/80' : 'text-muted-grey')}>{f.count}</span>
              )}
            </button>
          );
        })}
      </div>

      {error ? (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
          {error}
        </p>
      ) : null}

      {items.length === 0 ? (
        <div className="mt-3">
          <EmptyState title={`No ${plural} match`} hint="Try another word or filter.">
            <Button
              onClick={() => {
                setSearch('');
                setQuery((prev) => ({ ...prev, q: '', filter: 'ALL', page: 1 }));
              }}
            >
              Show all
            </Button>
          </EmptyState>
        </div>
      ) : (
        <div
          ref={card}
          // `clip`, not `hidden`: hidden would stop the bar below from sticking.
          className={cn(cardClass, 'mt-3 scroll-mt-16 overflow-clip', (loading || removing) && 'opacity-60')}
          aria-busy={loading || removing}
        >
          <div
            ref={countLine}
            tabIndex={-1}
            className={cn(
              'flex min-h-12 items-center gap-2 border-b border-border-grey bg-bg-cloud pl-1 pr-2 text-sm outline-none',
              // Phones: the count, Delete and Done stay in reach under the title bar.
              picking && 'max-lg:sticky max-lg:top-[calc(3.5625rem+env(safe-area-inset-top))] max-lg:z-10',
            )}
          >
            <Checkbox
              className={cn(!picking && 'hidden lg:flex')}
              label={`Select all ${plural} on this page`}
              checked={chosen.length === items.length}
              indeterminate={chosen.length > 0 && chosen.length < items.length}
              onChange={() => setSelected(new Set(chosen.length === items.length ? [] : items.map((r) => r.id)))}
            />
            {chosen.length > 0 ? (
              <>
                <span className="font-bold text-navy">{chosen.length} selected</span>
                <Button
                  variant="dangerText"
                  className="ml-auto"
                  disabled={removing}
                  onClick={async () => {
                    if (!(await remove(chosen))) return;
                    setSelecting(false);
                    onDeleted?.();
                  }}
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                  {removing ? 'Deleting…' : 'Delete'}
                </Button>
              </>
            ) : (
              <span className={cn('mr-auto text-muted-grey', !picking && 'pl-3 lg:pl-0')}>
                {picking ? 'Tap to select' : `${total} ${total === 1 ? noun : plural}`}
              </span>
            )}
            <Button
              className="border-0 bg-transparent px-3 lg:hidden"
              onClick={() => {
                setSelecting(!picking);
                setSelected(new Set());
              }}
            >
              {picking ? 'Done' : 'Select'}
            </Button>
          </div>
          <ul className="divide-y divide-border-grey">
            {items.map((row) => (
              <li
                key={row.id}
                className={cn('flex items-start lg:pl-1', picking ? 'pl-1' : 'pl-3', row.id === activeId && 'bg-orange-light/60')}
                onClickCapture={(e) => {
                  // While selecting on a phone, the whole row is the checkbox. Wide screens show real ones.
                  if (!picking || window.innerWidth >= 1024 || (e.target as HTMLElement).closest('label')) return;
                  e.preventDefault();
                  e.stopPropagation();
                  toggle(row.id);
                }}
              >
                <Checkbox
                  className={cn(!picking && 'hidden lg:flex')}
                  label={`Select ${noun} from ${row.name}`}
                  checked={selected.has(row.id)}
                  onChange={() => toggle(row.id)}
                />
                {renderRow(row, picking)}
              </li>
            ))}
          </ul>
        </div>
      )}

      {total > PAGE_SIZES[0] ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-muted-grey">
          <span className="tabular-nums">
            {from + 1}–{Math.min(from + query.pageSize, total)} of {total}
          </span>
          <div className="flex items-center gap-2">
            <select
              aria-label="Rows per page"
              value={query.pageSize}
              onChange={(e) => setQuery((prev) => ({ ...prev, pageSize: Number(e.target.value), page: 1 }))}
              className={cn(inputClass, 'w-auto')}
            >
              {PAGE_SIZES.map((n) => (
                <option key={n} value={n}>
                  {n} per page
                </option>
              ))}
            </select>
            <IconButton
              label="Previous page"
              disabled={query.page === 1 || loading}
              onClick={() => goToPage(query.page - 1)}
            >
              <ChevronLeft className="h-5 w-5" aria-hidden />
            </IconButton>
            <IconButton
              label="Next page"
              disabled={from + query.pageSize >= total || loading}
              onClick={() => goToPage(query.page + 1)}
            >
              <ChevronRight className="h-5 w-5" aria-hidden />
            </IconButton>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** 44px touch area around a normal checkbox. */
function Checkbox({
  label,
  checked,
  indeterminate = false,
  className,
  onChange,
}: {
  label: string;
  className?: string;
  checked: boolean;
  indeterminate?: boolean;
  onChange: () => void;
}) {
  return (
    <label className={cn('flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center', className)}>
      <input
        type="checkbox"
        aria-label={label}
        checked={checked}
        ref={(el) => {
          if (el) el.indeterminate = indeterminate;
        }}
        onChange={onChange}
        className="h-4.5 w-4.5 cursor-pointer accent-navy"
      />
    </label>
  );
}
