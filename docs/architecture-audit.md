# Hosting and Android Architecture Audit

Date: 2026-12-18
Branch: architecture/hosting-decoupling
Scope: repository-only audit. No provider dashboards, usage analytics, secrets, or live deployments were accessed.

## Current repository topology

- `public/index.html` is the richer web UI (45,188 bytes at audit time) and includes browser speech recognition support.
- Root `index.html` is a separate older UI (32,163 bytes at audit time). The Android GitHub Actions workflow copies this root file into `www/index.html`.
- `capacitor.config.json` points Capacitor's `server.url` at the Netlify site, so the Android WebView loads remote content instead of the bundled `www` asset.
- `worker.js` is a Cloudflare Worker entry point. It routes `/api/interview` and `/api/employer` and serves static assets through the `ASSETS` binding.
- `wrangler.jsonc` binds the `public/` directory as Worker assets and routes `/api/*` through the Worker first.
- `functions/api/interview.js` and `functions/api/employer.js` are Cloudflare Pages Functions routes. They duplicate much of the Worker API logic.
- `netlify/functions/interview.mjs` and `netlify/functions/employer.mjs` are another copy of the API logic. `netlify.toml` only specifies the functions directory; no repository redirect from `/api/*` to Netlify Functions is present in that file.
- The UI calls same-origin `/api/interview` and `/api/employer`, and uses Supabase JS from jsDelivr. The server-side handlers call Groq and Supabase.
- Supabase stores authentication, interview sessions, skill evidence, and employer needs. Groq is the AI inference provider.

## Important implications

1. Removing the Capacitor `server.url` alone is unsafe: the bundled app would run on its local origin, while the API and Supabase configuration currently depend on same-origin API routes.
2. The repository has at least three server-side implementations for overlapping API responsibilities (Cloudflare Worker, Cloudflare Pages Functions, Netlify Functions). Their prompts and behavior are not identical; selecting one canonical implementation must be deliberate.
3. The Android workflow currently packages the stale root `index.html`, not `public/index.html`. This is an independently verifiable build-pipeline defect.
4. The repository alone cannot prove which Cloudflare deployment is live, whether Netlify is the active public web host, or the actual quota/usage/cost on either provider. Those require provider dashboards or deployment records.
5. Moving the UI into the APK reduces static-site delivery and bandwidth dependence on a web host for Android users. It does not remove API requests, AI inference costs, Supabase traffic, or the need for an internet-facing backend.
6. Do not put Groq keys or privileged Supabase keys in the APK. Client binaries can be inspected. Keep provider secrets server-side.

## Recommended target topology

- One shared web UI source, built into the Android package and hosted separately for browser users.
- One canonical API implementation, deployed to a single backend origin and used by Android and web.
- Keep Supabase as the system of record initially; assess its actual usage and cost before any database migration.
- Keep Groq behind the API; compare model/token costs and provider options separately.
- Make the API base URL explicit in app configuration instead of relying on implicit same-origin paths.
- Add native Android speech capture only after confirming the chosen Capacitor speech plugin and Android permission flow; browser SpeechRecognition is not a reliable substitute in every Android WebView.

## Safe implementation sequence

1. Identify the actually active production host and API endpoint using provider dashboards.
2. Select and document one canonical API implementation after diffing Worker, Pages Functions, and Netlify Functions.
3. Make the UI source canonical and add a repeatable build that produces the same web assets for Android and web.
4. Add explicit API-origin configuration and tests before removing the remote Capacitor URL.
5. Build and test an Android APK against the existing backend without changing production routing.
6. Only after successful tests, move web traffic and disable duplicate/unused hosting functions.
7. Review provider usage and costs after traffic is moved; do not delete provider resources until logs and data retention have been checked.

## User action needed later

Please do not share API keys or passwords in chat. When the implementation reaches provider cutover, the owner may need to open the Netlify and Cloudflare dashboards and provide non-secret facts such as the production domain, which project is deployed, current plan/usage screenshots, and whether the Worker or Pages project receives production traffic. Secret values should be entered only in the provider's own environment-variable settings.


## Build verification update

- The Android workflow completed successfully on the architecture branch after the workflow was changed to copy all of `public/` into `www/`.
- The resulting APK artifact was downloaded and inspected. It contains `assets/public/index.html` at 45,188 bytes, confirming the newer UI is bundled.
- The APK's embedded `assets/capacitor.config.json` still contains the Netlify `server.url`. Therefore this APK still loads the remote Netlify site at runtime; the bundled UI is currently a fallback and the Android app is not yet independent of Netlify.
- Do not remove `server.url` until an explicit stable API origin is identified and the UI's API calls and Supabase configuration are updated to use it. The current UI fetches `/api/interview` to obtain Supabase public configuration and posts to same-origin `/api/interview` and `/api/employer`.
- No native Android speech plugin is currently configured. The current microphone controls use browser `SpeechRecognition` / `webkitSpeechRecognition`; the APK build success does not establish that speech recognition works inside Android WebView.
- This is a successful packaging/build check, not an end-to-end device test. No production deployment or main-branch change was made.
