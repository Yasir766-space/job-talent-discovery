const ALLOWED_ACTIONS = new Set([
  "clarify",
  "continue",
  "context_question",
  "specialist_question",
  "not_assessable",
  "redirect"
]);

const ACTION_ALIASES = new Map([
  ["ask_clarification", "clarify"],
  ["request_clarification", "clarify"],
  ["move_on", "continue"],
  ["next_question", "continue"],
  ["ask_context_question", "context_question"],
  ["ask_specialist_question", "specialist_question"],
  ["cannot_assess", "not_assessable"],
  ["not_assessable", "not_assessable"],
  ["switch_topic", "redirect"]
]);

function clean(value, limit = 300) {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

export function normalizeInterviewDecision({
  decision,
  status,
  questionType,
  candidateIntent,
  fallbackNextFocus
} = {}) {
  const raw = decision && typeof decision === "object" ? decision : {};
  const suppliedAction = clean(raw.action, 80).toLowerCase().replace(/[ -]+/g, "_");
  let action = ALLOWED_ACTIONS.has(suppliedAction)
    ? suppliedAction
    : ACTION_ALIASES.get(suppliedAction) || "";

  let recovered = false;
  if (!action && status === "needs_clarification") {
    action = "clarify";
    recovered = true;
  } else if (!action && status === "assessed") {
    action = questionType === "context" ? "context_question" : "specialist_question";
    recovered = true;
  } else if (!action && status === "not_assessed" &&
      ["pause", "end", "small_talk_or_greeting", "skip_question", "say_does_not_know", "change_topic", "change_professional_direction", "correct_previous_answer"].includes(candidateIntent)) {
    action = "not_assessable";
    recovered = true;
  }

  const nextFocus = clean(raw.next_focus) ||
    (action && ["continue", "context_question", "specialist_question", "redirect"].includes(action)
      ? clean(fallbackNextFocus) || "continue_with_next_relevant_evidence"
      : "");
  const reasonSummary = clean(raw.reason_summary, 400);

  return {
    action,
    nextFocus,
    reasonSummary,
    recovered,
    acceptedAlias: Boolean(action && suppliedAction && !ALLOWED_ACTIONS.has(suppliedAction))
  };
}
