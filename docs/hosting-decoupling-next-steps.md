# JTD Hosting and Runtime Architecture Audit

Status: canonical Test architecture consolidated in this branch.
Branch: `test/android-cloudflare-no-netlify-clean`
Scope: repository configuration and source code. No Production deployment or provider-dashboard disconnection was performed.

## Canonical runtime

- `worker.js` is the only API runtime entry point.
- `wrangler.jsonc` names the isolated Test Worker `job-talent-discovery-admin-test`, serves static assets from `public/`, and routes `/api/*` through the Worker first.
- Candidate `/api/interview` and employer `/api/employer` requests are handled by this Worker.
- `src/` contains shared server-side modules for AI provider configuration, structured interview state, request budgeting, scoring, candidate intent and assessment authorization.
- `public/index.html` is the canonical UI. It uses an explicit Cloudflare Worker API origin.
- Android packages the contents of `public/` into its local `www/` directory. `capacitor.config.json` has no remote `server.url`.
- Supabase remains the system of record for authentication, interview sessions and assessment data.
- The model provider is an inference dependency only. Provider selection is centralized in `src/ai-provider.mjs`; keys remain server-side.

## Duplicate paths removed from this Test branch

- Netlify configuration and Netlify Functions.
- Cloudflare Pages Functions under `functions/api/`.
- An alternate `deploy-worker.yml` workflow that could deploy another branch to the same Worker.
- The Inferaft-specific alternate deployment workflow that could also deploy another branch to the same Test Worker.

The canonical deployment workflow is `.github/workflows/deploy-test-worker.yml`. It is restricted to this Test branch and uses Test-scoped Cloudflare credentials. It now watches the Worker, shared server modules, canonical UI, relevant build scripts and dependency manifests.

## Responsibility boundaries

| Component | Sole responsibility |
|---|---|
| Cloudflare Worker | API execution and the authoritative interview/employer orchestration decision |
| `src/` modules | Reusable domain rules, state, provider adapter, scoring and validation called by the Worker |
| Supabase | Authentication and durable application data |
| AI provider | Model inference; it does not own application state or independently advance the interview |
| GitHub | Source control, review, regression checks and controlled deployment |
| Android | Local UI shell using the same Worker API |
| Netlify | Not used by this branch |

## Required verification

The architecture validator checks that Netlify runtime files, Pages Functions, and alternate Test deployment workflows are absent. It also checks that the Worker is the configured entry point and owns both candidate and employer API routes.

Run the architecture validator, AI regression suite, Worker syntax check and Wrangler dry-run before deployment. After deployment, verify the live Test Worker health endpoint. A health check confirms configuration, not AI-provider quota or end-to-end interview quality.

## External actions not possible through repository changes alone

This audit does not claim that the Netlify site has been deleted, that its GitHub repository connection has been revoked, or that custom domains/DNS have been changed. Those are external provider-dashboard operations. They must be disconnected after confirming no live Production route or domain still depends on them.

Production branch, Production Worker, Production Supabase project and DNS were not changed.
