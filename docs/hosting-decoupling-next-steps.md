# Hosting Decoupling — Verified Findings and Next Steps

Date: 2026-12-18
Branch: architecture/hosting-decoupling

## Verified in this branch

- GitHub Actions run 50268491168 ("Package the canonical public UI in Android builds") completed with conclusion `success`.
- The run produced the `Job-Talent-Discovery-APK` artifact (artifact ID 17214200811; about 3.71 MB).
- The Android workflow now copies `public/.` into `www/`, so the current build packages the canonical public UI rather than the older root `index.html`.
- The current `capacitor.config.json` still sets `server.url` to the Netlify site. This means the APK still loads its remote UI from Netlify at runtime.
- The UI obtains Supabase public configuration with `GET /api/interview`, and posts interview/employer messages to same-origin `/api/interview` and `/api/employer`.
- The Worker source has handlers for both API paths and serves static files from the Wrangler `ASSETS` binding. The production Workers hostname was shown by the owner as `job-talent-discovery.yaserg271.workers.dev`.
- The repository contains overlapping API implementations in `worker.js`, Cloudflare Pages Functions, and Netlify Functions. They must be compared before choosing the single canonical backend.

## Clarification: Cloudflare Free Observability limit

The dashboard message describes a 0.5 GB/day allowance for Observability data. When exhausted, new observability events are no longer stored until 00:00 UTC. This is a logging/telemetry retention limit; the message alone does not establish that Worker requests stop, deployments are blocked, or project settings cannot be saved. Do not upgrade solely because this message appears. Confirm actual Worker request/error metrics and deployment status separately.

## Migration safety rules

1. Keep the production branch and live routes unchanged during preparation.
2. Do not remove Capacitor `server.url` until the app has an explicit backend API origin and its local-origin requests are tested.
3. Do not place Groq secrets or privileged Supabase credentials in the APK. Keep them in server-side environment variables.
4. Keep Supabase as the system of record for now; do not migrate data until actual usage and costs justify it.
5. Reduce unnecessary logs and retain only actionable errors/operational events, without logging access tokens, personal data, or interview content.
6. Select one canonical API implementation only after a behavior-level comparison of Worker, Pages Functions, and Netlify Functions.
7. Test the APK against the existing backend before changing production routing or disabling any hosting service.

## Remaining verification

- Confirm which Cloudflare deployment is the latest successful production deployment and whether its Worker has the required `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `GROQ_API_KEY` bindings configured. Never request or expose the values themselves.
- Compare all three backend implementations, including prompts, auth checks, validation, persistence, and error behavior.
- Add a configurable API base URL shared by web and Android builds, then run endpoint and Android WebView tests.
- Review actual Netlify and Cloudflare usage dashboards before estimating savings or removing services.

## Current conclusion

The APK packaging pipeline is now corrected and a successful APK artifact exists on the experimental branch. The application is not yet independent of Netlify at runtime, and the production backend cutover is not yet safe to perform. No production deployment, main-branch change, or paid-plan upgrade has been made.


## Backend comparison — first-pass structural check

- The Pages Functions and Netlify interview handlers are close copies: 17,817 vs 17,748 characters. Both use the same Groq model, Supabase auth flow, 30-message history window, 150 KB request-length check, and evidence-assessment persistence.
- The employer handlers are also close copies: 7,062 vs 6,993 characters. Both use the same Groq model, Supabase auth, and employer-brief persistence.
- The main differences begin with the platform-specific handler wrappers. A first-pass structural check does not establish byte-for-byte or behavior-level equivalence.
- The Worker file contains its own embedded interview and employer handlers. It uses the same model and core data services, but still needs a line-level behavior comparison against both other implementations before one is selected as canonical.
- None of the inspected handlers contains an obvious application-level rate limiter or CORS policy. This is not a complete security audit; edge/provider controls and Supabase policies must also be reviewed.


## Android local-UI/API-origin experiment

Branch: `architecture/android-local-ui-api-origin`

- The Capacitor `server.url` setting has been removed in this experimental branch, so the Android WebView is configured to load the bundled `www/` assets.
- The public UI now calls the explicit API origin `https://job-talent-discovery.yasirg271.workers.dev` for interview configuration, candidate interview messages, and employer messages.
- The Worker now handles API OPTIONS preflight and adds CORS headers only for a short allowlist: Android localhost origins, the known Netlify site, and the Worker origin. It does not use wildcard CORS.
- A Node validation script checks inline UI JavaScript syntax, confirms the Android config has no remote `server.url`, and tests allowed/blocked CORS preflight behavior.
- The Android workflow runs this validation before building the APK.

Important: this is still an experiment. The Worker changes have not been deployed. The API hostname was identified from the owner's Cloudflare dashboard, but the presence and correctness of the required server-side environment variables have not been verified. The Android build can therefore prove packaging and local UI startup configuration, but not yet end-to-end AI/API operation. Do not distribute this APK as a working production replacement until the Worker update is safely deployed and a real Android device test passes.
