const VIDEO_IN_GALLERY_RE = /\.(mp4|webm|ogg|ogv|mov)(\?|#|\/|$)/i;

/** Public Jobs Gallery: treat URL as video when the path is a video file, or Cloudinary `/video/upload/`. */
export function isGalleryVideoUrl(url: string | null | undefined): boolean {
  if (!url?.trim() || url.startsWith('data:')) return false;
  if (url.includes('/video/upload/')) return true;
  try {
    const path = new URL(url, 'https://example.com').pathname;
    return VIDEO_IN_GALLERY_RE.test(path) || VIDEO_IN_GALLERY_RE.test(url);
  } catch {
    return VIDEO_IN_GALLERY_RE.test(url);
  }
}

/**
 * A lighter Cloudinary version of a photo, e.g. `lightPhoto(url, 'c_limit,w_800')`. `c_limit` never
 * enlarges. Photos on other hosts are returned unchanged.
 */
export function lightPhoto(url: string, size: string): string {
  return url.replace('/image/upload/', `/image/upload/${size},q_auto,f_auto/`);
}

/** A still picture of a Cloudinary video, or null when the video is hosted elsewhere. */
export function videoStill(url: string, size: string): string | null {
  const still = url.replace(/\/video\/upload\/(.+)\.\w+$/, `/video/upload/so_auto,${size},q_auto,f_auto/$1.jpg`);
  return still === url ? null : still;
}
