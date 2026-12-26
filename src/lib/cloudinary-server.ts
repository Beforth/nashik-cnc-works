import { v2 as cloudinary } from 'cloudinary';

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET,
  );
}

const UPLOADS = {
  image: { folder: 'karan-engineers/services', allowed_formats: 'jpg,jpeg,png,webp,gif,avif' },
  video: { folder: 'karan-engineers/gallery', allowed_formats: 'mp4,mov,webm,ogv,ogg' },
} as const;

/**
 * Signed fields for a direct browser → Cloudinary upload.
 * Files skip our API because Vercel rejects request bodies over 4.5 MB.
 */
export function signUpload(kind: keyof typeof UPLOADS) {
  const params = { ...UPLOADS[kind], timestamp: Math.floor(Date.now() / 1000) };
  return {
    url: `https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/${kind}/upload`,
    fields: {
      ...params,
      api_key: process.env.CLOUDINARY_API_KEY,
      signature: cloudinary.utils.api_sign_request(params, process.env.CLOUDINARY_API_SECRET!),
    },
  };
}
