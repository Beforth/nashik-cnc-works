'use client';

import React, { useEffect, useRef } from 'react';
import { ImageIcon, Play, RefreshCw, X } from 'lucide-react';
import { cn } from '@/src/lib/utils';
import { isGalleryVideoUrl, lightPhoto, videoStill } from '@/src/lib/gallery-media';
import { getServiceIcon, SERVICE_ICON_OPTIONS } from '@/src/lib/service-icons';

/**
 * The admin panel's shared parts. Every admin page is built from these, so a button, field or
 * empty state looks and behaves the same everywhere. Touch targets are 44px on phones.
 */

const FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-machine-orange';

const BUTTON_VARIANTS = {
  primary: 'bg-navy text-white hover:bg-steel',
  secondary: 'border border-border-grey bg-white text-navy hover:bg-bg-cloud',
  danger: 'bg-red-700 text-white hover:bg-red-800',
  dangerText: 'text-red-700 hover:bg-red-50',
} as const;

type ButtonVariant = keyof typeof BUTTON_VARIANTS;

/** Also used on links and file-input labels that look like buttons. */
export function buttonClass(variant: ButtonVariant = 'secondary', className?: string) {
  return cn(
    'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 lg:min-h-10',
    FOCUS,
    BUTTON_VARIANTS[variant],
    className,
  );
}

export function Button({
  variant,
  className,
  ...props
}: React.ComponentProps<'button'> & { variant?: ButtonVariant }) {
  return <button type="button" {...props} className={buttonClass(variant, className)} />;
}

/** Square button for icon-only actions; `label` is what screen readers and the tooltip say. */
export function IconButton({
  label,
  variant,
  className,
  ...props
}: React.ComponentProps<'button'> & { label: string; variant?: ButtonVariant }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...props}
      className={buttonClass(variant, cn('w-11 px-0 lg:w-10', className))}
    />
  );
}

export const inputClass = cn(
  'block min-h-11 w-full rounded-lg border border-muted-grey/70 bg-white px-3 py-2 text-base text-navy placeholder:text-muted-grey lg:min-h-10 lg:text-sm',
  FOCUS,
);

export function Field({
  label,
  hint,
  optional,
  children,
}: {
  label: string;
  hint?: string;
  optional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-bold text-navy">
        {label}
        {optional ? <span className="font-medium text-muted-grey"> (optional)</span> : null}
      </span>
      {children}
      {hint ? <span className="mt-1.5 block text-[13px] text-muted-grey">{hint}</span> : null}
    </label>
  );
}

/** Phones: a slim bar that stays at the top, with the title and the page's main action. */
export const appBarClass =
  'sticky top-0 z-20 -mx-4 mb-4 [@media(max-height:260px)]:static flex items-center gap-2 border-b border-border-grey bg-white px-4 pb-1.5 pt-[calc(0.375rem+env(safe-area-inset-top))]';

export function PageHeader({
  title,
  hint,
  children,
}: {
  title: string;
  /** Large screens only: on a phone the room is worth more than the explanation. */
  hint?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={cn(appBarClass, 'lg:static lg:mx-0 lg:mb-5 lg:gap-3 lg:border-0 lg:bg-transparent lg:p-0')}>
      <div className="flex min-h-11 min-w-0 flex-1 flex-col justify-center">
        <h1 className="truncate text-xl font-extrabold tracking-tight text-navy lg:text-2xl">{title}</h1>
        {hint ? <p className="mt-1 hidden text-sm text-muted-grey lg:block">{hint}</p> : null}
      </div>
      {children}
    </div>
  );
}

export function RefreshButton({ onClick, busy }: { onClick: () => void; busy: boolean }) {
  return (
    <Button onClick={onClick} disabled={busy} aria-label="Refresh" className="w-11 px-0 lg:w-auto lg:px-4">
      <RefreshCw className={cn('h-4 w-4', busy && 'motion-safe:animate-spin')} aria-hidden />
      <span className="hidden lg:inline">Refresh</span>
    </Button>
  );
}

export const cardClass = 'rounded-xl border border-border-grey bg-white';

export function EmptyState({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={cn(cardClass, 'px-6 py-14 text-center')}>
      <p className="font-bold text-navy">{title}</p>
      {hint ? <p className="mx-auto mt-1 max-w-sm text-sm text-muted-grey">{hint}</p> : null}
      {children ? <div className="mt-4">{children}</div> : null}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-6 py-10 text-center">
      <p className="font-bold text-red-800">{message}</p>
      <Button className="mt-4" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

export function SkeletonRows({ count = 5 }: { count?: number }) {
  return (
    <div className={cn(cardClass, 'divide-y divide-border-grey')} role="status" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex items-center gap-3 p-4 motion-safe:animate-pulse">
          <div className="h-12 w-12 rounded-lg bg-bg-steel" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-2/5 rounded bg-bg-steel" />
            <div className="h-3 w-3/5 rounded bg-bg-steel" />
          </div>
        </div>
      ))}
    </div>
  );
}

const BADGE_TONES = {
  orange: 'bg-orange-light text-orange-900',
  green: 'bg-emerald-100 text-emerald-900',
  yellow: 'bg-amber-light text-amber-900',
  red: 'bg-red-100 text-red-900',
  grey: 'bg-bg-steel text-muted-grey',
} as const;

export type BadgeTone = keyof typeof BADGE_TONES;

export function Badge({ tone, children }: { tone: BadgeTone; children: React.ReactNode }) {
  return (
    <span className={cn('inline-flex shrink-0 rounded-full px-2 py-0.5 text-xs font-bold', BADGE_TONES[tone])}>
      {children}
    </span>
  );
}

export function MediaThumb({
  src,
  plain = false,
  className,
}: {
  src?: string | null;
  /** Without the small video sign, for places that draw their own. */
  plain?: boolean;
  className?: string;
}) {
  const box = cn('relative block shrink-0 overflow-hidden bg-bg-steel', className);
  if (!src) {
    return (
      <span className={cn(box, 'flex items-center justify-center text-muted-grey')}>
        <ImageIcon className="h-5 w-5" aria-hidden />
      </span>
    );
  }
  const isVideo = isGalleryVideoUrl(src);
  const thumbnail = isVideo ? videoStill(src, 'c_fill,w_400,h_400') : lightPhoto(src, 'c_fill,w_400,h_400');
  return (
    <span className={box}>
      {!thumbnail ? (
        // Not on Cloudinary: #t shows a frame and only the start of the file is fetched.
        <video src={`${src}#t=1`} muted playsInline preload="metadata" className="h-full w-full object-cover" />
      ) : (
        <img
          key={thumbnail}
          src={thumbnail}
          alt=""
          draggable={false}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={(e) => e.currentTarget.classList.add('invisible')}
          className="h-full w-full object-cover"
        />
      )}
      {isVideo && !plain ? (
        <span className="absolute left-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-navy/80 text-white">
          <Play className="h-3 w-3 fill-current" aria-hidden />
          <span className="sr-only">Video</span>
        </span>
      ) : null}
    </span>
  );
}

/** The whole photo, or a playable video, for the edit panel. */
export function MediaPreview({ src }: { src: string }) {
  const className = 'h-44 w-full rounded-lg bg-bg-steel object-contain sm:h-56';
  if (isGalleryVideoUrl(src)) {
    return <video key={src} src={src} controls playsInline preload="metadata" className={className} />;
  }
  return <img src={lightPhoto(src, 'c_limit,w_900')} alt="" referrerPolicy="no-referrer" className={className} />;
}

/** Opens a <dialog> as a modal while mounted, then returns keyboard focus to where it was. */
export function useModal() {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    dialog?.showModal();
    return () => {
      dialog?.close();
      // React removes the dialog before the browser can restore focus, so do it here.
      const target = opener instanceof HTMLElement && opener.isConnected ? opener : document.querySelector('main');
      target?.focus({ preventScroll: true });
    };
  }, []);
  return ref;
}

/**
 * Side panel (full screen on phones) for editing one thing. Native modal <dialog>, so the browser
 * traps focus and blocks the page behind it. `onClose` may refuse, e.g. to ask about unsaved changes.
 */
export function Drawer({
  title,
  onClose,
  footer,
  children,
}: {
  title: string;
  onClose: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const ref = useModal();
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return; // the file picker also fires "cancel"
        e.preventDefault();
        onClose();
      }}
      onClose={(e) => {
        // Browsers may force-close on a repeated Escape: reopen, then ask like any other close.
        if (e.target !== e.currentTarget || e.currentTarget.open) return;
        e.currentTarget.showModal();
        onClose();
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-full max-w-none flex-col bg-white p-0 text-navy shadow-2xl backdrop:bg-navy/40 open:flex sm:max-w-md"
    >
      <div className="flex items-center justify-between gap-3 border-b border-border-grey py-2 pl-5 pr-2">
        <h2 className="truncate text-lg font-extrabold">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-grey hover:bg-bg-cloud', FOCUS)}
        >
          <X className="h-5 w-5" aria-hidden />
        </button>
      </div>
      <div data-drawer-body className="flex-1 overflow-y-auto overscroll-contain p-5">
        {children}
      </div>
      {footer ? (
        <div className="border-t border-border-grey px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {footer}
        </div>
      ) : null}
    </dialog>
  );
}

const ICON_LABELS: Record<string, string> = {
  Building2: 'Building',
  Car: 'Automobile',
  ClipboardCheck: 'Contract',
  Cog: 'Cog wheel',
  Construction: 'Construction',
  Cpu: 'Electronics',
  Dna: 'Medical',
  Factory: 'Factory',
  Layers: 'Layers',
  Settings: 'Gear',
  Wrench: 'Wrench',
  Zap: 'Power',
};

export function IconPicker({ value, onChange }: { value: string; onChange: (key: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-bold text-navy">Icon</legend>
      <div className="grid grid-cols-6 gap-2">
        {SERVICE_ICON_OPTIONS.map((key) => {
          const Icon = getServiceIcon(key);
          const label = ICON_LABELS[key] ?? key;
          return (
            <label key={key} title={label} className="cursor-pointer">
              <input
                type="radio"
                name="icon"
                className="peer sr-only"
                checked={value === key}
                onChange={() => onChange(key)}
              />
              <span className="flex h-11 items-center justify-center rounded-lg border border-border-grey text-muted-grey hover:bg-bg-cloud peer-checked:border-2 peer-checked:border-machine-orange peer-checked:bg-orange-light peer-checked:text-navy peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-machine-orange">
                <Icon className="h-5 w-5" aria-hidden />
                <span className="sr-only">{label}</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Calls `reload` when the user comes back after 5 minutes or more, e.g. opens the installed app in the morning. */
export function useReloadOnReturn(reload: () => void) {
  useEffect(() => {
    let hiddenAt = 0;
    const onChange = () => {
      if (document.hidden) hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt >= 5 * 60_000) reload();
    };
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, [reload]);
}

/** Browser prompt before a refresh or closed tab throws away edits. */
export function useUnsavedWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
}

export function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

/** For lists: the time if it was today, otherwise the day, with the year only when it is not this year. */
export function formatShort(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return date.toLocaleTimeString('en-IN', { timeStyle: 'short' });
  const year = date.getFullYear() === now.getFullYear() ? undefined : 'numeric';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year });
}
