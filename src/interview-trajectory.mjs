const MAX_TURNS = 60;
const VALID_STATUSES = new Set(["assessed", "needs_clarification", "pending_review"]);
const VALID_CONCERNS = new Set([
  "none", "contradiction", "technical_error", "unsupported_claim",
  "unclear", "possible_joke", "not_applicable"
]);
const VALID_QUESTION_TYPES = new Set([
  "context", "responsibility", "practical_experience",
  "technical_knowledge", "diagnosis_reasoning", "results", "other"
]);
const TECHNICAL_CONCERNS = new Set(["contradiction", "technical_error", "unsupported_claim"]);

function isRecord(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function cleanText(value, maxLength = 160) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

/**
 * A bounded, evidence-neutral chronology of assessed interview turns.
 * It stores assessment metadata, not model reasoning or full candidate answers.
 */
export function normalizeAssessmentTrajectory(raw) {
  const source = isRecord(raw) && Array.isArray(raw.turns) ? raw.turns : [];
  const turns = source.slice(-MAX_TURNS).flatMap(item => {
    if (!isRecord(item) || !Number.isInteger(item.turn_index) || item.turn_index < 1) return [];
    if (!VALID_STATUSES.has(item.status)) return [];
    const concern = VALID_CONCERNS.has(item.concern_type) ? item.concern_type : "none";
    const score = Number.isInteger(item.score) && item.score >= 0 && item.score <= 100
      ? item.score
      : null;
    const confidence = typeof item.confidence === "number" && Number.isFinite(item.confidence)
      ? Math.max(0, Math.min(1, item.confidence))
      : null;
    return [{
      turn_index: item.turn_index,
      focus: cleanText(item.focus, 120) || "unspecified",
      question_type: VALID_QUESTION_TYPES.has(item.question_type) ? item.question_type : "other",
      status: item.status,
      concern_type: concern,
      score,
      confidence,
      audit_status: ["pass", "not_assessed", "unavailable", "skipped"].includes(item.audit_status)
        ? item.audit_status
        : "skipped"
    }];
  });
  return { version: 1, turns };
}

export function appendAssessmentTrajectory(state, record) {
  if (!isRecord(state) || !isRecord(record)) return state;
  const questionType = VALID_QUESTION_TYPES.has(record.question_type) ? record.question_type : "other";
  if (!Number.isInteger(record.turn_index) || record.turn_index < 1 || !VALID_STATUSES.has(record.status)) {
    return state;
  }
  // Context collection and responsibility selection are not specialist skill tests.
  if (questionType === "context" || questionType === "responsibility") return state;
  const current = normalizeAssessmentTrajectory(state.assessment_trajectory);
  // A retried turn must replace, not duplicate, its earlier assessment event.
  const deduplicated = current.turns.filter(item => item.turn_index !== record.turn_index);
  const appended = normalizeAssessmentTrajectory({ turns: [...deduplicated, record] });
  return { ...state, assessment_trajectory: { version: 1, turns: appended.turns } };
}

export function summarizeAssessmentTrajectory(raw) {
  const { turns } = normalizeAssessmentTrajectory(raw);
  const groups = new Map();
  for (const turn of turns) {
    const key = turn.focus.toLocaleLowerCase();
    if (!groups.has(key)) {
      groups.set(key, {
        focus: turn.focus,
        assessed_answers: 0,
        technical_concerns: 0,
        clarification_turns: 0,
        pending_review_turns: 0,
        last_turn_index: turn.turn_index
      });
    }
    const group = groups.get(key);
    group.last_turn_index = Math.max(group.last_turn_index, turn.turn_index);
    if (turn.status === "assessed") group.assessed_answers += 1;
    if (TECHNICAL_CONCERNS.has(turn.concern_type)) group.technical_concerns += 1;
    if (turn.status === "needs_clarification") group.clarification_turns += 1;
    if (turn.status === "pending_review") group.pending_review_turns += 1;
  }
  const assessedAnswers = turns.filter(item => item.status === "assessed").length;
  return {
    total_assessed_answers: assessedAnswers,
    technical_concerns: turns.filter(item => TECHNICAL_CONCERNS.has(item.concern_type)).length,
    clarification_turns: turns.filter(item => item.status === "needs_clarification").length,
    pending_review_turns: turns.filter(item => item.status === "pending_review").length,
    by_competency: [...groups.values()].sort((a, b) => b.last_turn_index - a.last_turn_index),
    recent_turns: turns.slice(-12)
  };
}
