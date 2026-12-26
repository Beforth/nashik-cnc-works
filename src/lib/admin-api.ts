/** Browser-side helpers shared by every admin page. */

function goToLogin(): never {
  window.location.replace('/admin/login');
  throw new Error('Session expired. Please sign in again.');
}

export function errorText(e: unknown): string {
  return e instanceof Error ? e.message : 'Something went wrong. Please try again.';
}

/** JSON request to an admin API. Throws an Error with a readable message; a 401 goes to the login page. */
export async function adminFetch<T>(
  url: string,
  { method = 'GET', body }: { method?: string; body?: unknown } = {},
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      credentials: 'include',
      cache: 'no-store',
      ...(body === undefined
        ? {}
        : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    });
  } catch {
    throw new Error('No connection. Check your internet and try again.');
  }
  if (res.status === 401) goToLogin();
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? 'Something went wrong. Please try again.');
  return data as T;
}

/** Per-file limits of the Cloudinary Free plan. */
const MAX_MB = { image: 10, video: 100 } as const;

function isVideoFile(file: File): boolean {
  return file.type.startsWith('video/') || /\.(mp4|webm|ogg|ogv|mov|m4v)$/i.test(file.name);
}

type UploadReply = { secure_url?: string; error?: { message?: string } } | null;

/** XMLHttpRequest because fetch cannot report upload progress. */
function postWithProgress(
  url: string,
  body: FormData,
  onProgress: (percent: number) => void,
  signal: AbortSignal,
): Promise<{ ok: boolean; data: UploadReply }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.responseType = 'json';
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () =>
      resolve({ ok: xhr.status >= 200 && xhr.status < 300, data: xhr.response as UploadReply });
    xhr.onerror = () => reject(new Error('Upload failed. Check your internet and try again.'));
    xhr.onabort = () => reject(new Error('Upload cancelled.'));
    signal.addEventListener('abort', () => xhr.abort());
    xhr.send(body);
  });
}

/**
 * Uploads a photo or video straight from the browser to Cloudinary and returns its URL.
 * Files skip our own API because the host (Vercel) rejects request bodies over 4.5 MB.
 */
export async function uploadMedia(
  file: File,
  onProgress: (percent: number) => void,
  signal: AbortSignal,
): Promise<string> {
  const kind = isVideoFile(file) ? 'video' : 'image';
  const sizeMb = file.size / 1024 / 1024;
  if (sizeMb > MAX_MB[kind]) {
    throw new Error(
      `This ${kind === 'video' ? 'video' : 'photo'} is ${Math.ceil(sizeMb)} MB. The maximum is ${MAX_MB[kind]} MB. Make it smaller and try again.`,
    );
  }
  const signed = await adminFetch<{ url: string; fields: Record<string, string> }>(
    '/api/admin/upload/sign',
    { method: 'POST', body: { kind } },
  );
  signal.throwIfAborted(); // the panel may have been closed while we waited
  const form = new FormData();
  for (const [name, value] of Object.entries(signed.fields)) form.append(name, value);
  form.append('file', file);
  const { ok, data } = await postWithProgress(signed.url, form, onProgress, signal);
  if (!ok || !data?.secure_url) {
    throw new Error(data?.error?.message ?? 'Upload failed. Please try again.');
  }
  return data.secure_url;
}
