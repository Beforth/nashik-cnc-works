import { COMPANY } from '@/src/constants';
import { PROFILE_SERVICES } from '@/src/components/profile/profile-data';
import { getProfileCmsBundle } from '@/src/lib/cms-cache';
import { prisma } from '@/src/lib/db';
import { getMergedGalleryItems } from '@/src/lib/gallery-display';
import { workshopMapsUrl } from '@/src/lib/maps-url';
import type {
  ProfileCmsGalleryImage,
  ProfileCmsPayload,
  ProfileCmsService,
  ProfileCmsSettings,
} from '@/src/types/profile-cms';

export type {
  ProfileCmsGalleryImage,
  ProfileCmsPayload,
  ProfileCmsService,
  ProfileCmsSettings,
} from '@/src/types/profile-cms';

function settingsFromDb(s: Awaited<ReturnType<typeof getProfileCmsBundle>>['settings']): ProfileCmsSettings {
  return {
    companyName: s?.companyName?.trim() || COMPANY.siteFullName,
    gstin: s?.gstin?.trim() || COMPANY.gstin,
    contactName: s?.contactName?.trim() || COMPANY.contactName,
    phone: s?.phone?.trim() || COMPANY.phone,
    phoneFormatted: s?.phoneFormatted?.trim() || COMPANY.phoneFormatted,
    email: s?.email?.trim() || COMPANY.email,
    address: s?.address?.trim() || COMPANY.tagline,
    googleMapsUrl: workshopMapsUrl(s?.googleMapsUrl),
  };
}

/** Uses the profile CMS cache (settings + services + gallery only); revalidates with admin via `cms-public` tag. */
export async function getProfileCmsPayload(): Promise<ProfileCmsPayload> {
  const [{ settings, services, galleryRaw }, viewRow] = await Promise.all([
    getProfileCmsBundle(),
    // The counter is decoration: if it cannot be read, the card must still open.
    prisma.profileViewStat
      .findUnique({ where: { id: 'default' }, select: { viewCount: true } })
      .catch((error) => {
        console.error('Failed to read profile views:', error);
        return null;
      }),
  ]);
  const settingsOut = settingsFromDb(settings);

  let servicesOut: ProfileCmsService[] = (services ?? []).map((svc) => ({
    id: svc.id,
    name: svc.name,
    description: svc.description,
    imageUrl: svc.imageUrl,
  }));

  if (servicesOut.length === 0) {
    servicesOut = PROFILE_SERVICES.map((p, i) => ({
      id: `catalog-${i}`,
      name: p.name,
      description: p.desc,
      imageUrl: p.img,
    }));
  }

  const mergedGallery = getMergedGalleryItems(galleryRaw);
  const galleryImages: ProfileCmsGalleryImage[] = mergedGallery.map((g) => ({
    src: g.imageUrl,
    alt: g.title,
  }));

  return {
    settings: settingsOut,
    services: servicesOut,
    galleryImages,
    profileViewCount: viewRow?.viewCount ?? 0,
  };
}
