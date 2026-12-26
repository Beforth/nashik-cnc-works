'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowDownUp, ChevronRight, Play, Plus, Upload } from 'lucide-react';
import { adminFetch, errorText, uploadMedia } from '@/src/lib/admin-api';
import { goToAdmin } from '@/src/lib/admin-nav';
import { isGalleryVideoUrl } from '@/src/lib/gallery-media';
import { getServiceIcon } from '@/src/lib/service-icons';
import { cn } from '@/src/lib/utils';
import { useAdminDialogs } from '@/src/components/admin/AdminDialogProvider';
import OrderPanel from '@/src/components/admin/OrderPanel';
import { usePanel } from '@/src/components/admin/usePanel';
import {
  Button,
  Drawer,
  EmptyState,
  ErrorState,
  Field,
  IconPicker,
  MediaPreview,
  MediaThumb,
  SkeletonRows,
  cardClass,
  inputClass,
  useUnsavedWarning,
} from '@/src/components/admin/ui';

type Item = { id: string; sortOrder: number; [key: string]: unknown };
type Draft = Record<string, string>;

type CollectionField = {
  key: string;
  label: string;
  type?: 'text' | 'textarea' | 'icon';
  hint?: string;
  placeholder?: string;
  optional?: boolean;
  /** Offer values already used by other items as buttons, so nobody has to type them again. */
  suggest?: boolean;
};

export type CollectionConfig = {
  /** Lower-case singular and plural, used in every label and message. */
  noun: string;
  plural: string;
  endpoint: string;
  /** The admin section (`?tab=`) this list is on. */
  tab: string;
  /** Its name in /api/admin/order. */
  orderList: string;
  /** Defaults to `${endpoint}?id=…`. */
  itemUrl?: (id: string) => string;
  titleKey: string;
  subtitleKey?: string;
  media?: { key: string; accepts: 'photo' | 'photo or video' };
  fields: CollectionField[];
  /** Starting values for a new item. */
  defaults?: Draft;
  layout?: 'rows' | 'tiles';
  /** Extra values sent only when creating. */
  onCreate?: (draft: Draft, items: Item[]) => Draft;
};

const PHOTO_TYPES = 'image/jpeg,image/png,image/webp,image/gif,image/avif';
const VIDEO_TYPES = 'video/mp4,video/webm,video/ogg,video/quicktime';

const str = (item: Item | null, key: string) => {
  const v = item?.[key];
  return typeof v === 'string' ? v : '';
};
const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

function Editor({
  config,
  item,
  items,
  wanted,
  onClosed,
  onSaved,
  onDelete,
}: {
  config: CollectionConfig;
  item: Item | null;
  items: Item[];
  wanted: boolean;
  onClosed: () => void;
  onSaved: (saved: Item, isNew: boolean) => void;
  /** Resolves to false if the user changed their mind; rejects if deleting failed. */
  onDelete: (item: Item) => Promise<boolean>;
}) {
  const { media, fields, noun } = config;
  /** "photo", "video", or both while nothing is chosen yet. */
  const mediaWord = (src: string) =>
    !src ? media!.accepts : isGalleryVideoUrl(src) ? 'video' : 'photo';
  const formId = React.useId();

  const initial = useMemo(() => {
    const draft: Draft = {};
    for (const key of [...(media ? [media.key] : []), ...fields.map((f) => f.key)]) {
      draft[key] = str(item, key) || config.defaults?.[key] || '';
    }
    return draft;
  }, [config, fields, item, media]);

  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const upload = useRef<AbortController | null>(null);

  const uploading = progress !== null;
  const dirty = uploading || Object.keys(draft).some((k) => draft[k] !== initial[k]);
  useUnsavedWarning(dirty);
  useEffect(() => () => upload.current?.abort(), []);

  const set = (key: string, value: string) => setDraft((d) => ({ ...d, [key]: value }));

  const { finish, requestClose } = usePanel({
    tab: config.tab,
    open: item?.id ?? 'new',
    wanted,
    dirty,
    busy: saving,
    question: uploading ? { title: 'Stop the upload?', confirmText: 'Stop and close' } : undefined,
    onClosed,
  });

  async function chooseFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !media) return;
    setError(null);
    setProgress(0);
    upload.current = new AbortController();
    try {
      set(media.key, await uploadMedia(file, setProgress, upload.current.signal));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setProgress(null);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (saving || uploading) return;
    if (!item && media && !draft[media.key]) {
      setError(`Add a ${media.accepts} first.`);
      return;
    }
    const body: Record<string, string | null> = {};
    for (const [key, value] of Object.entries(draft)) body[key] = value.trim() || null;
    setError(null);
    setSaving(true);
    try {
      const saved = item
        ? await adminFetch<Item>(itemUrl(config, item.id), { method: 'PATCH', body })
        : await adminFetch<Item>(config.endpoint, {
            method: 'POST',
            body: { ...body, ...config.onCreate?.(draft, items) },
          });
      onSaved(saved, !item);
      finish();
    } catch (err) {
      setError(errorText(err));
      setSaving(false);
    }
  }

  async function remove() {
    if (!item || saving) return;
    setError(null);
    setSaving(true);
    try {
      if (await onDelete(item)) finish();
      else setSaving(false);
    } catch (err) {
      setError(`Not deleted. ${errorText(err)}`);
      setSaving(false);
    }
  }

  return (
    <Drawer
      title={item ? `Edit ${nameOf(config, item)}` : `Add ${noun}`}
      onClose={() => void requestClose()}
      footer={
        <>
          {error ? (
            <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center justify-end gap-2">
            {item ? (
              <Button variant="dangerText" className="-ml-3 mr-auto" disabled={saving} onClick={() => void remove()}>
                Delete
              </Button>
            ) : null}
            <Button className={cn(!item && 'ml-auto')} disabled={saving} onClick={() => void requestClose()}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form={formId} disabled={saving || uploading}>
              {uploading ? `Uploading ${progress}%` : saving ? 'Working…' : item ? 'Save changes' : `Add ${noun}`}
            </Button>
          </div>
        </>
      }
    >
      <form id={formId} onSubmit={save}>
        <fieldset disabled={saving} className="space-y-5">
        {media ? (
          <div>
            <p className="mb-1.5 text-sm font-bold text-navy">{capital(mediaWord(draft[media.key]))}</p>
            {draft[media.key] ? <MediaPreview src={draft[media.key]} /> : null}
            {uploading ? (
              <div className={cn('mt-3', !draft[media.key] && 'rounded-lg border-2 border-dashed border-border-grey p-5')}>
                <progress value={progress} max={100} aria-label="Upload progress" className="h-2 w-full accent-machine-orange" />
                <p className="mt-1 text-[13px] text-muted-grey">Uploading {progress}%. Keep this page open.</p>
              </div>
            ) : (
              <div className="mt-3">
                <input
                  id={`${formId}-file`}
                  type="file"
                  className="peer sr-only"
                  accept={media.accepts === 'photo' ? PHOTO_TYPES : `${PHOTO_TYPES},${VIDEO_TYPES}`}
                  onChange={(e) => void chooseFile(e)}
                />
                <label
                  htmlFor={`${formId}-file`}
                  className={cn(
                    'flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border-grey bg-white px-4 text-sm font-bold text-navy hover:bg-bg-cloud peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-machine-orange',
                    !draft[media.key] && 'min-h-28 border-2 border-dashed border-muted-grey/60 bg-bg-cloud',
                  )}
                >
                  <Upload className="h-4 w-4" aria-hidden />
                  {draft[media.key] ? `Change ${mediaWord(draft[media.key])}` : `Choose ${media.accepts}`}
                </label>
                <p className="mt-1.5 text-[13px] text-muted-grey">
                  Photos up to 10 MB{media.accepts === 'photo' ? '' : ', videos up to 100 MB'}.
                </p>
              </div>
            )}
          </div>
        ) : null}

        {fields.map((f) => {
          if (f.type === 'icon') {
            return <IconPicker key={f.key} value={draft[f.key]} onChange={(v) => set(f.key, v)} />;
          }
          const shared = {
            className: inputClass,
            value: draft[f.key],
            required: !f.optional,
            placeholder: f.placeholder,
            onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(f.key, e.target.value),
          };
          return (
            <div key={f.key}>
              <Field label={f.label} hint={f.hint} optional={f.optional}>
                {f.type === 'textarea' ? (
                  <textarea rows={4} {...shared} className={cn(inputClass, 'field-sizing-content min-h-24')} />
                ) : (
                  <input type={f.type ?? 'text'} {...shared} />
                )}
              </Field>
              {f.suggest ? (
                <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={`Used before: ${f.label}`}>
                  {mostUsed(items, f.key).map((v) => (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={draft[f.key] === v}
                      onClick={() => set(f.key, v)}
                      className="min-h-9 cursor-pointer rounded-full border border-border-grey bg-bg-cloud px-3 text-[13px] font-semibold text-navy hover:bg-bg-steel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-machine-orange aria-pressed:border-navy aria-pressed:bg-navy aria-pressed:text-white"
                    >
                      {v}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          );
        })}
        </fieldset>
      </form>
    </Drawer>
  );
}

/** Up to 6 values other items use, most used first; "Job work" and "Job Work" count as one. */
function mostUsed(items: Item[], key: string): string[] {
  const uses = new Map<string, { value: string; count: number }>();
  for (const item of items) {
    const value = str(item, key).replace(/\s+/g, ' ').trim();
    if (!value) continue;
    const seen = uses.get(value.toLowerCase());
    if (seen) seen.count++;
    else uses.set(value.toLowerCase(), { value, count: 1 });
  }
  return [...uses.values()].sort((a, b) => b.count - a.count).slice(0, 6).map((u) => u.value);
}

function itemUrl(config: CollectionConfig, id: string): string {
  return config.itemUrl?.(id) ?? `${config.endpoint}?id=${encodeURIComponent(id)}`;
}

/** What to call this item: in a mixed list, "photo" or "video" instead of the general name. */
function nameOf(config: CollectionConfig, item: Item | null): string {
  if (!item || config.media?.accepts !== 'photo or video') return config.noun;
  return isGalleryVideoUrl(str(item, config.media.key)) ? 'video' : 'photo';
}

const article = (noun: string) => `${/^[aeiou]/.test(noun) ? 'an' : 'a'} ${noun}`;

/** The item's photo, or its icon for lists without photos. */
function Picture({ item, config, className }: { item: Item; config: CollectionConfig; className: string }) {
  if (config.media) {
    const src = str(item, config.media.key);
    return (
      <span className="relative shrink-0">
        <MediaThumb plain src={src} className={cn('rounded-lg', className)} />
        {isGalleryVideoUrl(src) ? (
          <span className="absolute bottom-0.5 right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-white/90 text-navy">
            <Play className="h-2.5 w-2.5 fill-current" aria-hidden />
            <span className="sr-only">Video</span>
          </span>
        ) : null}
      </span>
    );
  }
  const iconKey = config.fields.find((f) => f.type === 'icon')?.key;
  if (!iconKey) return null;
  const Icon = getServiceIcon(str(item, iconKey));
  return (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-bg-steel text-navy">
      <Icon className="h-5 w-5" aria-hidden />
    </span>
  );
}

/**
 * One list + edit panel for every kind of website content. Pages only supply a config,
 * so they all work the same way. `header` receives the "Add" button to place in the page header.
 */
export default function AdminCollection({
  config,
  header,
}: {
  config: CollectionConfig;
  header: (addButton: React.ReactNode) => React.ReactNode;
}) {
  const { confirm, toast } = useAdminDialogs();
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { noun, plural, titleKey, subtitleKey, media } = config;
  const tiles = config.layout === 'tiles';

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await adminFetch<Item[]>(config.endpoint);
      if (!Array.isArray(data)) throw new Error(`Could not load ${config.plural}.`);
      setItems([...data].sort((a, b) => a.sortOrder - b.sortOrder));
    } catch (e) {
      setError(errorText(e));
    }
  }, [config]);

  useEffect(() => {
    void load();
  }, [load]);

  // The URL says what should be open (an item id, "new" or "order"); `editing` is what is on screen. They differ
  // only while the panel asks about unsaved changes after Back was pressed.
  const params = useSearchParams();
  const openId = params.get('tab') === config.tab ? params.get('open') : null;
  const [editing, setEditing] = useState<string | null>(null);
  const editingItem = items?.find((i) => i.id === editing) ?? null;
  const isScreen = (id: string | null) => id === 'new' || id === 'order';
  if (!editing && openId && items && (isScreen(openId) || items.some((i) => i.id === openId))) setEditing(openId);
  if (editing && !isScreen(editing) && !editingItem) setEditing(null); // it was deleted

  async function saveOrder(ids: string[]) {
    await adminFetch('/api/admin/order', { method: 'PUT', body: { list: config.orderList, ids } });
    setItems((prev) => prev && ids.flatMap((id) => prev.find((i) => i.id === id) ?? []));
    toast('Order saved. The website is updated.');
  }

  /** Resolves to false if the user changed their mind; rejects if deleting failed. */
  async function remove(item: Item): Promise<boolean> {
    const ok = await confirm({
      title: `Delete this ${nameOf(config, item)}?`,
      message: `“${str(item, titleKey)}” will be removed from the website. This cannot be undone.`,
      confirmText: `Delete ${nameOf(config, item)}`,
    });
    if (!ok) return false;
    await adminFetch(itemUrl(config, item.id), { method: 'DELETE' });
    setItems((prev) => prev?.filter((i) => i.id !== item.id) ?? null);
    toast(`${capital(nameOf(config, item))} deleted.`);
    return true;
  }

  function saved(item: Item, isNew: boolean) {
    setItems((prev) => (isNew ? [item, ...(prev ?? [])] : (prev ?? []).map((i) => (i.id === item.id ? item : i))));
    toast(isNew ? `${capital(nameOf(config, item))} added. It shows first on the website.` : 'Saved. The website is updated.');
  }

  const addButton = (
    <Button
      variant="primary"
      aria-label={`Add ${noun}`}
      onClick={() => goToAdmin(config.tab, 'new')}
      disabled={!items}
    >
      <Plus className="h-4 w-4" aria-hidden />
      <span>
        Add<span className="hidden lg:inline"> {noun}</span>
      </span>
    </Button>
  );

  return (
    <>
      {header(addButton)}

      {items && items.length > 0 ? (
        <div className="mb-2 flex min-h-11 items-center justify-between gap-3">
          <p className="text-sm text-muted-grey">{tiles ? 'Open a photo to edit it.' : `Open ${article(noun)} to edit it.`}</p>
          {items.length > 1 ? (
            <Button className="-mr-3 border-0 bg-transparent px-3" onClick={() => goToAdmin(config.tab, 'order')}>
              <ArrowDownUp className="h-4 w-4" aria-hidden />
              Change order
            </Button>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : !items ? (
        <SkeletonRows />
      ) : items.length === 0 ? (
        <EmptyState title={`No ${plural} yet`} hint={`Add your first ${noun} and it will appear on the website.`} />
      ) : tiles ? (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 xl:grid-cols-5">
          {items.map((item) => {
            const src = media ? str(item, media.key) : '';
            return (
              <li key={item.id}>
                <button
                  type="button"
                  aria-label={`Edit ${str(item, titleKey)}${isGalleryVideoUrl(src) ? ' (video)' : ''}`}
                  onClick={() => goToAdmin(config.tab, item.id)}
                  className="group relative block w-full cursor-pointer overflow-hidden rounded-xl focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-machine-orange"
                >
                  <MediaThumb
                    src={src}
                    plain
                    className="aspect-square w-full transition-transform duration-300 motion-safe:group-hover:scale-105"
                  />
                  {isGalleryVideoUrl(src) ? (
                    <span className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-navy">
                      <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden />
                    </span>
                  ) : null}
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/55 to-transparent px-3 pb-2.5 pt-10 text-left">
                    <span className="line-clamp-2 text-sm font-bold leading-snug text-white">{str(item, titleKey)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <ul className={cn(cardClass, 'divide-y divide-border-grey overflow-clip')}>
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                aria-label={`Edit ${str(item, titleKey)}`}
                onClick={() => goToAdmin(config.tab, item.id)}
                className="flex w-full cursor-pointer items-center gap-3 p-3 text-left hover:bg-bg-cloud focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-machine-orange sm:gap-4"
              >
                <Picture item={item} config={config} className="h-16 w-16" />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 font-bold text-navy">{str(item, titleKey)}</span>
                  {subtitleKey ? (
                    <span className="mt-0.5 line-clamp-2 text-sm text-muted-grey">{str(item, subtitleKey)}</span>
                  ) : null}
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-muted-grey" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      {items && editing === 'order' ? (
        <OrderPanel
          tab={config.tab}
          rows={items.map((item) => ({
            id: item.id,
            title: str(item, titleKey),
            picture: <Picture item={item} config={config} className="h-12 w-12" />,
          }))}
          wanted={openId === 'order'}
          onClosed={() => setEditing(null)}
          onSave={saveOrder}
        />
      ) : null}

      {items && (editingItem || editing === 'new') ? (
        <Editor
          key={editing}
          config={config}
          item={editingItem}
          items={items}
          wanted={openId === editing}
          onClosed={() => setEditing(null)}
          onSaved={saved}
          onDelete={remove}
        />
      ) : null}
    </>
  );
}
