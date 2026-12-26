'use client';

import React, { useEffect, useRef, useState } from 'react';
import { GripVertical } from 'lucide-react';
import { errorText } from '@/src/lib/admin-api';
import { usePanel } from '@/src/components/admin/usePanel';
import { Button, Drawer, cardClass, useUnsavedWarning } from '@/src/components/admin/ui';
import { cn } from '@/src/lib/utils';

export type OrderRow = { id: string; title: string; picture: React.ReactNode };

/** `from`: where the row was picked up. `to`: where it would land now. `dy`: how far it is from its old place. */
type Drag = { from: number; to: number; dy: number };

const EDGE = 64; // px from the top or bottom of the list where it starts to scroll along
const SCROLL_SPEED = 9; // px per frame

/**
 * Drag the items into order, then save once. All rows have the same height, so the landing place follows
 * directly from where the row is, also while the list scrolls under a pointer that is held still.
 */
export default function OrderPanel({
  tab,
  rows,
  wanted,
  onClosed,
  onSave,
}: {
  tab: string;
  rows: OrderRow[];
  wanted: boolean;
  onClosed: () => void;
  onSave: (ids: string[]) => Promise<void>;
}) {
  const [saved] = useState(() => rows.map((r) => r.id));
  const [ids, setIds] = useState(saved);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const cancelDrag = useRef<(() => void) | null>(null);
  useEffect(() => () => cancelDrag.current?.(), []);

  const dirty = ids.some((id, i) => id !== saved[i]);
  useUnsavedWarning(dirty);
  const { finish, requestClose } = usePanel({ tab, open: 'order', wanted, dirty, busy: saving, onClosed });

  const titleOf = (id: string) => rows.find((r) => r.id === id)?.title ?? '';

  function moveTo(id: string, to: number) {
    if (to < 0 || to >= ids.length) return;
    const next = ids.filter((x) => x !== id);
    next.splice(to, 0, id);
    setIds(next);
    setMessage(`${titleOf(id)} is now number ${to + 1} of ${ids.length}.`);
  }

  /** For the keyboard and "To top": keep the moved row in sight and focused. */
  function follow(id: string, to: number) {
    moveTo(id, to);
    requestAnimationFrame(() => {
      const row = list.current?.children[to];
      row?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
      row?.scrollIntoView({ block: 'center' });
    });
  }

  function startDrag(e: React.PointerEvent, from: number) {
    const ul = list.current;
    const scroller = ul?.closest<HTMLElement>('[data-drawer-body]');
    if (!ul || !scroller || e.button !== 0 || cancelDrag.current) return;
    const height = (ul.children[0] as HTMLElement).offsetHeight;
    const grabbedAt = e.clientY - ul.getBoundingClientRect().top - from * height;
    const pointer = e.pointerId;
    let y = e.clientY;
    let to = from;
    let frame = 0;

    const tick = () => {
      const view = scroller.getBoundingClientRect();
      if (y < view.top + EDGE) scroller.scrollTop -= SCROLL_SPEED;
      else if (y > view.bottom - EDGE) scroller.scrollTop += SCROLL_SPEED;
      const top = Math.min(
        Math.max(y - ul.getBoundingClientRect().top - grabbedAt, 0),
        (ids.length - 1) * height,
      );
      to = Math.round(top / height);
      const dy = Math.round(top - from * height);
      setDrag((d) => (d && d.to === to && d.dy === dy ? d : { from, to, dy }));
      frame = requestAnimationFrame(tick);
    };
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId === pointer) y = ev.clientY;
    };
    const end = (ev?: PointerEvent) => {
      if (ev && ev.pointerId !== pointer) return;
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      cancelDrag.current = null;
      setDrag(null);
      if (ev?.type === 'pointerup' && to !== from) moveTo(ids[from], to);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    cancelDrag.current = () => end();
    frame = requestAnimationFrame(tick);
  }

  /** While dragging, the rows in between make room by one row height. */
  function shift(i: number): string | undefined {
    if (!drag) return undefined;
    if (i === drag.from) return `translateY(${drag.dy}px)`;
    if (i > drag.from && i <= drag.to) return 'translateY(-100%)';
    if (i < drag.from && i >= drag.to) return 'translateY(100%)';
    return undefined;
  }

  async function save() {
    if (!dirty) return finish();
    setSaving(true);
    setError(null);
    try {
      await onSave(ids);
      finish();
    } catch (e) {
      setError(`Not saved. ${errorText(e)}`);
      setSaving(false);
    }
  }

  return (
    <Drawer
      title="Change order"
      onClose={() => void requestClose()}
      footer={
        <>
          {error ? (
            <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
              {error}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button disabled={saving} onClick={() => void requestClose()}>
              Cancel
            </Button>
            <Button variant="primary" disabled={saving} onClick={() => void save()}>
              {saving ? 'Saving…' : 'Save order'}
            </Button>
          </div>
        </>
      }
    >
      <p className="mb-3 text-sm text-muted-grey">
        Hold a picture and drag it up or down. The one at the top shows first on the website.
      </p>
      <p role="status" className="sr-only">
        {message}
      </p>
      <ul
        ref={list}
        inert={saving}
        // A long press on a picture would open the phone's image menu and break off the drag.
        onContextMenu={(e) => e.preventDefault()}
        className={cn(cardClass, 'select-none [-webkit-touch-callout:none]', saving && 'opacity-60')}
      >
        {ids.map((id, i) => {
          const row = rows.find((r) => r.id === id);
          const dragged = drag?.from === i;
          return (
            <li
              key={id}
              style={{ transform: shift(i) }}
              // A mouse can grab the row anywhere. A finger uses the picture, so the rest of the row still scrolls.
              onPointerDown={(e) => {
                if (e.pointerType === 'mouse' && !(e.target as HTMLElement).closest('[data-top]')) startDrag(e, i);
              }}
              className={cn(
                'flex h-16 cursor-grab items-center gap-3 border-b border-border-grey bg-white pr-1 first:rounded-t-xl last:rounded-b-xl last:border-b-0',
                drag && !dragged && 'transition-transform duration-150',
                dragged && 'relative z-10 cursor-grabbing rounded-xl shadow-xl ring-1 ring-border-grey',
              )}
            >
              <button
                type="button"
                aria-label={`Move ${row?.title}. Drag, or use the up and down arrow keys.`}
                onPointerDown={(e) => {
                  if (e.pointerType !== 'mouse') startDrag(e, i);
                }}
                onKeyDown={(e) => {
                  if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
                  e.preventDefault();
                  const to = i + (e.key === 'ArrowUp' ? -1 : 1);
                  if (to >= 0 && to < ids.length) follow(id, to);
                }}
                className="flex h-full shrink-0 cursor-[inherit] touch-none items-center gap-2 rounded-lg pl-2 text-muted-grey focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-machine-orange"
              >
                <GripVertical className="h-5 w-5" aria-hidden />
                {row?.picture}
              </button>
              <span className="line-clamp-2 min-w-0 flex-1 text-sm font-bold leading-snug text-navy">{row?.title}</span>
              {i > 0 ? (
                <span data-top>
                  <Button
                    className="border-0 bg-transparent px-2 text-muted-grey"
                    aria-label={`Move ${row?.title} to the top`}
                    onClick={() => follow(id, 0)}
                  >
                    To top
                  </Button>
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
    </Drawer>
  );
}
