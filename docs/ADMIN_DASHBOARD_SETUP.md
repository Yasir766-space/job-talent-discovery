# Admin registration dashboard setup

The private dashboard is served by the Cloudflare Worker at `/api/admin/stats`.
It does not expose account records or personal details to the browser.

## Required Cloudflare Worker secrets

In the Cloudflare dashboard, open the `job-talent-discovery` Worker, then Settings → Variables and Secrets. Add these as **encrypted secrets**:

- `SUPABASE_SERVICE_ROLE_KEY`: the Supabase project's service-role key. Copy it from Supabase Project Settings → API Keys. Never place it in the website, Android app, GitHub source, or a public environment variable.
- `ADMIN_EMAIL`: the exact email address of the Google account that should administer this project (case-insensitive comparison).

The Worker already uses `SUPABASE_URL` and `SUPABASE_ANON_KEY`; keep those existing settings.

## Admin sign-in

Open the app and choose **Admin login**. Sign in with Google using the email configured in `ADMIN_EMAIL`. After returning to the app, the button changes to **Admin dashboard**.

Only a non-anonymous Supabase account whose verified user record email matches `ADMIN_EMAIL` is authorized. All other accounts receive a 403 response. Statistics are read server-side with the service-role key and returned as aggregate numbers only.

## Statistics shown

- Registered (non-anonymous) accounts, total
- New registrations today (UTC)
- New registrations in the last 7 days
- Anonymous test accounts
- Distinct users with interview sessions
- Distinct users with employer hiring requests

The last two figures count users with activity in those tables; they are not role labels. The app does not yet have a formal candidate/employer account-role field.

No SQL migration is required for this dashboard. It reads the existing Supabase Auth users, `interview_sessions`, and `employer_needs` tables.

## Deployment

Deploy the Worker code from the `feature/admin-signup-dashboard` branch after adding the two secrets. Do not copy the service-role key into any frontend build variables.
