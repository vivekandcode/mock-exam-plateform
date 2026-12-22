import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';
import { HttpError } from './httpError.js';

let configured = false;

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    env.CLOUDINARY_CLOUD_NAME.trim() &&
      env.CLOUDINARY_API_KEY.trim() &&
      env.CLOUDINARY_API_SECRET.trim()
  );
}

function ensureConfigured(): void {
  if (!isCloudinaryConfigured()) {
    throw new HttpError(
      500,
      'Cloudinary is not configured. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in apps/backend/.env.'
    );
  }
  if (!configured) {
    cloudinary.config({
      cloud_name: env.CLOUDINARY_CLOUD_NAME.trim(),
      api_key: env.CLOUDINARY_API_KEY.trim(),
      api_secret: env.CLOUDINARY_API_SECRET.trim(),
      secure: true,
    });
    configured = true;
  }
}

export async function uploadImageToCloudinary(
  source: string | Buffer,
  subFolder = 'questions'
): Promise<{ url: string; publicId: string }> {
  ensureConfigured();

  const folder = `${env.CLOUDINARY_FOLDER.trim() || 'mock-exam-platform'}/${subFolder}`;

  if (typeof source === 'string') {
    if (/^https?:\/\//i.test(source)) {
      return { url: source, publicId: '' };
    }
    const result = await cloudinary.uploader.upload(source, {
      folder,
      resource_type: 'image',
    });
    return {
      url: result.secure_url,
      publicId: result.public_id,
    };
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: 'image' },
      (error, result) => {
        if (error || !result) {
          reject(error ?? new Error('Cloudinary upload failed'));
          return;
        }
        resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      }
    );
    stream.end(source);
  });
}

/**
 * Resolves an image URL field for bulk imports:
 * - Already an http(s) URL -> keep as-is
 * - Data URL + Cloudinary configured -> upload and return secure_url
 * - Data URL + Cloudinary not configured -> fall back to storing the data URL
 */
export async function resolveImageForStorage(
  value: string | null | undefined,
  subFolder = 'questions'
): Promise<string | null> {
  if (!value || !value.trim()) return null;
  const trimmed = value.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('data:image/') && isCloudinaryConfigured()) {
    const { url } = await uploadImageToCloudinary(trimmed, subFolder);
    return url;
  }
  return trimmed;
}

export function extractCloudinaryPublicId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (!parsed.hostname.endsWith('cloudinary.com')) return null;
    const match = parsed.pathname.match(/\/upload\/(?:v\d+\/)?(.+)\.[^.\/]+$/);
    return match?.[1] ? decodeURIComponent(match[1]) : null;
  } catch {
    return null;
  }
}

export async function deleteCloudinaryImages(
  urls: Array<string | null | undefined>
): Promise<number> {
  if (!isCloudinaryConfigured()) return 0;

  const publicIds = Array.from(
    new Set(
      urls
        .filter((u): u is string => typeof u === 'string' && u.length > 0)
        .map((u) => extractCloudinaryPublicId(u))
        .filter((id): id is string => Boolean(id))
    )
  );

  if (publicIds.length === 0) return 0;

  ensureConfigured();

  let deletedCount = 0;
  for (const publicId of publicIds) {
    try {
      const result = await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
      if (result.result === 'ok' || result.result === 'not found') {
        deletedCount++;
      }
    } catch (error) {
      console.error(`Failed to delete Cloudinary image (${publicId}):`, error);
    }
  }

  return deletedCount;
}

