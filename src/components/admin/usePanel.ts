'use client';

import { useEffect, useRef } from 'react';
import { closeInAdmin, goToAdmin } from '@/src/lib/admin-nav';
import { useAdminDialogs } from '@/src/components/admin/AdminDialogProvider';

/**
 * Closing rules for a side panel that is open because the URL says so (`&open=…`).
 * `wanted` turns false once the URL no longer asks for it: Back was pressed, or we closed it ourselves.
 * Every way of closing goes through that one signal; `onClosed` then unmounts the panel.
 */
export function usePanel({
  tab,
  open,
  wanted,
  dirty,
  busy,
  question = { title: 'Discard your changes?', confirmText: 'Discard changes' },
  onClosed,
}: {
  tab: string;
  open: string;
  wanted: boolean;
  dirty: boolean;
  busy: boolean;
  question?: { title: string; confirmText: string };
  onClosed: () => void;
}) {
  const { confirm } = useAdminDialogs();
  const done = useRef(false);
  const asking = useRef(false);
  const stillWanted = useRef(wanted); // for code that runs after an await
  stillWanted.current = wanted;

  /** Close without asking, after saving or deleting. */
  function finish() {
    done.current = true;
    if (stillWanted.current) closeInAdmin(tab);
    else onClosed();
  }

  /** Close, but ask first when something would be lost. */
  async function requestClose() {
    if (busy || asking.current) return;
    if (dirty) {
      asking.current = true;
      const discard = await confirm({
        ...question,
        message: 'Nothing has been saved yet. What you changed here will be lost.',
        cancelText: 'Keep editing',
      });
      asking.current = false;
      if (!discard) {
        if (!stillWanted.current) goToAdmin(tab, open); // Back was pressed: undo it
        return;
      }
    }
    finish();
  }

  useEffect(() => {
    if (wanted) return;
    if (done.current) onClosed();
    else void requestClose();
    // Only when the URL changes or a save ends, not on every keystroke.
  }, [wanted, busy]);

  return { finish, requestClose };
}
