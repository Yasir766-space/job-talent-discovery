# Web-only Model Lab (test environment)

Model Lab is exposed only in the browser Owner Console. The Android/native app hides the controls and never sends the model-selection header. The API override is restricted server-side to emails in `ADMIN_EMAILS`.

## Required Cloudflare setup before deployment

1. In the Cloudflare account, create a KV namespace named `JTD_TEST_MODEL_CONFIG`.
2. Bind that namespace to **only** the test Worker as `MODEL_CONFIG`.
3. Add the resulting namespace ID to the test Worker Wrangler configuration as a `kv_namespaces` binding named `MODEL_CONFIG` before deploying this branch.
4. Ensure the test Worker has the provider secrets that are referenced by the registry, for example `GROQ_API_KEY`, `INFERAFT_API_KEY`, or `OPENROUTER_API_KEY`. Secret values are never stored in KV or returned by the API.

Do not add the binding or secrets to the production Worker as part of this change.

## Registry format

The Owner Console edits this JSON document. `secretName` is a Cloudflare Worker secret *name*, never a secret value.

```json
{
  "version": 1,
  "activeModelId": "groq-main",
  "models": [
    {
      "id": "groq-main",
      "label": "Groq GPT OSS",
      "provider": "groq",
      "baseUrl": "https://api.groq.com/openai/v1",
      "model": "openai/gpt-oss-120b",
      "secretName": "GROQ_API_KEY"
    },
    {
      "id": "inferaft-deepseek",
      "label": "Inferaft DeepSeek",
      "provider": "inferaft",
      "baseUrl": "https://inferaft.com/v1",
      "model": "deepseek-v4.1-flash",
      "secretName": "INFERAFT_API_KEY"
    }
  ]
}
```

## Isolation behavior

The browser sends `X-JTD-Model-Id` only when a model is explicitly selected in the web Model Lab. The Worker verifies the signed-in owner email before resolving that model. The selected provider configuration is passed through the existing candidate interview stages; the interview rules, prompts, state handling and persistence remain shared.

Android requests do not send this header and continue using the test Worker default provider configuration. No APK source or Android project files are changed by this feature. Production is not changed.
