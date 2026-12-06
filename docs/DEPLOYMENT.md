# GoldLink Production Deployment Guide

## 1. PostgreSQL & Backend (Render or AWS)

1. Provision a managed **PostgreSQL** database (Render PostgreSQL or AWS RDS).
2. Set the following environment variables on your backend service:
   - `NODE_ENV=production`
   - `PORT=4000`
   - `DATABASE_URL=postgresql://...`
   - `CORS_ORIGINS=https://your-admin-domain.vercel.app`
   - `FIREBASE_PROJECT_ID=your-project-id`
   - `FIREBASE_STORAGE_BUCKET=your-project-id.appspot.com`
   - `FIREBASE_SERVICE_ACCOUNT_JSON=<single-line service account JSON>`
   - `STORAGE_DRIVER=firebase`
3. Build & start command (or deploy `backend/Dockerfile`):
   - Build: `npm ci && npx prisma generate && npm run build`
   - Pre-deploy / Start: `npx prisma migrate deploy && npm run prisma:seed && node dist/server.js`
4. Bootstrap the first Super Admin user by setting `SEED_ADMIN_FIREBASE_UID` and `SEED_ADMIN_EMAIL` (matching the Firebase Auth user created in Firebase Console) before running `npm run prisma:seed`.

## 2. Firebase Storage Security Rules

Deploy `firebase/storage.rules`:
```bash
cd firebase
firebase deploy --only storage
```
Verify that `products/**` is only readable when `request.auth.token.role` is `SUPER_ADMIN`/`STAFF` or `request.auth.token.retailerStatus == 'APPROVED'`.

## 3. Admin Dashboard (Vercel)

1. Import the repository into Vercel and set **Root Directory** to `admin-web`.
2. Add environment variables in Vercel:
   - `VITE_API_BASE_URL=https://your-api-domain.onrender.com/api`
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
3. `admin-web/vercel.json` is preconfigured for SPA client-side routing.

## 4. Android Mobile Application (APK / AAB via Expo EAS)

1. For production native Phone OTP & FCM push notifications on Android, add `@react-native-firebase/app` + `@react-native-firebase/auth` + `google-services.json` from Firebase Console and set your Android SHA-1 / SHA-256 signing fingerprints in Firebase Project Settings.
2. Update `mobile-app/.env` with your production `EXPO_PUBLIC_API_BASE_URL` and `EXPO_PUBLIC_FIREBASE_*` keys.
3. Build APK (internal QA) or AAB (Google Play):
   ```bash
   cd mobile-app
   npx eas login
   npx eas build -p android --profile preview      # Builds installable APK
   npx eas build -p android --profile production   # Builds Play Store AAB
   ```

