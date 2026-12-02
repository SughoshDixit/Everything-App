# 🚀 Kuchh Bhii v2.2.2 — Live Gemini Cloud AI, Firebase Auth & Product UX Polish

This release bundles live Google Gemini AI directly via GitHub Actions Secrets, includes full Firebase Anonymous Authentication & Production Firestore rules, fixes Android WebView initial routing, and resolves several high-impact athlete UX issues uncovered during our end-to-end Product Manager audit.

---

### 🌟 Key Fixes & Improvements in v2.2.2

#### 1. ✨ Built-In Live Gemini AI & Endpoint Upgrade
* **Out-of-the-Box Cloud AI in GitHub APKs**: Configured `VITE_GEMINI_API_KEY` via encrypted GitHub Actions Secrets during release builds so the downloaded Android APK connects to Google Gemini out of the box (without storing any secrets in source control).
* **Retired Model Fix + Automatic Failover**: Upgraded `GeminiAiService.askAi()` from retired `gemini-1.5-flash` (404) to `gemini-3.5-flash-lite` (HTTP 200) and added automatic failover on transient 503/404 responses.
* **Live Athlete Context**: Gemini Coach now uses the active athlete profile (`Sughosh` / `Shreya`), real streak count, latest pace, and today's logged distance instead of static placeholder values.
* **Accurate Key Status**: Settings Vault & Gemini Coach clearly show when the built-in cloud key is active while supporting optional user overrides.

#### 2. 🔥 Production Firestore Sync & Android Boot Routing
* **Automatic Firebase Anonymous Auth**: Automatically initializes anonymous Firebase sessions in [src/firebase/config.ts](src/firebase/config.ts) so all activities, metrics, and social posts save cleanly under the deployed 540-line [firestore.rules](firestore.rules).
* **Android WebView Landing Fix**: Normalized `/assets/web/index.html` routes in `FigmaApp.tsx` so installing and opening the APK launches straight into the **Today Cockpit** (`/playbook`) instead of falling back to the legacy view.

#### 3. 📊 Real Telemetry & Daily Consistency UX
* **Persistent Hydration & Live Movement Ring**: Morning Stand-Up water intake persists per calendar day in `localStorage`, and the Movement ring reflects actual logged distance today.
* **Google Fit Calendar Date Fix**: Unified ISO (`YYYY-MM-DD`) and locale (`Dec 2, 2026`) date matching via `isSameCalendarDay` so manually logged Push-ups, Badminton, and Football sessions count immediately toward daily Move Minutes and Heart Points.
* **Dynamic Dashboard & Mobile `+ Log` Action**: Replaced static Oct 1 date badges and static weekly totals with live calculations, and restored a crisp `+ Log` quick button in the mobile header alongside `AI`.

#### 4. 🎬 4K Video Studio Full Export Wiring
* **All Logged Workouts in Studio**: Studio now reads live `allWorkouts` (including newly recorded GPS runs & Firestore posts).
* **Backdrop, Scrim & HUD Fidelity**: Uploaded photo backdrops, Glass Scrim %, Google Satellite theme, Route Mesh, and HUD/Quote toggles now render in both the 9:16 live preview canvas and the exported 60FPS Reel video.

---

### 📲 Download & Update
* **Android APK**: Download and install **`KuchhBhii-v2.2.2.apk`** directly from the release assets below.
* **Web Distribution**: Download **`kuchhbhii-web-v2.2.2.zip`** for standalone hosting.
