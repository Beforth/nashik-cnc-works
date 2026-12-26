'use client';

import React, { useCallback, useEffect, useState } from 'react';
import AdminCollection, { type CollectionConfig } from '@/src/components/admin/AdminCollection';
import { useAdminDialogs } from '@/src/components/admin/AdminDialogProvider';
import {
  Button,
  ErrorState,
  Field,
  PageHeader,
  SkeletonRows,
  cardClass,
  inputClass,
  useUnsavedWarning,
} from '@/src/components/admin/ui';
import { adminFetch, errorText } from '@/src/lib/admin-api';
import { workshopMapsUrl } from '@/src/lib/maps-url';
import { cn } from '@/src/lib/utils';
import { COMPANY } from '@/src/constants';

/** Used only for values the database does not have yet. */
const DEFAULTS = {
  companyName: COMPANY.siteFullName as string,
  contactName: COMPANY.contactName as string,
  phone: COMPANY.phone as string,
  phoneFormatted: COMPANY.phoneFormatted as string,
  email: COMPANY.email as string,
  gstin: COMPANY.gstin as string,
  address: COMPANY.tagline as string,
  googleMapsUrl: COMPANY.googleMapsUrl as string,
};

type Details = typeof DEFAULTS;

const HOME_PHOTOS: CollectionConfig = {
  noun: 'photo',
  plural: 'photos',
  endpoint: '/api/admin/hero',
  tab: 'details',
  orderList: 'photos',
  titleKey: 'alt',
  media: { key: 'url', accepts: 'photo' },
  fields: [
    {
      key: 'alt',
      label: 'What does the photo show?',
      placeholder: 'e.g. CNC lathe turning a steel shaft',
      hint: 'Read by Google and by blind visitors.',
    },
  ],
};

function DetailsForm({ saved, onSaved }: { saved: Details; onSaved: (d: Details) => void }) {
  const { toast } = useAdminDialogs();
  const [draft, setDraft] = useState(saved);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = (Object.keys(draft) as (keyof Details)[]).some((k) => draft[k] !== saved[k]);
  useUnsavedWarning(dirty);

  const bind = (key: keyof Details) => ({
    className: inputClass,
    value: draft[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setDraft((d) => ({ ...d, [key]: e.target.value })),
  });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    const body = Object.fromEntries(Object.entries(draft).map(([k, v]) => [k, v.trim()])) as Details;
    setSaving(true);
    setError(null);
    try {
      await adminFetch('/api/admin/settings', { method: 'PATCH', body });
      setDraft(body);
      onSaved(body);
      toast('Saved. The website is updated.');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className={cn(cardClass, 'max-w-3xl p-4 sm:p-5')}>
      <fieldset disabled={saving} className="grid gap-5 sm:grid-cols-2">
        <Field label="Company name">
          <input required {...bind('companyName')} />
        </Field>
        <Field label="Contact person">
          <input required {...bind('contactName')} />
        </Field>
        <Field label="Phone number" hint="10 digits, without +91. Used for calls and WhatsApp.">
          <input
            required
            type="tel"
            pattern="[0-9]{10}"
            title="10 digits, without +91 or spaces"
            {...bind('phone')}
            onChange={(e) => {
              const phone = e.target.value.trim();
              // Keep the number people read the same as the number that is called.
              const shown = /^\d{10}$/.test(phone) ? { phoneFormatted: `+91 ${phone.slice(0, 5)} ${phone.slice(5)}` } : {};
              setDraft((d) => ({ ...d, phone, ...shown }));
            }}
          />
        </Field>
        <Field label="Phone as shown on the website">
          <input required {...bind('phoneFormatted')} />
        </Field>
        <Field label="Email">
          <input required type="email" {...bind('email')} />
        </Field>
        <Field label="GSTIN">
          <input required {...bind('gstin')} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Address">
            <textarea required rows={2} {...bind('address')} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Google Maps link" hint="Opens from the Direction button. In Google Maps, find your shop, tap Share, then Copy link.">
            <input required type="url" {...bind('googleMapsUrl')} />
          </Field>
        </div>
      </fieldset>
      {/* Phones: once something changed, Save stays in reach above the section bar (or the keyboard). */}
      <div
        className={cn(
          'mt-5 flex flex-wrap items-center gap-3',
          dirty &&
            'max-lg:sticky max-lg:bottom-[calc(4rem+env(safe-area-inset-bottom))] max-lg:z-10 max-lg:-mx-4 max-lg:-mb-4 max-lg:rounded-b-xl max-lg:border-t max-lg:border-border-grey max-lg:bg-white max-lg:px-4 max-lg:py-3 typing:bottom-0 max-lg:[@media(max-height:260px)]:static',
        )}
        data-save-bar={dirty || undefined}
      >
        {error ? (
          <p role="alert" className="basis-full rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
            Not saved. {error}
          </p>
        ) : null}
        <Button variant="primary" type="submit" disabled={saving}>
          {saving ? 'Saving…' : 'Save details'}
        </Button>
        {dirty && !saving ? <span className="text-sm font-semibold text-muted-grey">Unsaved changes</span> : null}
      </div>
    </form>
  );
}

export default function AdminHomeContent() {
  const [details, setDetails] = useState<Details | null>(null);
  const [error, setError] = useState<string | null>(null);

  // On failure show an error, never a form filled with defaults: saving that would overwrite real data.
  const load = useCallback(async () => {
    setError(null);
    try {
      const row = (await adminFetch<Partial<Details> | null>('/api/admin/settings')) ?? {};
      const loaded = Object.fromEntries(
        Object.entries(DEFAULTS).map(([k, fallback]) => [k, row[k as keyof Details] ?? fallback]),
      ) as Details;
      setDetails({ ...loaded, googleMapsUrl: workshopMapsUrl(loaded.googleMapsUrl) });
    } catch (e) {
      setError(errorText(e));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <>
      <PageHeader title="Contact & home page" hint="Your details across the website, and the large photos at the top of the home page." />
      <section aria-label="Company details">
        {error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : details ? (
          <DetailsForm saved={details} onSaved={setDetails} />
        ) : (
          <SkeletonRows count={4} />
        )}
      </section>
      <section className="mt-10 max-w-3xl" aria-label="Home page photos">
        <AdminCollection
          config={HOME_PHOTOS}
          header={(add) => (
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-lg font-extrabold text-navy">Home page photos</h2>
              {add}
            </div>
          )}
        />
      </section>
    </>
  );
}
