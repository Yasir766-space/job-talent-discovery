import {
  applyCompetencyOutcome,
  normalizeCompetencyPlan,
  selectNextCompetency,
  startCompetency
} from "./competency-progression.mjs";

const DIMENSIONS = ["theory", "reasoning", "practical", "responsibility"];
const clean = (value, max = 200) => typeof value === "string" ? value.trim().slice(0, max) : "";

function normalizeProposedItem(item) {
  if (!item || typeof item !== "object" || Array.isArray(item)) return null;
  const id = clean(item.id, 60).toLowerCase().replace(/[\s-]+/g, "_");
  const name = clean(item.name, 120);
  if (!/^[a-z0-9_]{2,60}$/.test(id) || !name) return null;
  const applicable = Array.isArray(item.applicable_dimensions)
    ? [...new Set(item.applicable_dimensions.filter(value => DIMENSIONS.includes(value)))]
    : [...DIMENSIONS];
  const required = Array.isArray(item.required_dimensions)
    ? [...new Set(item.required_dimensions.filter(value => DIMENSIONS.includes(value) && applicable.includes(value)))]
    : [...applicable];
  return {
    id, name,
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
    if (!first) return { plan, current: null, next: null, completed: plan.items.length > 0 };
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
      completed: false
    };
  }

  applied.current_id = null;
  const next = selectNextCompetency(applied);
  if (!next) return { plan: applied, current: null, next: null, completed: applied.items.length > 0 };
  const started = startCompetency(applied, next.id, outcome.turn_index || 0);
  started.current_id = next.id;
  return {
    plan: started,
    current: { id: next.id, name: next.name, status: "in_progress" },
    next: { id: next.id, name: next.name, status: "in_progress" },
    completed: false
  };
}

export function bindCompetencyQuestion({ question, proposedCompetencyId, selectedCompetency, locale = "en" } = {}) {
  const proposed = clean(proposedCompetencyId, 60);
  if (!selectedCompetency || proposed === selectedCompetency.id) {
    return { question: clean(question, 500), matched: true };
  }
  const name = clean(selectedCompetency.name, 120) || "this skill";
  const language = String(locale || "").toLowerCase();
  const isPersian = language.startsWith("fa");
  const isTurkish = language.startsWith("tr") || language.startsWith("az");
  const fallback = isPersian
    ? `برای بررسی مهارت «${name}»، سخت‌ترین مسئله‌ای که شخصاً در این زمینه حل کرده‌اید چه بوده و چگونه راه‌حل را انتخاب کردید؟`
    : isTurkish
      ? `“${name}” becerisini değerlendirmek için, bu alanda bizzat çözdüğünüz en zor sorun neydi ve çözümü nasıl seçtiniz?`
      : `What is the most challenging problem you have personally solved in ${name}, and how did you choose your approach?`;
  return { question: fallback, matched: false };
}
