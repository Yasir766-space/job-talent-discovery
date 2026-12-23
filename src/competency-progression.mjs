const DIMENSIONS = Object.freeze(["theory", "reasoning", "practical", "responsibility"]);
const STATUSES = new Set([
  "not_started",
  "in_progress",
  "needs_clarification",
  "closed",
  "parked",
  "skipped",
  "not_applicable"
]);
const DECISIONS = new Set(["close", "clarify", "move_on"]);
const INTENTS_WITHOUT_ANSWER = new Set([
  "ask_for_simplification",
  "ask_for_rephrasing",
  "ask_why",
  "small_talk_or_greeting",
  "pause",
  "end",
  "correct_previous_answer"
]);

const clampInt = (value, min, max, fallback) =>
  Number.isInteger(value) ? Math.max(min, Math.min(max, value)) : fallback;
const clean = (value, max = 300) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

function normalizeDimensions(value, fallback = []) {
  const source = Array.isArray(value) ? value : fallback;
  return [...new Set(source.filter(item => DIMENSIONS.includes(item)))];
}

function normalizeItem(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const id = clean(raw.id, 60).toLowerCase().replace(/[\s-]+/g, "_");
  const name = clean(raw.name, 120);
  if (!/^[a-z0-9_]{2,60}$/.test(id) || !name) return null;

  const requiredDimensions = normalizeDimensions(raw.required_dimensions);
  const applicableDimensions = normalizeDimensions(
    raw.applicable_dimensions,
    requiredDimensions
  );
  const safeRequired = requiredDimensions.filter(item => applicableDimensions.includes(item));
  const evidenceDimensions = normalizeDimensions(raw.evidence_dimensions);

  return {
    id,
    name,
    aliases: Array.isArray(raw.aliases) ? [...new Set(raw.aliases.filter(value => typeof value === "string").map(value => clean(value, 80)).filter(Boolean))].slice(0, 8) : [],
    question_focus: clean(raw.question_focus, 180),
    priority: clampInt(raw.priority, 0, 100, 50),
    required: raw.required !== false,
    applicable_dimensions: applicableDimensions,
    required_dimensions: safeRequired,
    evidence_dimensions: evidenceDimensions,
    status: STATUSES.has(raw.status) ? raw.status : "not_started",
    questions_asked: clampInt(raw.questions_asked, 0, 20, 0),
    clarification_count: clampInt(raw.clarification_count, 0, 10, 0),
    question_budget: clampInt(raw.question_budget, 1, 6, 3),
    clarification_budget: clampInt(raw.clarification_budget, 0, 3, 1),
    last_question_turn: clampInt(raw.last_question_turn, 0, Number.MAX_SAFE_INTEGER, 0),
    closed_at_turn: clampInt(raw.closed_at_turn, 0, Number.MAX_SAFE_INTEGER, 0),
    reopen_count: clampInt(raw.reopen_count, 0, 10, 0),
    close_reason: clean(raw.close_reason, 240),
    parked_reason: clean(raw.parked_reason, 240),
    reopen_reason: clean(raw.reopen_reason, 240)
  };
}

export function createCompetencyPlan(items = []) {
  return normalizeCompetencyPlan({ schema_version: 1, items });
}

export function normalizeCompetencyPlan(raw) {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const items = [];
  const seen = new Set();
  for (const candidate of Array.isArray(source.items) ? source.items.slice(0, 30) : []) {
    const item = normalizeItem(candidate);
    if (!item || seen.has(item.id)) continue;
    seen.add(item.id);
    items.push(item);
  }
  return { schema_version: 1, items };
}

export function startCompetency(planInput, competencyId, turnIndex = 0) {
  const plan = normalizeCompetencyPlan(planInput);
  const item = plan.items.find(entry => entry.id === competencyId);
  if (!item) throw new Error("Unknown competency.");
  if (["closed", "skipped", "not_applicable"].includes(item.status)) {
    throw new Error("A terminal competency cannot be started.");
  }
  item.status = "in_progress";
  item.last_question_turn = clampInt(turnIndex, 0, Number.MAX_SAFE_INTEGER, 0);
  item.parked_reason = "";
  return plan;
}

function hasRequiredEvidence(item) {
  if (!item.evidence_dimensions.length) return false;
  const required = item.required_dimensions.length
    ? item.required_dimensions
    : item.applicable_dimensions;
  return required.length > 0 && required.every(dimension => item.evidence_dimensions.includes(dimension));
}

export function applyCompetencyOutcome(planInput, competencyId, outcome = {}) {
  const plan = normalizeCompetencyPlan(planInput);
  const item = plan.items.find(entry => entry.id === competencyId);
  if (!item) throw new Error("Unknown competency.");
  if (["closed", "skipped", "not_applicable"].includes(item.status)) {
    throw new Error("Cannot apply an outcome to a terminal competency.");
  }

  const intent = clean(outcome.intent, 60);
  const answerStatus = clean(outcome.answer_status, 40);
  const turnIndex = clampInt(outcome.turn_index, 0, Number.MAX_SAFE_INTEGER, 0);

  // Social, navigation, and meta-conversation turns do not consume question budget.
  if (INTENTS_WITHOUT_ANSWER.has(intent) || ["pause", "end"].includes(intent)) {
    return plan;
  }

  if (intent === "skip_question" || intent === "change_topic" || intent === "change_professional_direction") {
    item.status = "skipped";
    item.last_question_turn = turnIndex || item.last_question_turn;
    item.parked_reason = "Candidate chose to move on.";
    return plan;
  }

  if (answerStatus === "not_assessed" && intent !== "say_does_not_know") {
    return plan;
  }

  item.questions_asked = Math.min(20, item.questions_asked + 1);
  item.last_question_turn = turnIndex || item.last_question_turn;
  item.evidence_dimensions = normalizeDimensions([
    ...item.evidence_dimensions,
    ...normalizeDimensions(outcome.evidence_dimensions)
  ]);

  if (intent === "say_does_not_know") {
    item.status = "parked";
    item.parked_reason = "Candidate reported not knowing or not having this experience.";
    return plan;
  }

  if (answerStatus === "needs_clarification") {
    item.clarification_count = Math.min(10, item.clarification_count + 1);
    if (item.clarification_count <= item.clarification_budget) {
      item.status = "needs_clarification";
    } else {
      item.status = "parked";
      item.parked_reason = "Clarification budget reached without sufficient evidence.";
    }
    return plan;
  }

  if (answerStatus !== "assessed") {
    item.status = "parked";
    item.parked_reason = "The answer could not be assessed.";
    return plan;
  }

  const decision = DECISIONS.has(outcome.decision) ? outcome.decision : "move_on";
  if (decision === "clarify" && item.clarification_count < item.clarification_budget) {
    item.clarification_count += 1;
    item.status = "needs_clarification";
    return plan;
  }

  if (decision === "close" && hasRequiredEvidence(item)) {
    item.status = "closed";
    item.closed_at_turn = turnIndex;
    item.close_reason = clean(outcome.close_reason, 240) || "Required evidence was collected.";
    item.parked_reason = "";
    return plan;
  }

  // Never silently close a competency because the model says evidence is sufficient
  // when the required evidence dimensions are not actually present.
  item.status = "parked";
  item.parked_reason = decision === "close"
    ? "Closure was rejected because required evidence dimensions are missing."
    : clean(outcome.parked_reason, 240) || "Move on and revisit only after other competencies are covered.";
  return plan;
}

export function selectNextCompetency(planInput, options = {}) {
  const plan = normalizeCompetencyPlan(planInput);
  const excluded = new Set(Array.isArray(options.exclude_ids) ? options.exclude_ids : []);
  const currentId = clean(options.current_id, 60);
  const current = currentId
    ? plan.items.find(item => item.id === currentId && item.required &&
        !excluded.has(item.id) && ["in_progress", "needs_clarification"].includes(item.status))
    : null;
  if (current) return { id: current.id, name: current.name, status: current.status };

  const eligible = plan.items.filter(item =>
    item.required &&
    !excluded.has(item.id) &&
    ["not_started", "parked"].includes(item.status) &&
    item.questions_asked < item.question_budget
  );
  eligible.sort((a, b) =>
    (a.status === b.status ? 0 : a.status === "not_started" ? -1 : 1) ||
    b.priority - a.priority ||
    a.id.localeCompare(b.id)
  );
  const next = eligible[0] || null;
  return next ? { id: next.id, name: next.name, status: next.status } : null;
}

export function reopenCompetency(planInput, competencyId, options = {}) {
  const plan = normalizeCompetencyPlan(planInput);
  const item = plan.items.find(entry => entry.id === competencyId);
  if (!item) throw new Error("Unknown competency.");
  if (item.status !== "closed") throw new Error("Only a closed competency can be reopened.");
  const reason = clean(options.reason, 240);
  if (!reason || !["material_new_evidence", "material_contradiction"].includes(options.reason_code)) {
    throw new Error("Reopening requires material new evidence or a material contradiction.");
  }
  item.status = "in_progress";
  item.reopen_count = Math.min(10, item.reopen_count + 1);
  item.close_reason = "";
  item.parked_reason = "";
  item.last_question_turn = clampInt(options.turn_index, 0, Number.MAX_SAFE_INTEGER, item.last_question_turn);
  item.reopen_reason = reason;
  return plan;
}

export const competencyProgressionEnums = Object.freeze({
  dimensions: [...DIMENSIONS],
  statuses: [...STATUSES],
  decisions: [...DECISIONS]
});
