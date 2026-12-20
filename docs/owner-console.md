# Owner Console — Test Environment

## What this first version does

The Android/web test UI includes a private Owner Console reachable from **Settings → Owner console**. It can:

- Check whether the isolated test API is reachable and explicitly labelled as a test environment.
- Verify the signed-in account against a server-side owner allowlist.
- Open the existing candidate and employer interview test flows.
- Copy a small diagnostic summary that excludes interview answers, tokens, and personal data.
- Count local browser/app error events without uploading their contents.

## Required one-time server configuration

The Worker must have an `ADMIN_EMAILS` secret containing the owner's verified sign-in email address (or a comma-separated allowlist if additional maintainers are explicitly approved).

Set it in the Cloudflare Worker secret store for the **test Worker only**, for example with Wrangler:

```sh
npx wrangler secret put ADMIN_EMAILS
```

Enter the value only in the secure terminal prompt. Do not put it in this repository, the APK, chat, or a client-side environment variable.

The owner endpoint validates the Supabase access token with Supabase Auth and checks the verified identity against that server-side allowlist. The frontend never receives the allowlist.

## Not included yet

This console does not deploy code, dispatch GitHub Actions, change Supabase configuration, inspect or modify candidate records, or roll back a release. Those capabilities require a narrowly scoped server-side GitHub integration, a reviewed release/rollback mechanism, and separate authorization/audit controls. They must not be implemented by embedding a GitHub token or privileged Supabase key in the Android package.

## Release safety

- This branch and Worker are for testing only.
- Do not point the console at production candidate data.
- Do not deploy this Worker change until the test Worker configuration and secrets have been checked.
- The health endpoint reports only a test label and deployment version; it does not claim that Supabase or the AI provider is fully operational.