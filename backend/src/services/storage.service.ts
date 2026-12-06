import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env';
import { getFirebaseStorage, isFirebaseConfigured } from '../config/firebase';
import { AppError } from '../utils/errors';

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_DOC_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

export interface UploadedAsset {
  url: string;
  storagePath: string;
  mimeType: string;
  originalName: string;
}

function sanitizeExt(originalName: string, mimeType: string): string {
  const extFromName = path.extname(originalName).toLowerCase();
  if (['.jpg', '.jpeg', '.png', '.webp', '.pdf'].includes(extFromName)) {
    return extFromName;
  }
  switch (mimeType) {
    case 'image/png':
      return '.png';
    case 'image/webp':
      return '.webp';
    case 'application/pdf':
      return '.pdf';
    default:
      return '.jpg';
  }
}

export class StorageService {
  async uploadFile(
    file: Express.Multer.File,
    folder: string,
    kind: 'image' | 'document'
  ): Promise<UploadedAsset> {
    const allowed = kind === 'image' ? ALLOWED_IMAGE_MIMES : ALLOWED_DOC_MIMES;
    if (!allowed.has(file.mimetype)) {
      throw new AppError(
        400,
        'INVALID_FILE_TYPE',
        kind === 'image'
          ? 'Only JPEG, PNG, and WebP photographs are allowed'
          : 'Only JPEG, PNG, WebP, or PDF documents are allowed'
      );
    }

    const ext = sanitizeExt(file.originalname, file.mimetype);
    const filename = `${Date.now()}-${crypto.randomUUID()}${ext}`;
    const storagePath = `${folder}/${filename}`;

    if (env.STORAGE_DRIVER === 'firebase') {
      if (!isFirebaseConfigured() || !env.FIREBASE_STORAGE_BUCKET) {
        throw new AppError(
          503,
          'STORAGE_NOT_CONFIGURED',
          'Firebase Storage bucket is not configured. Set FIREBASE_STORAGE_BUCKET and credentials, or use STORAGE_DRIVER=local for local development.'
        );
      }
      const bucket = getFirebaseStorage().bucket(env.FIREBASE_STORAGE_BUCKET);
      const blob = bucket.file(storagePath);
      const downloadToken = crypto.randomUUID();

      await blob.save(file.buffer, {
        metadata: {
          contentType: file.mimetype,
          metadata: {
            firebaseStorageDownloadTokens: downloadToken,
          },
        },
        resumable: false,
      });

      const [signedUrl] = await blob.getSignedUrl({
        action: 'read',
        expires: Date.now() + 1000 * 60 * 60 * 24 * 365 * 5, // 5 years signed access
      });

      return {
        url: signedUrl,
        storagePath,
        mimeType: file.mimetype,
        originalName: file.originalname,
      };
    }

    // Explicit local disk fallback ONLY when STORAGE_DRIVER=local is intentionally configured
    const baseDir = path.resolve(env.LOCAL_UPLOAD_DIR);
    const fullTarget = path.join(baseDir, storagePath);
    await fs.mkdir(path.dirname(fullTarget), { recursive: true });
    await fs.writeFile(fullTarget, file.buffer);

    return {
      url: `${env.APP_PUBLIC_BASE_URL.replace(/\/$/, '')}/uploads/${storagePath}`,
      storagePath,
      mimeType: file.mimetype,
      originalName: file.originalname,
    };
  }
}

export const storageService = new StorageService();

