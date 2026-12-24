# Inferaft / DeepSeek test configuration

This is an isolated provider test branch. It does not change the production branch or deploy a Worker.

## Cloudflare Worker variables

Set these on the **test Worker only**:

| Name | Type | Value |
|---|---|---|
| `AI_PROVIDER` | Variable | `inferaft` |
| `AI_BASE_URL` | Variable | `https://inferaft.com/v1` |
| `AI_MODEL` | Variable | `deepseek-v4.1-flash` |
| `INFERAFT_API_KEY` | Secret | Your Inferaft API key |

The code has these Inferaft URL and model defaults, so `AI_BASE_URL` and `AI_MODEL` may be omitted. Setting them explicitly makes the test configuration easier to inspect.

## Switch back to Groq

Set `AI_PROVIDER=groq`. The Worker will prefer `GROQ_API_KEY` for Groq and `INFERAFT_API_KEY` for Inferaft, so both secrets can remain stored at the same time. Groq defaults to `https://api.groq.com/openai/v1` and `openai/gpt-oss-120b`.

## Security and rollout

- Add API keys as Cloudflare **Secrets**, never as plain variables.
- Never put provider keys in GitHub, the APK, browser code, or chat messages.
- Do not change the production Worker while testing.
- After configuration, call `/api/health` on the test Worker. It should report `aiProvider: "inferaft"`, `aiModel: "deepseek-v4.1-flash"`, and all AI configuration checks as true. The health endpoint does not expose the key.
- Then test a candidate interview, a candidate answer assessment, and an employer conversation. The Reqable smoke test proves basic Chat Completions connectivity; it does not by itself prove every structured-output option is supported.
