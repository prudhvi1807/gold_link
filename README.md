# GoldLink – Private Gold Jewellery Wholesale Management Platform (Local Demo Mode)

GoldLink is a self-contained local demo of a private B2B gold jewellery wholesale platform connecting a gold jewellery wholesaler, operations staff, and verified retail jewellery shops.

It runs **100% locally** with **zero external dependencies** (no PostgreSQL, no Prisma, no Firebase, no `.env` files, and no external APIs required):
- **Web Application (`admin-web/`)**: Uses browser `localStorage` for structured state (accounts, retailers, approval status, products, orders, notifications, audit logs, and user preferences) and **IndexedDB** (`goldlink_media_db`) for uploaded product photographs, shop photos, and verification documents.
- **Mobile Application (`mobile-app/`)**: Uses `@react-native-async-storage/async-storage` for structured state and `expo-file-system` for storing uploaded images and verification documents on local device storage.

## Predefined Demo Accounts

| Role | Email | Password |
| --- | --- | --- |
| **Admin / Wholesaler** | `admin@goldlink.demo` | `Admin123` |
| **Verified Retailer** | `retailer@goldlink.demo` | `Retailer123` |
| **Operations Staff** | `staff@goldlink.demo` | `Staff123` |

## Exact Commands to Run

### 1. Run Web App (Admin, Staff & Retailer Portals)
```powershell
npm --prefix admin-web install
npm --prefix admin-web run dev
```
Open: **http://localhost:5173/**

### 2. Run Mobile App (Expo / Android)
```powershell
npm --prefix mobile-app install
npm --prefix mobile-app start
```

### 3. Verify Tests & Builds
```powershell
npm --prefix admin-web test
npm --prefix admin-web run build
npm --prefix mobile-app run typecheck
```
