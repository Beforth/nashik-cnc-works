'use client';

import AdminCollection, { type CollectionConfig } from '@/src/components/admin/AdminCollection';
import { PageHeader } from '@/src/components/admin/ui';

const ORDER_HINT = 'Shown on the website in this order.';

const SERVICES: CollectionConfig = {
  noun: 'service',
  plural: 'services',
  endpoint: '/api/services',
  tab: 'expertise',
  orderList: 'services',
  itemUrl: (id) => `/api/services/${encodeURIComponent(id)}`,
  titleKey: 'name',
  subtitleKey: 'description',
  media: { key: 'imageUrl', accepts: 'photo' },
  fields: [
    { key: 'name', label: 'Name', placeholder: 'e.g. VMC milling' },
    { key: 'description', label: 'Description', type: 'textarea', hint: 'Say what you make and for whom.' },
    { key: 'iconKey', label: 'Icon', type: 'icon' },
  ],
  defaults: { iconKey: 'Wrench' },
  /** The API needs a unique web-safe id; build it from the name. */
  onCreate: (draft, items) => {
    const base = draft.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'service';
    let id = base;
    for (let n = 2; items.some((i) => i.id === id); n++) id = `${base}-${n}`;
    return { id };
  },
};

const MACHINES: CollectionConfig = {
  noun: 'machine',
  plural: 'machines',
  endpoint: '/api/admin/infrastructure',
  tab: 'infrastructure',
  orderList: 'machines',
  titleKey: 'name',
  subtitleKey: 'specs',
  media: { key: 'imageUrl', accepts: 'photo' },
  fields: [
    { key: 'name', label: 'Name', placeholder: 'e.g. CNC lathe' },
    { key: 'specs', label: 'Specifications', type: 'textarea', hint: 'Size, capacity, accuracy.' },
    { key: 'iconKey', label: 'Icon', type: 'icon' },
  ],
  defaults: { iconKey: 'Wrench' },
};

const INDUSTRIES: CollectionConfig = {
  noun: 'industry',
  plural: 'industries',
  endpoint: '/api/admin/industries',
  tab: 'industries',
  orderList: 'industries',
  titleKey: 'name',
  fields: [
    { key: 'name', label: 'Name', placeholder: 'e.g. Power sector' },
    { key: 'iconKey', label: 'Icon', type: 'icon' },
  ],
  defaults: { iconKey: 'Factory' },
};

const GALLERY: CollectionConfig = {
  noun: 'gallery item',
  plural: 'gallery items',
  endpoint: '/api/admin/gallery',
  tab: 'gallery',
  orderList: 'gallery',
  titleKey: 'title',
  subtitleKey: 'category',
  media: { key: 'imageUrl', accepts: 'photo or video' },
  fields: [
    { key: 'title', label: 'Title', placeholder: 'e.g. Gear cutting' },
    { key: 'category', label: 'Category', placeholder: 'e.g. Job work', suggest: true },
    {
      key: 'linkUrl',
      label: 'Link',
      type: 'url',
      placeholder: 'https://…',
      hint: 'Leave empty to open WhatsApp for a quote.',
      optional: true,
    },
  ],
  layout: 'tiles',
};

function contentPage(title: string, hint: string, config: CollectionConfig) {
  return function ContentPage() {
    return (
      <AdminCollection
        config={config}
        header={(add) => (
          <PageHeader title={title} hint={hint}>
            {add}
          </PageHeader>
        )}
      />
    );
  };
}

export const AdminServices = contentPage('Services', ORDER_HINT, SERVICES);
export const AdminMachines = contentPage('Machines', ORDER_HINT, MACHINES);
export const AdminIndustries = contentPage('Industries', ORDER_HINT, INDUSTRIES);
export const AdminGallery = contentPage('Gallery', ORDER_HINT, GALLERY);
