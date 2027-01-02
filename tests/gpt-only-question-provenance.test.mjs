import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../worker.js", import.meta.url), "utf8");
const frontend = await readFile(new URL("../public/index.html", import.meta.url), "utf8");

test("candidate-facing replies require AI-provider provenance", () => {
  assert.match(worker, /questionProvenance !== aiConfig\.provider/);
  assert.match(worker, /replyProvenance:\s*\{/);
  assert.match(frontend, /isSafeSystemRecovery/);
  assert.match(frontend, /data\.replyProvenance\?\.source !== data\.replyProvenance\?\.provider/);
  assert.match(frontend, /item\.question_provenance === item\.question_provider \|\| item\.question_provenance === "gpt"/);
  assert.match(frontend, /question_provider: data\.replyProvenance\.provider/);
  assert.match(frontend, /reply_source: data\.replyProvenance\.source/);
});

test("all candidate turns use the central interviewer and recover safely without scoring provider failures", () => {
  assert.match(worker, /if \(latestCandidateMessage\) \{/);
  assert.match(worker, /orchestrator_analysis/);
  assert.match(worker, /createSafeReviewFallback/);
  assert.match(worker, /questionProvenance = "system_recovery"/);
  assert.match(worker, /preserve_answer_without_scoring_and_continue/);
  assert.match(worker, /question_provenance: aiConfig\.provider/);
  assert.doesNotMatch(worker, /opening_introduction_response|role_intake_question_generation|provider_role_intake_unavailable/);
  assert.doesNotMatch(worker, /role_intake_fallback_used|deterministic_question_fallback/);
});

test("role-discovery guidance turns are not overwritten by intake normalization", () => {
  assert.match(worker, /isRoleIntakeTurn && !languagePreferenceRequest && !explicitTopicRedirect && \["context_question", "specialist_question"\]\.includes\(parsedReview\.decision\?\.action\)/);
});

test("clarification and repeated-question guards do not invent replacement questions", () => {
  assert.match(worker, /configured AI provider did not provide a valid clarification question/);
  assert.match(worker, /provider_repeated_completed_question/);
  assert.doesNotMatch(worker, /deterministic_clarification_question/);
});

test("persisted and replayed replies require verifiable AI-provider provenance", () => {
  assert.match(worker, /question_provenance: aiConfig\.provider/);
  assert.match(worker, /storedReply\.question_provenance === storedReply\.question_provider/);
  assert.match(worker, /question_provider: aiConfig\.provider/);
  assert.match(worker, /question_model: aiConfig\.model/);
});

test("idempotent replay explicitly preserves safe system-recovery semantics for the client", () => {
  assert.match(worker, /const isSafeSystemRecovery = storedReply\.reply_source === "system_recovery"/);
  assert.match(worker, /status: "not_assessed", score: null/);
  assert.match(worker, /decision: isSafeSystemRecovery \? \{ action: "pending_review" \} : null/);
  assert.match(frontend, /data\.decision\?\.action === "pending_review"/);
  assert.match(frontend, /data\.answerAssessment\?\.status === "not_assessed"/);
});

test("opening profile retries replace only the recovery reply and create no failed-attempt assessment", () => {
  assert.match(worker, /isOpeningIntroductionRecoveryRetry/);
  assert.match(worker, /safeHistory = safeHistory\.slice\(0, -1\)/);
  assert.match(worker, /serverProcessedTurn >= answerTurnIndex && !isOpeningIntroductionRetry/);
  assert.match(worker, /answerEvaluation = null;\s+stateUpdateForTurn = recovery\.stateUpdate/);
  assert.match(worker, /assistantReply: ""/);
  assert.match(worker, /openingProfileRetry: Boolean\(isOpeningIntroduction && questionProvenance === "system_recovery"\)/);
  assert.match(worker, /opening_profile_retry: Boolean\(isOpeningIntroduction && questionProvenance === "system_recovery"\)/);
  assert.match(worker, /opening_profile_retry: isOpeningIntroductionRetry \|\| historyReconciliationStatus === "new_turn"/);
  assert.match(worker, /isOpeningIntroductionRetry && questionProvenance === aiConfig\.provider && assessmentWriteAuthorized/);
  assert.match(worker, /method: "DELETE"/);
  assert.match(frontend, /options\.retryOpeningProfile === true/);
  assert.match(frontend, /history\.pop\(\)/);
  assert.match(frontend, /lastMessage\.reply_source === "system_recovery"/);
});
