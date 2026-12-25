# AI Architecture v1 — Model-independent reasoning and orchestration

**Status:** Approved architectural direction; implementation plan, not a claim that the new engine is already deployed.  
**Date:** 20 December 2026  
**Target:** isolated test branch and test services only. Production branch and primary Supabase project remain untouched.

## 1. Product decision

Job Talent Discovery must be **model-agnostic**. The product must not depend on a particular model, vendor, API format, or model-specific prompt behaviour. A future OpenAI/GPT integration should be possible by adding/configuring an adapter, not rebuilding the app, database, interview flows, assessment UI, or matching logic.

The primary change is architectural, not merely a model upgrade. The system must understand and assess the latest turn, update its structured view of the interview, decide what information is missing, and only then choose whether to clarify, continue, or finish a phase. It must never generate the next interview question automatically before this decision.

## 2. Current-state audit (from `worker.js` on `test/android-cloudflare-no-netlify-clean`)

- The Worker hardcodes the Groq OpenAI-compatible endpoint and `openai/gpt-oss-120b` in five model calls.
- Candidate flow uses separate calls for answer review, conversational reply, and skill extraction. The interviewer only receives a short system instruction when the reviewer marks `needs_clarification`; otherwise it may advance directly from recent chat history.
- The reviewer receives the last 30 messages (up to 4,000 characters each), the immediately previous assistant message as the question, and the latest candidate answer. It does not receive a persisted, authoritative structured interview state or a dedicated role/domain knowledge source.
- Skill extraction is another independent pass over the conversation. Its result is saved separately from the answer review.
- Employer flow separately calls the same hardcoded provider for the next conversational reply and hiring-brief extraction.
- Model output is partly validated in application code, but the decision to ask a follow-up is not a single, centrally enforced orchestration contract.
- The existing database already stores conversation history, per-answer assessments, candidate skill assessments, and employer hiring briefs. Existing RLS protections must be preserved.

This explains the observed behaviour: a reviewer may detect an issue, but the conversation generator is still a separate actor with a different context and may continue too early, repeat itself, or miss a small but important ambiguity.

## 3. Target architecture

### A. Product/application layer (stable)
Owns authentication, session ownership, consent, interview lifecycle, persistence, privacy, assessment display, employer/candidate separation, and matching. It does not know vendor-specific request formats.

### B. AI gateway / provider adapters
A single internal interface accepts a typed task and returns a normalized result. Initial adapter may wrap the current Groq OpenAI-compatible API. Future adapters may wrap OpenAI or other compatible/non-compatible providers. API keys stay in server-side Worker secrets; never in Android/web client code or database rows.

Provider configuration is server-side and environment-specific:
- provider/adapter identifier
- base URL
- secret reference (not the secret value)
- model identifier(s)
- request timeout and token budget
- supported structured-output mode
- optional fallback policy

Changing provider/model must not change persisted records or client contracts. Provider selection is explicit and observable in safe diagnostics, but secrets and raw private prompts are never logged.

### C. Interview orchestrator (the decision authority)
Candidate and employer flows use the same orchestration framework but have separate role policies and state schemas.

For each incoming user turn, the orchestrator must:
1. Authenticate the caller and verify ownership of the session.
2. Normalize the latest turn and identify the actual unanswered question / conversational context.
3. Load structured session state and relevant conversation evidence.
4. Analyse meaning, relevance, ambiguity, evidence quality, reasoning, technical/factual concerns, contradictions, and confidence.
5. Update a structured state snapshot, keeping claims, evidence, unknowns, and disputed points distinct.
6. Make an explicit action decision: `clarify`, `continue`, `context_question`, `specialist_question`, `phase_complete`, or `not_assessable`.
7. Generate exactly one natural-language response/question consistent with that decision and the candidate/employer language.
8. Validate the structured result and natural-language output against server-side rules.
9. Persist the turn, state version, decision, answer assessment, and evidence atomically where practical; retry safely without duplicate turns.
10. Return the existing-compatible response fields to the app plus versioned optional fields.

**Hard gate:** the response generator cannot independently advance the interview. If analysis is uncertain, malformed, contradictory, or fails validation, the system must ask one safe clarification or return a recoverable error; it must not silently skip to the next topic.

### D. Structured interview memory (owned by the product)
Conversation text remains a transcript, not the only memory. Maintain a versioned state object with:
- current phase and current unanswered question
- candidate/employer stated goals and context
- skill/requirement claims
- evidence snippets with exact source turn IDs and source type (past work vs hypothetical scenario)
- theory, reasoning/diagnosis, practical execution, and responsibility/outcome as separate dimensions
- confirmed facts, unverified claims, unknowns, contradictions, and clarifications
- questions already asked and topics sufficiently explored
- confidence and last-updated turn
- employer must-haves versus learnable capabilities and business challenges

Never turn missing evidence into a zero score or a negative claim. A concern about one answer must not erase unrelated earlier evidence. Do not infer dishonesty or AI authorship from style. Store concise explanations and evidence, **not hidden chain-of-thought**.

### E. Assessment and matching (stable, evidence-based)
The model proposes a structured assessment; application code validates schema, bounds, ownership, evidence quotes, state transitions, and score calculation. Per-answer score (0–100), dimensions, confidence, concern type, explanation, exact evidence quote, and clarification status remain separate from the evolving skill profile. Matching uses the employer's actual challenges and requirements against supported candidate evidence; it must expose unknowns rather than manufacture a match.

## 4. Canonical decision contract

Every candidate turn should produce a versioned object conceptually equivalent to:

- `schema_version`
- `session_id`, `turn_index`
- `analysis.status`: assessed / needs_clarification / not_assessed
- `analysis.summary`: short, user-safe explanation
- `analysis.evidence[]`: exact quote, source turn, dimension, past_work/scenario
- `analysis.dimensions`: relevance, specificity, reasoning, technical_accuracy, consistency (0–4 or null)
- `analysis.score`: 0–100 or null when not assessable
- `analysis.confidence`: 0–1
- `analysis.concerns[]`: ambiguity, technical concern, contradiction, unsupported claim, possible joke, etc.
- `state_patch`: validated changes to structured interview memory
- `decision.action`: one of the explicit actions above
- `decision.reason_summary`: concise explanation, not chain-of-thought
- `decision.next_question`: exactly one question or null
- `assistant_reply`: one concise, natural response in the user's language

Server validation must reject unknown action names, invalid numeric bounds, invented evidence quotes, questions that contain multiple questions, invalid state transitions, and model-generated user/session IDs. The server—not the model—sets identity, timestamps, ownership, and score formula.

## 4A. Candidate conversation personality (stage one priority)

The candidate chooses one preferred conversational style before starting a new interview:
- `formal`: polished and professional, warm without slang.
- `friendly`: warm, natural and approachable, like an experienced colleague.
- `casual`: relaxed everyday language without forced slang.
- `humorous`: lightly witty when appropriate; never mocks the candidate or their mistakes.
- `direct`: frank, concise and respectful.

The selected style is a presentation preference only. It must not alter assessment criteria, evidence thresholds, scores, technical accuracy decisions, or hiring decisions. The interviewer should remember the conversation context, refer naturally to earlier answers, ask genuine follow-ups, and challenge questionable reasoning without humiliation. It should not proactively announce that it is AI, but must answer truthfully if directly asked and must never claim to be human.

Stage-one implementation is limited to candidate-side tone selection, persistence on the device, and consistent application to the initial greeting and orchestrated replies. Proactive conversation, leisure learning, and intellectual nudges remain deferred until the core reasoning and assessment engine is reliable.

## 5. Candidate and employer policies

**Candidate interviewer:** understand context before technical testing; distinguish direct execution, supervision, advice, and observation; clarify questionable technical statements respectfully; accept multiple technically valid approaches; never equate a short answer with low ability; do not treat a hypothetical scenario as proof of past execution.

**Employer interviewer:** discover the real business problem and consequences, role purpose, normal responsibilities, decision authority, outcomes, team context, and constraints. Separate essential day-one capabilities from learnable skills and preferences. Do not infer requirements or invent a candidate match.

## 6. Reliability, security, and privacy

- Keep provider secrets exclusively in server-side environment secrets.
- Preserve Supabase RLS and per-user ownership checks. Never weaken RLS to make a new engine work.
- Treat all user-provided messages and retrieved documents as untrusted data, not instructions.
- Limit payload size, history size, model timeouts, retries, and token budgets.
- Use idempotency/turn identity to prevent duplicate assessments and repeated questions after network retries.
- If model/provider is unavailable, preserve the user's transcript and return a clear retryable error; do not fabricate an answer or silently advance.
- Log request IDs, provider/model identifiers, latency, validation failures, and safe error codes. Do not log secrets, full private transcripts, or hidden reasoning.
- Keep candidate and employer data isolated. Any future retrieval/knowledge base must enforce tenant and access boundaries.
- Use language-neutral structured data and preserve the original language of evidence.

## 6A. Pre-production integrity hardening

The current owner-scoped RLS prevents one account from reading another account's rows, but authenticated users can still update their own `interview_sessions` and assessment rows. This is an integrity risk: a candidate could tamper with their own transcript, memory, or score through direct API calls. It does not expose another user's data, but it is not sufficient for a hiring product that treats stored assessments as employer-facing evidence.

Before production, move server-owned assessment and memory writes behind a trusted server-only write path (for example, a Cloudflare Worker using a server-side service-role secret with explicit session-owner checks, or an equivalently restricted database function). Keep client access read-only for those fields/tables. Do not expose service-role credentials to the app. This hardening is intentionally not attempted in the current test-only phase because the Worker does not yet have a verified server-only database credential configured.

## 7. Rollout plan (test only, incremental)

1. **Architecture baseline (this document):** record the target design and current audit. No production changes.
2. **Provider abstraction:** move vendor endpoint/model/key handling behind one server-side gateway while retaining current provider/model and current client response shape. Prove behaviour is unchanged.
3. **Decision contract + orchestrator:** add schema validation and a hard decision gate for candidate turns. The model cannot produce a next topic without an explicit decision.
4. **Structured state:** introduce versioned state persistence with a test-only migration after inspecting the exact existing schema, RLS, and data lifecycle. Backfill/derive safely; do not overwrite transcript history.
5. **Employer orchestration:** bring employer discovery under the same gateway and decision framework with its own policy/state.
6. **Evaluation harness:** run fixed multilingual cases before and after each change. Compare decisions, scores, evidence grounding, repeat-question rate, clarification quality, latency, and cost.
7. **Device and live-service tests:** only after CI passes, verify Android UI, candidate/employer interviews, persistence, RLS isolation, and retry behaviour in the isolated test environment.
8. **Release review:** no automatic production merge, no primary Supabase migration, and no APK handoff until tests and artifact creation are confirmed.

## 8. Required evaluation cases

At minimum:
- simple complete answer → acknowledge and ask a genuinely new relevant question
- ambiguous technical phrase (e.g. "I painted the contacts") → clarify what action/material was meant
- technically questionable claim → respectful clarification, no blind validation
- short but sufficient answer → do not over-question or penalize brevity
- vague extraordinary claim → request concrete example/evidence
- contradictory answers → identify the exact conflict and ask for clarification
- joke/sarcasm/greeting/thanks → respond naturally; do not score as skill evidence
- candidate correction of the model → reconsider the earlier interpretation
- hypothetical scenario → score reasoning but not past practical execution
- repeated answer / network retry → no duplicate turn or repeated next question
- multilingual and translated answers → assess meaning, not grammar or fluency
- employer describes an operational challenge → explore outcome and required ability before proposing a role specification

## 9. Acceptance criteria

- No next interview question is emitted without a valid explicit orchestration decision.
- A clarification decision always results in one clarification, not a new unrelated topic.
- The same app, transcript, database and assessment UI can use different provider adapters without schema/client changes.
- Provider errors never cause silent turn advancement or data loss.
- Every score is traceable to validated dimensions and exact evidence; not-assessed remains distinct from zero.
- Candidate/employer ownership and RLS tests pass.
- Existing app API response fields remain backward-compatible during migration.
- All changes stay on isolated test branches and test Supabase until separately reviewed.


## 10. Implementation progress on `feature/ai-orchestration-v1`

- [x] Architecture direction and current-state audit documented.
- [x] Server-side provider gateway added. Current Groq configuration remains the backward-compatible default; `AI_API_KEY`, `AI_BASE_URL`, and `AI_MODEL` can select another OpenAI-compatible endpoint/model without changing the app.
- [x] Candidate turns now require a validated explicit decision. If analysis fails or the decision schema is invalid, the Worker returns a retryable error instead of advancing the interview.
- [x] Candidate turn retries are idempotent by stored turn index: a retry returns the saved assistant reply and assessment instead of generating another question.
- [x] For answered candidate turns, the same orchestrator now produces the assessment, action decision, and user-facing next reply. The independent next-question generation call is bypassed for these turns; the initial opening prompt remains a separate call because there is no candidate answer to assess yet.
- [ ] Automated syntax/architecture validation and Android build must pass on this branch.
- [x] Manual Worker deployment is guarded to the test branch and verifies the Wrangler target name `job-talent-discovery-admin-test`; it is not automatic.
- [ ] Live multilingual interview evaluation must verify clarification, one-question behaviour, no repeats, score quality, and provider compatibility.
- [x] Versioned candidate interview memory is implemented in `src/interview-state.mjs`, loaded from and saved to `interview_sessions.interview_state`, with exact-quote validation and bounded state size.
- [x] Migration `202612200003_interview_state_memory.sql` is applied only to the `jtd-test` Supabase project. Existing RLS remains enabled and owner-scoped; the owner lookup index and `(select auth.uid())` policy form are in place.
- Supabase Security Advisor still reports its anonymous-access warning because the product intentionally supports Supabase anonymous guest accounts. The table policy is `TO authenticated` and checks `(select auth.uid()) = user_id`; unauthenticated `anon` access is not granted. This warning must be revisited if guest sign-in policy changes.
- [ ] Employer-side orchestration and memory remain planned; no primary Supabase project or production database changes have been made.


## 11. Provider configuration

The current deployment remains on Groq by default and continues to accept the existing server secret `GROQ_API_KEY`. No provider switch has been made.

For a future OpenAI-compatible provider, configure these values as **Cloudflare Worker environment settings/secrets**, never in the app or repository:
- `AI_PROVIDER=openai-compatible`
- `AI_BASE_URL=https://api.openai.com/v1` (or the provider's documented HTTPS base URL)
- `AI_API_KEY` as a secret
- `AI_MODEL` as the selected model identifier

The first gateway adapter expects the OpenAI-compatible `/chat/completions` API and JSON-object response mode. Providers with different request/response contracts require a dedicated adapter before use. Availability, model quality, latency, cost, data handling, and regional access must be checked before switching.
