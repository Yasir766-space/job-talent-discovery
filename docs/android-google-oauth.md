# Android Google account linking — test build

The Android app must return from Google to the app's custom deep link, never to `localhost`.

## Required Supabase configuration

In the **test Supabase project**:

1. Enable Google under Authentication → Providers and configure its Google Client ID and Client Secret.
2. In Authentication → URL Configuration → Redirect URLs, add exactly:
   `com.jobtalentdiscovery.app://login-callback/`
3. Ensure manual identity linking is enabled if the project exposes that Auth setting. The app uses Supabase `linkIdentity` so an anonymous interview account is linked to Google without replacing the user ID and losing its saved interview.

In Google Cloud Console, the OAuth client's authorised redirect URI must be the Supabase callback URL for this project:

`https://<TEST-SUPABASE-PROJECT-REF>.supabase.co/auth/v1/callback`

Do **not** put the app's custom URI in Google's authorised redirect URI list; Google returns to Supabase, and Supabase then returns to the app deep link.

## Android implementation

- The app bundles `native-bridge.js` and uses Capacitor App + Browser plugins.
- Android registers `com.jobtalentdiscovery.app://login-callback/`.
- If the native bridge is missing, the UI now stops and reports the problem rather than falling back to a localhost redirect.

## Verification

Test only with the APK built from the test branch. Start an anonymous candidate interview, connect Google, and verify that the same interview remains visible after the app returns. A successful Google page alone is not sufficient; the final callback and session must complete.

The Supabase dashboard settings cannot be changed by this repository build and must be checked in the test project before the flow can succeed.
