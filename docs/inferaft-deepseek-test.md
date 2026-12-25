# Isolated test AI provider configuration

This guide applies to the **test Worker only**:
`job-talent-discovery-admin-test`.

The test Wrangler configuration explicitly selects OpenRouter:

- `AI_PROVIDER=openrouter`
- Default endpoint: `https://openrouter.ai/api/v1`
- Default model: `openai/gpt-oss-120b`

## Required test Worker secret

| Name | Type | Purpose |
|---|---|---|
| `OPENROUTER_API_KEY` | Cloudflare Secret | Authentication for OpenRouter |
| `SUPABASE_SECRET_KEY` | Cloudflare Secret | Server-only writes to candidate answer and skill assessments after the Worker verifies session ownership with the candidate JWT |

The endpoint and model defaults can be overridden with `AI_BASE_URL` and `AI_MODEL`. `SUPABASE_SECRET_KEY` must be a modern Supabase secret key beginning with `sb_secret_`. The Worker verifies the session owner with the candidate JWT first, then uses the secret only as an `apikey` header for the two protected assessment tables; it never sends the candidate bearer token with the privileged key. Do not put API keys in Wrangler variables, GitHub files, the APK, browser code, or chat messages.

## Alternative providers

If OpenRouter is unavailable and another provider is deliberately selected, use only its matching secret:

| `AI_PROVIDER` | Required secret | Default model |
|---|---|---|
| `openrouter` | `OPENROUTER_API_KEY` | `openai/gpt-oss-120b` |
| `inferaft` | `INFERAFT_API_KEY` | `deepseek-v4.1-flash` |
| `groq` | `GROQ_API_KEY` | `openai/gpt-oss-120b` |
| `cloudflare` | Workers AI binding `AI` | `@cf/zai-org/glm-4.7-flash` |

Provider-specific keys are isolated. A missing OpenRouter key will not silently reuse the Inferaft, Groq, or generic key. The health endpoint now checks the selected provider rather than treating the mere existence of a Cloudflare AI binding as proof that another provider is configured.

## Verification sequence

1. Deploy only the test Worker.
2. Call `/api/health`.
3. Confirm `environment: "test"`, `aiProvider: "openrouter"`, `aiModel: "openai/gpt-oss-120b"`, `aiProviderConfigured: true`, and `assessmentPersistenceConfigured: true`.
4. Run a candidate's first interview turn.
5. Submit an answer and confirm assessment, next-turn decision, and saved interview state.
6. Run an employer conversation.
7. Review the AI monitor trace for provider, stage status, duration, and failure reason.

The health endpoint reports configuration status only. It does not prove that the provider key is valid, that the provider is reachable, or that every model feature is supported. A real authenticated interview is required for those checks.

Never modify Production while completing this test sequence.
