# Job Talent Discovery — Test Architecture

## Single source of interview decisions

The canonical candidate and employer API runs in **Cloudflare Workers**:

- Entry point: `worker.js`
- Structured interview state, AI provider gateway, scoring and request-budget modules: `src/`
- Canonical browser UI: `public/index.html`
- Worker configuration: `wrangler.jsonc`
- Test deployment workflow: `.github/workflows/deploy-test-worker.yml`

The Worker is the only runtime allowed to decide the next interview action or question. The candidate and employer endpoints are both routed through this Worker. Do not add a second implementation in Netlify Functions or Cloudflare Pages Functions.

GitHub is the source-control, review, test and deployment-orchestration layer. GitHub Actions deploys the isolated Test Worker to Cloudflare; GitHub Actions does not make interview decisions.

## Service responsibilities

- **Cloudflare Worker:** API, orchestration, validation, AI gateway, CORS, and static web asset delivery.
- **Supabase:** authentication and persistent application records, including interview sessions and assessment evidence. It is not an AI decision engine.
- **AI provider:** model inference only. Provider selection is centralized in `src/ai-provider.mjs`; provider secrets remain in Cloudflare Worker secrets and never enter browser or Android code.
- **GitHub:** canonical source, pull requests, regression tests, and controlled Test Worker deployment.
- **Android:** packages the same `public/` UI locally and calls the explicit Worker API origin. It does not load a remote Netlify site.

## Test environment

- Worker name: `job-talent-discovery-admin-test`
- API origin: `https://job-talent-discovery-admin-test.yaserg271.workers.dev`
- Supabase test project: configured through server-side Worker environment.
- AI provider: selected server-side through `AI_PROVIDER` and provider-specific secrets.

The browser UI and Android package must use the same canonical UI source and the same explicit Test Worker API origin. The Android Capacitor config must not contain `server.url`.

## Deployment rules

1. Only `.github/workflows/deploy-test-worker.yml` deploys the canonical Test Worker from `test/android-cloudflare-no-netlify-clean`.
2. The workflow must use Test-scoped Cloudflare credentials and verify the live Worker health endpoint after deployment.
3. Changes under `worker.js`, `src/`, `public/`, relevant scripts, or Wrangler configuration must trigger the Test deployment workflow.
4. Production/Main is a separate environment. Never use Production credentials or deploy from this Test workflow.
5. Do not restore duplicate API handlers or alternate workflows that deploy another branch to the same Test Worker.

## Verification

Run:

```bash
npm install
node scripts/validate-architecture.mjs
npm run test:ai
node --input-type=module --check < worker.js
npx wrangler deploy --dry-run --config wrangler.jsonc
```

A successful build or health check does not prove that the configured AI provider has quota available. Perform a real sample interview only after confirming the provider is configured and funded.

## Security

- Never expose Supabase secret/service-role credentials or AI provider keys in the UI, APK, Git history, or diagnostics.
- Keep owner authorization and privileged assessment writes server-side.
- Preserve Supabase Row Level Security and ownership checks.
- Do not log access tokens or private interview content.

## Netlify status

Netlify is not part of this Test architecture. There is no Netlify build configuration, Netlify Function, Netlify API route, or Android remote Netlify URL in this branch. The Netlify project-to-GitHub connection and any custom-domain/DNS configuration are provider-dashboard settings and must be disconnected separately; repository changes alone cannot revoke those external connections.
