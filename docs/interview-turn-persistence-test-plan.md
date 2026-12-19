# Interview turn persistence — verification plan

This migration is additive and is not active until explicitly applied in Supabase.
It adds an isolated `/api/v2/interview` Worker route on the experimental branch. The legacy endpoint and current UI remain unchanged.

## Preconditions
1. Complete the existing read-only data preflight and take a recoverable database backup.
2. Confirm the target database has the audited `interview_sessions(id, user_id, status, conversation_history)` schema.
3. Apply the migration in a non-production/test Supabase project first.
4. Configure the Worker test environment with `SUPABASE_SERVICE_ROLE_KEY`; never expose it to browser code.

## Required Worker contract
- Verify the bearer token against Supabase Auth and derive the user ID from that response.
- Accept only a single new user message, optional owned session ID, and a random idempotency key (at least 16 characters).
- Reject client-supplied `history`, `conversation_history`, role=assistant messages, and oversized content.
- Call `jtd_begin_interview_turn` using service-role credentials. Use only the returned persisted history as model context.
- If the RPC returns a completed replay, return its stored reply without another model call.
- If it returns pending for the same idempotency key, the handler may retry model generation from the same persisted history; completion is serialized by the RPC so the assistant reply is appended only once. This can duplicate a model call during simultaneous retries, so the UI must disable repeated submits while a request is in flight.
- After generating the reply, call `jtd_complete_interview_turn`; return the reply only after the RPC succeeds.
- Map ownership errors to 404/403, invalid payload/idempotency reuse to 400, and an in-flight turn to 409.
- Keep the legacy interview endpoint intact until the new UI and test Worker are verified. The current chat still calls `/api/interview`; it has not yet switched to `/api/v2/interview`.
- Assessment-page reads now call `/api/v2/assessments`; this endpoint checks session ownership and uses the service-role key only inside the Worker. Existing database RLS policies remain unchanged until the rest of the client access paths are migrated.

## Database verification
Run `docs/sql/verify-interview-turn-migration.sql` after applying the migration. Expected:
- RLS enabled and forced on the request ledger.
- No direct anon/authenticated table grants or policies.
- Only service_role can execute either RPC.
- A partial unique index enforces at most one pending request per interview session.

## Behavioural acceptance tests
1. New session: first valid turn creates exactly one session and one ledger row; history contains the user message once.
2. Existing session: valid owner appends exactly one user message.
3. Forged transcript: any client-supplied history is rejected; persisted history is the only context.
4. Cross-user session ID: another user's session cannot be read or appended to.
5. Idempotent replay: same user/key/message returns the same session and does not append a second copy.
6. Idempotency conflict: same key with different message or a different explicit session is rejected.
7. Initial-turn replay: retrying the first request with null session ID returns the original session, not a new session.
8. Concurrent same-key requests: advisory lock serializes them and only one ledger row/user message is created.
9. Concurrent different turns on one session: only one pending turn is accepted; the other receives a conflict.
10. Completion replay: repeated completion returns the stored assistant reply without appending it twice.
11. Invalid role/content/key and >4,000-character messages are rejected.
12. Groq failure: the request remains pending; retry must use the same idempotency key and must not append the user message again.
13. Assessment read API: a candidate can read only rows for their own verified session; another user's session ID returns 404 and no rows.
14. Assessment write: the legacy Worker must verify session ownership and use the service-role key; no browser request may write assessment rows.
15. Assessment permission migration: anon/authenticated INSERT and UPDATE are denied; the existing authenticated own-row SELECT policy remains intact; service_role can INSERT/UPDATE.
16. Assessment evidence: invalid levels, status values, malformed evidence and quotes not present in candidate messages are rejected or normalized before persistence.
17. Evidence provenance: only explicit `past_work` or `scenario` source types are accepted; scenario evidence cannot raise practical-execution or responsibility/results levels.

## Important limitations to close before production
- A pending request left by a permanently failed model call needs a deliberate recovery/expiry policy. Do not automatically delete it while a request may still be running.
- The service-role key must remain a Worker secret.
- The old endpoint still trusts client-supplied history until the Worker/UI migration is completed.
- The v2 interview route now runs the shared evidence assessment pipeline after completing the turn and returns its saved assessment rows. The UI assessment page reads through `/api/v2/assessments`, which verifies session ownership server-side before returning rows.
- The interview-turn migration does not change assessment RLS; the separate assessment-server-authority migration must be applied only after the Worker service-role write path is verified.
- Neither migration has been executed in the live Supabase project.
- Employer history storage, profile privacy, and matching remain separate work.
