'use client';

import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { CheckCircle2, CircleAlert, X } from 'lucide-react';
import { cn } from '@/src/lib/utils';
import { Button, useModal } from '@/src/components/admin/ui';

type ConfirmOptions = {
  title: string;
  message: string;
  /** Names the action, e.g. "Delete service". */
  confirmText: string;
  cancelText?: string;
};

type Toast = { id: number; text: string; tone: 'success' | 'error' };

type AdminDialogContextValue = {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  toast: (text: string, tone?: Toast['tone']) => void;
};

const AdminDialogContext = createContext<AdminDialogContextValue | null>(null);

export function useAdminDialogs(): AdminDialogContextValue {
  const ctx = useContext(AdminDialogContext);
  if (!ctx) throw new Error('useAdminDialogs must be used within AdminDialogProvider');
  return ctx;
}

type Pending = ConfirmOptions & { resolve: (ok: boolean) => void };

/** Native modal <dialog>: the browser traps focus, handles Escape and stacks it above an open Drawer. */
function ConfirmDialog({ pending, onDone }: { pending: Pending; onDone: (ok: boolean) => void }) {
  const ref = useModal();
  return (
    <dialog
      ref={ref}
      aria-labelledby="admin-confirm-title"
      aria-describedby="admin-confirm-text"
      onCancel={(e) => {
        e.preventDefault();
        onDone(false);
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onDone(false);
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl bg-white p-0 text-navy shadow-2xl backdrop:bg-navy/50"
    >
      <div className="p-5">
        <h2 id="admin-confirm-title" className="text-lg font-extrabold">
          {pending.title}
        </h2>
        <p id="admin-confirm-text" className="mt-2 text-sm leading-relaxed text-muted-grey">
          {pending.message}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => onDone(false)}>{pending.cancelText ?? 'Cancel'}</Button>
          <Button variant="danger" onClick={() => onDone(true)}>
            {pending.confirmText}
          </Button>
        </div>
      </div>
    </dialog>
  );
}

export function AdminDialogProvider({ children }: { children: React.ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextToastId = useRef(0);

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => setPending({ ...options, resolve })),
    [],
  );

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const toast = useCallback(
    (text: string, tone: Toast['tone'] = 'success') => {
      const id = nextToastId.current++;
      setToasts((t) => [...t.slice(-2), { id, text, tone }]);
      window.setTimeout(() => dismiss(id), tone === 'error' ? 10_000 : 4_000);
    },
    [dismiss],
  );

  const value = useMemo(() => ({ confirm, toast }), [confirm, toast]);

  return (
    <AdminDialogContext.Provider value={value}>
      {children}
      {pending ? (
        <ConfirmDialog
          pending={pending}
          onDone={(ok) => {
            setPending(null);
            pending.resolve(ok);
          }}
        />
      ) : null}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-24 z-50 flex flex-col items-center gap-2 lg:inset-x-auto lg:bottom-6 lg:right-6 lg:items-end"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              'pointer-events-auto flex max-w-md items-center gap-2 rounded-lg py-1 pl-4 pr-1 text-sm font-semibold text-white shadow-xl',
              t.tone === 'error' ? 'bg-red-700' : 'bg-navy',
            )}
          >
            {t.tone === 'error' ? (
              <CircleAlert className="h-4 w-4 shrink-0" aria-hidden />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />
            )}
            <span className="py-2">{t.text}</span>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss message"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md hover:bg-white/15"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        ))}
      </div>
    </AdminDialogContext.Provider>
  );
}
