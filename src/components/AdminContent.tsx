'use client';

import AdminCollection, { type CollectionConfig } from '@/src/components/admin/AdminCollection';
import { PageHeader } from '@/src/components/admin/ui';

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
  ],
  /** The API needs a unique web-safe id and an icon; the website does not show the icon. */
  onCreate: (draft, items) => {
    const base = draft.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'service';
    let id = base;
    for (let n = 2; items.some((i) => i.id === id); n++) id = `${base}-${n}`;
    return { id, iconKey: 'Wrench' };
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
  noun: 'photo or video',
  plural: 'photos and videos',
  endpoint: '/api/admin/gallery',
  tab: 'gallery',
  orderList: 'gallery',
  titleKey: 'title',
  subtitleKey: 'category',
  media: { key: 'imageUrl', accepts: 'photo or video' },
  fields: [
    { key: 'title', label: 'Title', placeholder: 'e.g. CNC turned bush', hint: 'Say what it shows. Google reads it too.' },
    { key: 'category', label: 'Type of work', placeholder: 'e.g. Job work', suggest: true },
  ],
  layout: 'tiles',
};

function contentPage(title: string, config: CollectionConfig) {
  return function ContentPage() {
    return (
      <AdminCollection
        config={config}
        header={(add) => (
          <PageHeader title={title}>
            {add}
          </PageHeader>
        )}
      />
    );
  };
}

export const AdminServices = contentPage('Services', SERVICES);
export const AdminMachines = contentPage('Machines', MACHINES);
export const AdminIndustries = contentPage('Industries', INDUSTRIES);
export const AdminGallery = contentPage('Gallery', GALLERY);
