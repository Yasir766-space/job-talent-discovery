# Test rollout checklist — 20 December 2026

## Verified in the isolated test environment

- Supabase project: `jtd-test` (`exgfcxsqkfwtjeyhgkos`, region `eu-west-1`).
- `candidate_answer_assessments` exists with per-turn uniqueness, score/dimension bounds, and a foreign key to the candidate's interview session and Auth user.
- Row-level security is enabled. Read/insert/update policies scope rows to `auth.uid() = user_id`.
- Direct `anon` table access is revoked. Authenticated candidate sessions (including Supabase anonymous-auth sessions, which use the authenticated database role) can access only their own rows.
- The public RPC execute privilege was revoked from `rls_auto_enable()`; PostgreSQL event triggers still invoke their handler internally.
- The primary Supabase project was not changed.

## Android OAuth callback

The Android app now uses the custom callback:

`com.jobtalentdiscovery.app://login-callback/`

The app bundle registers this scheme and host, opens the OAuth provider in the Capacitor Browser, receives the deep link, and exchanges the PKCE code (or returned session tokens). Google is linked to the existing anonymous candidate account with `auth.linkIdentity`, preserving the existing user ID and interview ownership.

**One dashboard setting still requires confirmation:** in the TEST Supabase project's Authentication → URL Configuration → Additional Redirect URLs, add the exact callback above (or the matching scheme wildcard `com.jobtalentdiscovery.app://**`). The Google OAuth provider must also be enabled for the TEST project. The Google Cloud OAuth client's authorized redirect URI remains the Supabase callback URL shown by the Google provider settings; it is not the Android custom scheme.

## Validation boundary

GitHub Actions validates the bundled UI JavaScript, Worker syntax, Android deep-link configuration and architecture assertions, then builds the APK. These checks do not replace a real Android-device test of Google account linking or a live candidate interview. Do not promote this test configuration or database migration to production without a separate review.
