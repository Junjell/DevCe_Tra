# Personal GPS Tracker — Vercel + Node.js + Neon Postgres + Flutter

A consent-based personal location-sharing starter for devices you own or whose users explicitly agree to share. Each phone must sign in and manually enable sharing. The phone UI provides a switch to stop sharing.

## Architecture

- **Vercel:** static web dashboard (`public/`) and Node.js API functions (`api/`).
- **Neon Postgres:** hosted database connected through `DATABASE_URL`.
- **Flutter:** Android/iOS client (`mobile/`) using the `location` package.
- **Map:** Leaflet + OpenStreetMap tiles.

The API uses the following routes:

| Method | Route | Purpose |
|---|---|---|
| POST | `/api/register` | Create account |
| POST | `/api/login` | Sign in and receive bearer token |
| POST | `/api/device-register` | Register a phone |
| POST | `/api/sharing` | Enable/disable sharing for a phone |
| POST | `/api/location-update` | Upload one GPS reading |
| GET | `/api/devices` | List your devices and latest locations |
| GET | `/api/history?device_uuid=...&limit=100` | Read a device's location history |

## 1. Create the Neon Postgres database through Vercel

1. Sign in to [Vercel](https://vercel.com/).
2. Open **Storage / Marketplace** and find the **Neon** Postgres integration: <https://vercel.com/marketplace/neon>.
3. Install it and create a new database/project. Follow the prompts to connect it to your Vercel project. If you create the database before importing the code, connect it to the project after import.
4. In the Neon SQL Editor, run the complete contents of `database/schema.sql` once. This creates the tables and indexes.
5. In the Vercel project, open **Settings → Environment Variables** and confirm that `DATABASE_URL` exists for the environment you are deploying (Production, and Preview/Development if needed). Marketplace integration normally adds this variable automatically. Do not paste database credentials into source code or Flutter.

Neon is a PostgreSQL provider available through Vercel Marketplace. Vercel's former Vercel Postgres product is no longer offered for new databases; use a Marketplace Postgres integration.

## 2. Deploy this project to Vercel

1. Extract this ZIP.
2. Put the project folder in a Git repository and push it to GitHub. Do not commit `.env` files or database credentials.
3. In Vercel, choose **Add New → Project**, import the GitHub repository, and select **Other** as the framework preset if asked.
4. Set the **Root Directory** to the folder containing `package.json`, `vercel.json`, `api/`, and `public/` (the project root).
5. Leave the build command empty; this is a static dashboard plus Vercel Node.js functions. Vercel installs the dependency from `package.json`.
6. Deploy. After adding or changing `DATABASE_URL`, redeploy so the function receives the environment variable.
7. Open the deployment URL. The dashboard should load. API endpoints are under `/api/`.

If using the Vercel CLI instead, install Node.js 22 and run from the project root:

```bash
npm install
npm install -g vercel
vercel
```

Follow the prompts, add the Neon integration/environment variable, then deploy to production:

```bash
vercel --prod
```

## 3. Configure Flutter for the deployed API

1. Open `mobile/` in your Flutter project, or create a native Flutter project first using `flutter create --platforms=android,ios personal_gps_tracker_app` and copy this starter's `mobile/lib/` and `mobile/pubspec.yaml` into it.
2. Edit `mobile/lib/config.dart` and replace the placeholder with your actual Vercel API base URL. Example:

```dart
class AppConfig {
  static const String apiBaseUrl = 'https://YOUR-PROJECT.vercel.app/api';
}
```

Do not add a trailing slash. Do not put database credentials in this file.

3. From the Flutter project root run:

```bash
flutter pub get
flutter doctor
flutter devices
flutter run
```

For Android, enable Developer Options and USB debugging, connect your phone, and accept the debugging prompt. For iOS builds/signing, a Mac with Xcode is required.

## 4. Android background location setup

The app uses the `location` Flutter plugin's background mode. Review `mobile/android/README_ANDROID.txt` and the plugin's current Android setup instructions. In particular:

- Request foreground location permission first.
- Android 10+ has a separate background location permission flow; Android 11+ may require the user to open app settings and select **Allow all the time**.
- Android 13+ may ask for notification permission.
- Keep the foreground-service notification visible while sharing is enabled.
- Start sharing from the visible app. Android battery restrictions may still delay or stop updates.

Background tracking is not guaranteed after the user force-stops the app, force-quits it, revokes permissions, or the operating system terminates it. iOS also controls and may defer background location updates. Do not promise second-by-second tracking.

## 5. Test the API before testing the phone

Replace `YOUR-PROJECT` with your Vercel project host. Use Postman or curl. Keep your bearer token private.

### Register an account

```bash
curl -X POST https://YOUR-PROJECT.vercel.app/api/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"MySecurePassword123!"}'
```

### Sign in

```bash
curl -X POST https://YOUR-PROJECT.vercel.app/api/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"MySecurePassword123!"}'
```

Copy the returned `token` and use it in the next requests as `Authorization: Bearer YOUR_TOKEN`.

### Register a test device

```bash
curl -X POST https://YOUR-PROJECT.vercel.app/api/device-register \
  -H "Content-Type: application/json" -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{"device_uuid":"android-test-001","device_name":"My Android Phone","platform":"android"}'
```

### Enable sharing

```bash
curl -X POST https://YOUR-PROJECT.vercel.app/api/sharing \
  -H "Content-Type: application/json" -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{"device_uuid":"android-test-001","enabled":true}'
```

### Upload a sample location

This is sample test data, not a real location:

```bash
curl -X POST https://YOUR-PROJECT.vercel.app/api/location-update \
  -H "Content-Type: application/json" -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{"device_uuid":"android-test-001","latitude":14.5,"longitude":121.0,"accuracy":10,"recorded_at":"2026-12-05T07:00:00Z"}'
```

### List devices

```bash
curl https://YOUR-PROJECT.vercel.app/api/devices \
  -H "Authorization: Bearer YOUR_TOKEN"
```

After this, sign in to the web dashboard using the same account. A marker should appear for the sample location.

## 6. Important security and operational notes

- This is a development starter, not a security-audited production system. Add rate limiting, account recovery, token revocation/session management, monitoring, retention/deletion controls, and a privacy notice before broader use.
- Tokens are random bearer secrets; the database stores SHA-256 hashes, not the raw tokens. Passwords are hashed with Node.js `scrypt`.
- The dashboard currently stores its bearer token in browser `localStorage`. Protect the dashboard against XSS and consider a hardened cookie-based session design before production.
- The API checks that a device belongs to the signed-in account and that sharing is enabled before accepting a location.
- Location history is sensitive. Limit access to your own account, use HTTPS, and delete data you no longer need.
- The API allows cross-origin requests because the Flutter mobile app calls it directly. Authentication is bearer-token based; do not add permissive cookie authentication to this CORS setup.
- The OpenStreetMap standard tile service has a usage policy. For sustained traffic, select a tile provider appropriate for your usage and follow its terms.

## 7. Troubleshooting

- **500 / DATABASE_URL is not configured:** add/connect Neon and confirm the variable is set for the active Vercel environment, then redeploy.
- **relation does not exist:** run `database/schema.sql` in the Neon SQL Editor.
- **401:** sign in again and use the returned bearer token.
- **403 when uploading:** confirm the device is registered to the same account and sharing is enabled.
- **No marker:** confirm `/api/devices` returns a location, then refresh the dashboard.
- **Flutter cannot connect:** check `apiBaseUrl`, ensure it uses `https://`, and verify the Vercel deployment is successful.
