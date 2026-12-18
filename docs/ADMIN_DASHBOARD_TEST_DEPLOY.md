# Admin dashboard test Worker setup

This is an isolated Cloudflare Worker. It uses the separate name
`job-talent-discovery-admin-test` and does not replace the production Worker
`job-talent-discovery`.

## 1. GitHub Actions credentials

The repository must have these GitHub Actions secrets (they may already exist
for the production deploy workflow):

- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

## 2. Add secrets to the TEST Worker

After the first test deployment, open the new Worker in Cloudflare Dashboard:
Workers & Pages -> job-talent-discovery-admin-test -> Settings -> Variables
and Secrets.

Add the following values to this test Worker only:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `GROQ_API_KEY` (needed for interview chat)
- `SUPABASE_SERVICE_ROLE_KEY` (encrypted secret; required for admin statistics)
- `ADMIN_EMAIL` = the administrator's verified Google sign-in email

Copy values directly from the existing secure dashboards. Never commit secrets
to GitHub or put them in chat. The production Worker secrets are not
automatically copied to the test Worker.

## 3. Deploy

In GitHub, open Actions -> Deploy Admin Test Worker -> Run workflow.
This workflow uses `wrangler.admin-test.jsonc` and deploys only the test Worker.

The expected test endpoint is:
`https://job-talent-discovery-admin-test.<your-workers.dev-subdomain>.workers.dev/api/admin/stats`

Cloudflare assigns the workers.dev subdomain for the account. Confirm the
actual URL in the Worker overview before configuring the test frontend.

## Safety

Do not run the existing "Deploy Cloudflare Worker" workflow for this test:
that workflow deploys the production Worker. Do not merge the draft PR until
the isolated test has been verified.
