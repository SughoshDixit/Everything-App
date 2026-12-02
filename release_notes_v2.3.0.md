# Kuchh Bhii v2.3.0 — Unified AI Coach, Live Telemetry & Signed Android Build

## What's New
- **Unified Multi-Turn Gemini Coach**: Merged the 1-hour persistent conversational coach and power-tuning drawer into one cohesive Gemini Coach experience accessible from every screen, complete with preset quick-prompts, model switching, sampling controls, audio TTS playback, and JSON payload inspection.
- **Real Data-Driven Performance & Weekly Momentum Charts**: Replaced static sample numbers with live Mon-Sun volume aggregation from your GPS & Strava logs (highlighting today's weekday dynamically), real featured workout deep-dives, all-time milestone stats, and direct quick links between Performance Hub, Google Fit Hub (1,456d), and 4K Route Studio.
- **Faster Cold-Start Bundle Splitting**: Moved the 1.51 MB Strava GPS dataset and 332 KB Google Fit archive into asynchronous on-demand chunks with dedicated vendor bundles (`firebase-vendor`, `charts-vendor`, `maps-vendor`, `react-vendor`).
- **Properly Signed Android Release APK & Gemini Proxy Hook**: Added dedicated Android release keystore signing in CI (`assembleRelease`) for seamless future app updates without reinstalling, plus optional `VITE_GEMINI_PROXY_URL` client routing alongside the documented `functions/geminiProxy.ts` Cloud Function blueprint.
