import fs from 'node:fs';
import path from 'node:path';
import admin from 'firebase-admin';
import { env } from './env';

let firebaseApp: admin.app.App | null = null;

export function getFirebaseApp(): admin.app.App {
  if (firebaseApp) {
    return firebaseApp;
  }
  if (admin.apps.length > 0 && admin.apps[0]) {
    firebaseApp = admin.apps[0];
    return firebaseApp;
  }

  let credential: admin.credential.Credential | undefined;

  if (env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    const serviceAccount = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
    credential = admin.credential.cert(serviceAccount);
  } else if (env.FIREBASE_SERVICE_ACCOUNT_PATH) {
    const resolvedPath = path.resolve(env.FIREBASE_SERVICE_ACCOUNT_PATH);
    if (fs.existsSync(resolvedPath)) {
      const raw = fs.readFileSync(resolvedPath, 'utf-8');
      credential = admin.credential.cert(JSON.parse(raw));
    }
  }

  const options: admin.AppOptions = {};
  if (credential) {
    options.credential = credential;
  }
  if (env.FIREBASE_PROJECT_ID) {
    options.projectId = env.FIREBASE_PROJECT_ID;
  }
  if (env.FIREBASE_STORAGE_BUCKET) {
    options.storageBucket = env.FIREBASE_STORAGE_BUCKET;
  }

  firebaseApp = admin.initializeApp(options);
  return firebaseApp;
}

export function isFirebaseConfigured(): boolean {
  if (process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    return true;
  }
  if (env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    return true;
  }
  if (env.FIREBASE_SERVICE_ACCOUNT_PATH && fs.existsSync(path.resolve(env.FIREBASE_SERVICE_ACCOUNT_PATH))) {
    return true;
  }
  return Boolean(process.env.GOOGLE_APPLICATION_CREDENTIALS);
}

export function getFirebaseAuth(): admin.auth.Auth {
  return getFirebaseApp().auth();
}

export function getFirebaseMessaging(): admin.messaging.Messaging {
  return getFirebaseApp().messaging();
}

export function getFirebaseStorage(): admin.storage.Storage {
  return getFirebaseApp().storage();
}

export async function syncFirebaseUserClaims(
  firebaseUid: string,
  claims: {
    role: string;
    retailerStatus?: string;
    canManageProducts?: boolean;
    isActive?: boolean;
  }
): Promise<void> {
  if (!isFirebaseConfigured()) {
    return;
  }
  try {
    await getFirebaseAuth().setCustomUserClaims(firebaseUid, claims);
    if (claims.isActive === false) {
      await getFirebaseAuth().revokeRefreshTokens(firebaseUid);
    }
  } catch (error) {
    console.warn(`Unable to sync Firebase custom claims for ${firebaseUid}:`, error);
  }
}

