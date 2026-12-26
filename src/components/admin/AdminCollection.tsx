'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { adminFetch, errorText, uploadMedia } from '@/src/lib/admin-api';
import { closeInAdmin, goToAdmin } from '@/src/lib/admin-nav';
import { getServiceIcon } from '@/src/lib/service-icons';
import { cn } from '@/src/lib/utils';
import { useAdminDialogs } from '@/src/components/admin/AdminDialogProvider';
import {
  Button,
  Drawer,
  EmptyState,
  ErrorState,
  Field,
  IconButton,
  IconPicker,
  MediaPreview,
  MediaThumb,
  SkeletonRows,
  buttonClass,
  cardClass,
  inputClass,
  useUnsavedWarning,
} from '@/src/components/admin/ui';

type Item = { id: string; sortOrder: number; [key: string]: unknown };
type Draft = Record<string, string>;

type CollectionField = {
  key: string;
  label: string;
  type?: 'text' | 'textarea' | 'url' | 'icon';
  hint?: string;
  placeholder?: string;
  optional?: boolean;
  /** Offer values already used by other items, to keep spelling consistent. */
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

/**
 * `wanted` is false once the URL no longer asks for this panel (Back was pressed, or we closed it).
 * Every way of closing goes through that one signal; `onClosed` then unmounts the panel.
 */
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
  const { confirm } = useAdminDialogs();
  const { media, fields, noun } = config;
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
  const done = useRef(false);
  const asking = useRef(false);
  const stillWanted = useRef(wanted); // for code that runs after an await
  stillWanted.current = wanted;

  const uploading = progress !== null;
  const dirty = uploading || Object.keys(draft).some((k) => draft[k] !== initial[k]);
  useUnsavedWarning(dirty);
  useEffect(() => () => upload.current?.abort(), []);

  const set = (key: string, value: string) => setDraft((d) => ({ ...d, [key]: value }));

  function finish() {
    done.current = true;
    if (stillWanted.current) closeInAdmin(config.tab);
    else onClosed();
  }

  async function requestClose() {
    if (saving || asking.current) return;
    if (dirty) {
      asking.current = true;
      const discard = await confirm({
        title: uploading ? 'Stop the upload?' : 'Discard your changes?',
        message: 'Nothing has been saved yet. What you entered here will be lost.',
        confirmText: uploading ? 'Stop and close' : 'Discard changes',
        cancelText: 'Keep editing',
      });
      asking.current = false;
      if (!discard) {
        if (!stillWanted.current) goToAdmin(config.tab, item?.id ?? 'new'); // Back was pressed: undo it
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
  }, [wanted, saving]);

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
      title={item ? `Edit ${noun}` : `Add ${noun}`}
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
            <p className="mb-1.5 text-sm font-bold text-navy">{capital(media.accepts)}</p>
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
                  {draft[media.key] ? `Change ${media.accepts}` : `Choose ${media.accepts}`}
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
          const listId = f.suggest ? `${formId}-${f.key}` : undefined;
          return (
            <Field key={f.key} label={f.label} hint={f.hint} optional={f.optional}>
              {f.type === 'textarea' ? (
                <textarea rows={4} {...shared} className={cn(inputClass, 'field-sizing-content min-h-24')} />
              ) : (
                <input type={f.type ?? 'text'} list={listId} {...shared} />
              )}
              {listId ? (
                <datalist id={listId}>
                  {[...new Set(items.map((i) => str(i, f.key)).filter(Boolean))].map((v) => (
                    <option key={v} value={v} />
                  ))}
                </datalist>
              ) : null}
            </Field>
          );
        })}
        </fieldset>
      </form>
    </Drawer>
  );
}

function itemUrl(config: CollectionConfig, id: string): string {
  return config.itemUrl?.(id) ?? `${config.endpoint}?id=${encodeURIComponent(id)}`;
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
  const [savingOrder, setSavingOrder] = useState(false);
  useUnsavedWarning(savingOrder);

  const { noun, plural, titleKey, subtitleKey, media, layout = 'rows' } = config;
  const iconKey = media ? undefined : config.fields.find((f) => f.type === 'icon')?.key;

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

  // The URL says what should be open (an item id or "new"); `editing` is what is on screen. They differ
  // only while the panel asks about unsaved changes after Back was pressed.
  const params = useSearchParams();
  const openId = params.get('tab') === config.tab ? params.get('open') : null;
  const [editing, setEditing] = useState<string | null>(null);
  const editingItem = items?.find((i) => i.id === editing) ?? null;
  if (!editing && openId && (openId === 'new' ? items : items?.some((i) => i.id === openId))) setEditing(openId);
  if (editing && editing !== 'new' && !editingItem) setEditing(null); // it was deleted

  async function moveTo(item: Item, position: number) {
    if (!items) return;
    const next = items.filter((i) => i.id !== item.id);
    next.splice(position, 0, item);
    setItems(next);
    setSavingOrder(true);
    try {
      await adminFetch('/api/admin/order', {
        method: 'PUT',
        body: { list: config.orderList, ids: next.map((i) => i.id) },
      });
      toast('Order saved.');
    } catch (e) {
      setItems(items);
      toast(`Order not saved. ${errorText(e)}`, 'error');
    } finally {
      setSavingOrder(false);
    }
  }

  /** Resolves to false if the user changed their mind; rejects if deleting failed. */
  async function remove(item: Item): Promise<boolean> {
    const ok = await confirm({
      title: `Delete this ${noun}?`,
      message: `“${str(item, titleKey)}” will be removed from the website. This cannot be undone.`,
      confirmText: `Delete ${noun}`,
    });
    if (!ok) return false;
    await adminFetch(itemUrl(config, item.id), { method: 'DELETE' });
    setItems((prev) => prev?.filter((i) => i.id !== item.id) ?? null);
    toast(`${capital(noun)} deleted.`);
    return true;
  }

  function saved(item: Item, isNew: boolean) {
    setItems((prev) => (isNew ? [item, ...(prev ?? [])] : (prev ?? []).map((i) => (i.id === item.id ? item : i))));
    toast(isNew ? `${capital(noun)} added. It shows first on the website.` : 'Saved. The website is updated.');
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

  const renderActions = (item: Item, index: number, count: number) => {
    const title = str(item, titleKey);
    return (
      <>
        <select
          aria-label={`Position of ${title} on the website`}
          title="Position on the website"
          value={index}
          disabled={savingOrder || count < 2}
          onChange={(e) => void moveTo(item, Number(e.target.value))}
          className={cn(inputClass, 'w-auto cursor-pointer px-2 font-bold tabular-nums sm:px-3')}
        >
          {Array.from({ length: count }, (_, i) => (
            <option key={i} value={i}>
              {i + 1}
            </option>
          ))}
        </select>
        {/* Phones: delete is in the edit panel, away from a scrolling thumb. */}
        <IconButton
          variant="dangerText"
          className="ml-1 hidden sm:inline-flex"
          label={`Delete ${title}`}
          onClick={() => {
            remove(item).catch((e) => toast(`Not deleted. ${errorText(e)}`, 'error'));
          }}
        >
          <Trash2 className="h-4 w-4" aria-hidden />
        </IconButton>
      </>
    );
  };

  return (
    <>
      {header(addButton)}

      {items && items.length > 1 ? (
        <p className="mb-3 text-[13px] text-muted-grey">The number is the position on the website.</p>
      ) : null}

      {error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : !items ? (
        <SkeletonRows />
      ) : items.length === 0 ? (
        <EmptyState title={`No ${plural} yet`} hint={`Add your first ${noun} and it will appear on the website.`} />
      ) : layout === 'tiles' ? (
        <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4 xl:grid-cols-5">
          {items.map((item, i) => (
            <li key={item.id} className={cn(cardClass, 'relative flex flex-col overflow-hidden')}>
              <button
                type="button"
                aria-label={`Edit ${str(item, titleKey)}`}
                onClick={() => goToAdmin(config.tab, item.id)}
                className="group flex flex-1 cursor-pointer flex-col text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-machine-orange"
              >
                <span className="relative block w-full">
                  <MediaThumb src={media ? str(item, media.key) : null} className="aspect-[4/3] w-full sm:aspect-square" />
                  <span className="absolute bottom-2 right-2 flex items-center gap-1.5 rounded-md bg-white px-2 py-1 text-xs font-bold text-navy shadow group-hover:bg-bg-cloud">
                    <Pencil className="h-3 w-3" aria-hidden />
                    Edit
                  </span>
                </span>
                <span className="block w-full px-2.5 py-2 sm:px-3 sm:pb-0 sm:pt-2.5">
                  <span className="line-clamp-2 text-sm font-bold text-navy">{str(item, titleKey)}</span>
                  {subtitleKey ? (
                    <span className="mt-0.5 block truncate text-[13px] text-muted-grey">{str(item, subtitleKey)}</span>
                  ) : null}
                </span>
              </button>
              {/* Phones: the position sits on the photo, which saves a row per item. */}
              <div className="absolute right-1.5 top-1.5 sm:static sm:flex sm:items-center sm:gap-1 sm:p-2">
                {renderActions(item, i, items.length)}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <ul className={cn(cardClass, 'divide-y divide-border-grey')}>
          {items.map((item, i) => {
            const Icon = iconKey ? getServiceIcon(str(item, iconKey)) : null;
            return (
              <li key={item.id} className="flex items-center gap-2 p-3">
                <button
                  type="button"
                  aria-label={`Edit ${str(item, titleKey)}`}
                  onClick={() => goToAdmin(config.tab, item.id)}
                  className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-machine-orange sm:gap-4"
                >
                  {media ? (
                    <MediaThumb src={str(item, media.key)} className="h-14 w-14 rounded-lg sm:h-16 sm:w-16" />
                  ) : Icon ? (
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-bg-steel text-navy">
                      <Icon className="h-5 w-5" aria-hidden />
                    </span>
                  ) : null}
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 font-bold text-navy">{str(item, titleKey)}</span>
                    {subtitleKey ? (
                      <span className="line-clamp-1 text-sm text-muted-grey sm:line-clamp-2">{str(item, subtitleKey)}</span>
                    ) : null}
                  </span>
                  <Pencil className="h-4 w-4 shrink-0 text-muted-grey sm:hidden" aria-hidden />
                  <span className={buttonClass('secondary', 'hidden sm:inline-flex')}>
                    <Pencil className="h-4 w-4" aria-hidden />
                    Edit
                  </span>
                </button>
                <div className="flex shrink-0 items-center">{renderActions(item, i, items.length)}</div>
              </li>
            );
          })}
        </ul>
      )}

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
