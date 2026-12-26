import { COMPANY } from '@/src/constants';

/** The database default is the dead placeholder ".../maps/..."; treat it like an empty value. */
export function workshopMapsUrl(saved?: string | null): string {
  const url = saved?.trim();
  return url && !url.endsWith('/maps/...') ? url : COMPANY.googleMapsUrl;
}
