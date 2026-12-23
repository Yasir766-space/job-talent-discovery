import {
  applyCompetencyOutcome,
  normalizeCompetencyPlan,
  selectNextCompetency,
  startCompetency
} from "./competency-progression.mjs";

const DIMENSIONS = ["theory", "reasoning", "practical", "responsibility"];
const clean = (value, max = 200) => typeof value === "string" ? value.trim().slice(0, max) : "";

function completionState(planInput) {
  const plan = normalizeCompetencyPlan(planInput);
  const required = plan.items.filter(item => item.required);
  if (!required.length) {
    return {
      completed: false,
      incomplete: plan.items.length > 0,
      completion_status: plan.items.length ? "no_required_competencies" : "empty_plan"
    };
  }
  const resolved = required.every(item => ["closed", "not_applicable"].includes(item.status));
  return {
    completed: resolved,
    incomplete: !resolved,
    completion_status: resolved ? "complete" : "incomplete"
  };
}

export function resetCompetencyPlanForRoleCorrection(stateInput) {
  const state = stateInput && typeof stateInput === "object" ? stateInput : {};
  state.competency_plan = { schema_version: 1, items: [], current_id: null };
  state.competency_planner = { status: "not_started", evidence_count: 0, attempted_turn: 0 };
  if (Array.isArray(state.asked_questions)) {
    state.asked_questions = state.asked_questions.map(question =>
      question && question.status === "pending"
        ? { ...question, competency_id: null }
        : question
    );
  }
  return state;
}

function normalizeProposedItem(item) {
  if (!item || typeof item !== "object" || Array.isArray(item)) return null;
  const id = clean(item.id, 60).toLowerCase().replace(/[\s-]+/g, "_");
  const name = clean(item.name, 120);
  if (!/^[a-z0-9_]{2,60}$/.test(id) || !name) return null;
  const aliases = Array.isArray(item.aliases)
    ? [...new Set(item.aliases.filter(value => typeof value === "string").map(value => clean(value, 80)).filter(Boolean))].slice(0, 8)
    : [];
  const question_focus = clean(item.question_focus, 180);
  const applicable = Array.isArray(item.applicable_dimensions)
    ? [...new Set(item.applicable_dimensions.filter(value => DIMENSIONS.includes(value)))]
    : [...DIMENSIONS];
  const required = Array.isArray(item.required_dimensions)
    ? [...new Set(item.required_dimensions.filter(value => DIMENSIONS.includes(value) && applicable.includes(value)))]
    : [...applicable];
  return {
    id, name, aliases, question_focus,
    priority: Number.isInteger(item.priority) ? Math.max(0, Math.min(100, item.priority)) : 50,
    required: item.required !== false,
    applicable_dimensions: applicable,
    required_dimensions: required,
    question_budget: Number.isInteger(item.question_budget) ? Math.max(1, Math.min(6, item.question_budget)) : 3,
    clarification_budget: Number.isInteger(item.clarification_budget) ? Math.max(0, Math.min(3, item.clarification_budget)) : 1
  };
}

// Model metadata can be merged, but lifecycle status, counters, evidence and selection remain server-owned.
export function mergeCompetencyPlan(existingInput, proposedInput) {
  const existing = normalizeCompetencyPlan(existingInput);
  const proposed = Array.isArray(proposedInput) ? proposedInput : Array.isArray(proposedInput?.items) ? proposedInput.items : [];
  const byId = new Map(existing.items.map(item => [item.id, item]));
  const merged = existing.items.map(item => ({ ...item }));
  for (const raw of proposed.slice(0, 30)) {
    const candidate = normalizeProposedItem(raw);
    if (!candidate) continue;
    const prior = byId.get(candidate.id);
    if (prior) {
      const index = merged.findIndex(item => item.id === candidate.id);
      const metadataLocked = prior.status !== "not_started";
      merged[index] = {
        ...prior,
        name: candidate.name,
        aliases: metadataLocked ? prior.aliases : candidate.aliases,
        question_focus: metadataLocked ? prior.question_focus : candidate.question_focus,
        priority: metadataLocked ? prior.priority : candidate.priority,
        required: metadataLocked ? prior.required : candidate.required,
        applicable_dimensions: metadataLocked ? prior.applicable_dimensions : candidate.applicable_dimensions,
        required_dimensions: metadataLocked ? prior.required_dimensions : candidate.required_dimensions,
        question_budget: metadataLocked ? prior.question_budget : candidate.question_budget,
        clarification_budget: metadataLocked ? prior.clarification_budget : candidate.clarification_budget
      };
    } else {
      merged.push({
        ...candidate, evidence_dimensions: [], status: "not_started", questions_asked: 0,
        clarification_count: 0, last_question_turn: 0, closed_at_turn: 0, reopen_count: 0,
        close_reason: "", parked_reason: "", reopen_reason: ""
      });
    }
  }
  const normalized = normalizeCompetencyPlan({ schema_version: 1, items: merged });
  const currentId = clean(existingInput?.current_id, 60);
  normalized.current_id = normalized.items.some(item =>
    item.id === currentId && ["in_progress", "needs_clarification"].includes(item.status)
  ) ? currentId : null;
  return normalized;
}

// Evidence dimensions are accepted only from exact-quote-validated interview memory.
export function deriveVerifiedEvidenceDimensions(skills = []) {
  const dimensions = new Set();
  for (const skill of Array.isArray(skills) ? skills : []) {
    if (!skill || typeof skill !== "object") continue;
    for (const dimension of DIMENSIONS) {
      const evidence = skill.dimensions?.[dimension]?.evidence;
      if (Array.isArray(evidence) && evidence.some(item =>
        typeof item?.quote === "string" && item.quote.trim().length > 0 &&
        Number.isInteger(item.turn_index) && item.turn_index > 0
      )) dimensions.add(dimension);
    }
  }
  return [...dimensions];
}

export function progressCompetencyPlan(planInput, outcome = {}) {
  let plan = normalizeCompetencyPlan(planInput);
  plan.current_id = clean(planInput?.current_id, 60) || null;
  if (!plan.current_id) {
    const first = selectNextCompetency(plan);
    if (!first) return { plan, current: null, next: null, ...completionState(plan) };
    plan = startCompetency(plan, first.id, outcome.turn_index || 0);
    plan.current_id = first.id;
  }

  const currentId = plan.current_id;
  const applied = applyCompetencyOutcome(plan, currentId, {
    ...outcome,
    evidence_dimensions: Array.isArray(outcome.verified_evidence_dimensions)
      ? outcome.verified_evidence_dimensions.filter(value => DIMENSIONS.includes(value))
      : []
  });
  const item = applied.items.find(entry => entry.id === currentId);
  const active = item && ["in_progress", "needs_clarification"].includes(item.status);
  if (active) {
    applied.current_id = currentId;
    return {
      plan: applied,
      current: { id: currentId, name: item.name, status: item.status },
      next: { id: currentId, name: item.name, status: item.status },
      completed: false,
      incomplete: false,
      completion_status: "in_progress"
    };
  }

  applied.current_id = null;
  const next = selectNextCompetency(applied);
  if (!next) return { plan: applied, current: null, next: null, ...completionState(applied) };
  const started = startCompetency(applied, next.id, outcome.turn_index || 0);
  started.current_id = next.id;
  return {
    plan: started,
    current: { id: next.id, name: next.name, status: "in_progress" },
    next: { id: next.id, name: next.name, status: "in_progress" },
    completed: false,
    incomplete: false,
    completion_status: "in_progress"
  };
}

export function bindCompetencyQuestion({ question, proposedCompetencyId, selectedCompetency, locale = "en" } = {}) {
  const proposed = clean(proposedCompetencyId, 60);
  const candidateQuestion = clean(question, 500);
  if (!selectedCompetency) return { question: candidateQuestion, matched: false, reason: "no_selected_competency" };

  // A matching ID alone is not proof that the question actually targets the skill.
  // Require the selected competency's full name to appear in the question text.
  const normalizePhrase = value => String(value || "").toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/\s+/g, " ");
  const name = clean(selectedCompetency.name, 120) || "this skill";
  const normalizedName = normalizePhrase(name);
  const normalizedQuestion = normalizePhrase(candidateQuestion);
  const acceptedPhrases = [name, ...(Array.isArray(selectedCompetency.aliases) ? selectedCompetency.aliases : [])]
    .map(normalizePhrase).filter(phrase => phrase.length >= 3);
  const phraseMatches = acceptedPhrases.some(phrase => normalizedQuestion.includes(phrase));
  if (proposed === selectedCompetency.id && phraseMatches) {
    return { question: candidateQuestion, matched: true, reason: "id_and_text_match" };
  }

  const language = String(locale || "").toLowerCase();
  const isPersian = language.startsWith("fa");
  const isTurkish = language.startsWith("tr") || language.startsWith("az");
  const focus = clean(selectedCompetency.question_focus, 180);
  const fallback = isPersian
    ? `برای ارزیابی «${name}»، ${focus ? `در موقعیت «${focus}» ` : "در یک موقعیت دشوار "}چه تصمیم یا اقدام عملی انجام می‌دهید؟`
    : isTurkish
      ? `“${name}” becerisini değerlendirmek için, ${focus ? `“${focus}” durumunda ` : "zor bir durumda "}hangi kararı veya uygulamayı yaparsınız?`
      : `To assess ${name}, ${focus ? `what would you do in this situation: ${focus}?` : "what practical decision would you make in a difficult situation?"}`;
  return {
    question: fallback,
    matched: false,
    reason: proposed !== selectedCompetency.id ? "competency_id_mismatch" : "question_text_not_grounded"
  };
}
