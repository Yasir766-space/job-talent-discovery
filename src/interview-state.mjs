import { normalizeAssessmentTrajectory } from "./interview-trajectory.mjs";
import { normalizeInterviewLanguage } from "./interview-language.mjs";

const PHASES = new Set([
  "context",
  "skill_discovery",
  "role_clarification",
  "specialist_exploration",
  "evidence_review"
]);
const DIMENSIONS = ["theory", "reasoning", "practical", "responsibility"];
const QUESTION_GOALS = new Set(["scope", "identify", "diagnose", "decide", "execute", "verify", "explain", "other"]);
const CONTEXT_FIELDS = new Set([
  "current_work",
  "target_role",
  "work_setting",
  "responsibilities",
  "decision_authority",
  "experience_years"
]);
const INVOLVEMENT = new Set([
  "direct_execution",
  "supervision",
  "advice",
  "observation",
  "unknown"
]);
const ASSESSMENT_STATUSES = new Set([
  "early_evidence",
  "needs_clarification",
  "strong_evidence"
]);

function isRecord(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function cleanText(value, maxLength = 500) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function emptyDimensions() {
  return Object.fromEntries(DIMENSIONS.map(key => [key, { level: null, evidence: [] }]));
}

export function createEmptyInterviewState() {
  return {
    schema_version: 1,
    phase: "context",
    current_focus: null,
    preferred_language: null,
    job_analysis: {
      role_title: "",
      work_country: "",
      role_summary: "",
      competencies: []
    },
    role_intake: {
      selection_status: "unclear",
      inventory: [],
      selected_responsibility_ids: [],
      selected_responsibilities: []
    },
    candidate_context: {
      current_work: null,
      target_role: null,
      work_setting: null,
      responsibilities: [],
      decision_authority: null,
      experience_years: null
    },
    skills: [],
    confirmed_facts: [],
    unverified_claims: [],
    pending_reviews: [],
    assessment_trajectory: { version: 1, turns: [] },
    contradictions: [],
    open_questions: [],
    asked_questions: [],
    last_processed_turn: 0
  };
}

function normalizeEvidence(items) {
  if (!Array.isArray(items)) return [];
  return items.slice(-5).flatMap(item => {
    if (!isRecord(item)) return [];
    const quote = cleanText(item.quote, 300);
    if (!quote) return [];
    return [{
      quote,
      source_type: item.source_type === "scenario" ? "scenario" : "past_work",
      turn_index: Number.isInteger(item.turn_index) && item.turn_index > 0 ? item.turn_index : 0
    }];
  });
}

export function normalizeInterviewState(raw) {
  const state = createEmptyInterviewState();
  if (!isRecord(raw) || raw.schema_version !== 1) return state;

  state.phase = PHASES.has(raw.phase) ? raw.phase : "context";
  state.current_focus = cleanText(raw.current_focus, 300) || null;
  state.preferred_language = normalizeInterviewLanguage(raw.preferred_language);

  if (isRecord(raw.job_analysis)) {
    state.job_analysis.role_title = cleanText(raw.job_analysis.role_title, 160);
    state.job_analysis.work_country = cleanText(raw.job_analysis.work_country, 100);
    state.job_analysis.role_summary = cleanText(raw.job_analysis.role_summary, 500);
    if (Array.isArray(raw.job_analysis.competencies)) {
      state.job_analysis.competencies = raw.job_analysis.competencies.slice(0, 12).flatMap(item => {
        if (!isRecord(item)) return [];
        const skill_key = cleanText(item.skill_key, 60).toLowerCase();
        const skill_name = cleanText(item.skill_name, 120);
        const why_it_matters = cleanText(item.why_it_matters, 240);
        if (!/^[a-z0-9_]{2,60}$/.test(skill_key) || !skill_name) return [];
        return [{
          skill_key,
          skill_name,
          responsibility_id: cleanText(item.responsibility_id, 60).toLowerCase(),
          why_it_matters,
          priority: item.priority === "secondary" ? "secondary" : "core",
          coverage_status: ["not_tested", "partial", "sufficient", "not_applicable"].includes(item.coverage_status)
            ? item.coverage_status
            : "not_tested"
        }];
      });
    }
  }

  if (isRecord(raw.candidate_context)) {
    for (const field of ["current_work", "target_role", "work_setting", "decision_authority", "experience_years"]) {
      const item = raw.candidate_context[field];
      if (isRecord(item) && cleanText(item.value, 500) && cleanText(item.evidence_quote, 300)) {
        state.candidate_context[field] = {
          value: cleanText(item.value, 500),
          evidence_quote: cleanText(item.evidence_quote, 300),
          turn_index: Number.isInteger(item.turn_index) && item.turn_index > 0 ? item.turn_index : 0
        };
      }
    }
    if (Array.isArray(raw.candidate_context.responsibilities)) {
      state.candidate_context.responsibilities = raw.candidate_context.responsibilities
        .slice(-10)
        .flatMap(item => {
          if (!isRecord(item)) return [];
          const value = cleanText(item.value, 500);
          const evidence_quote = cleanText(item.evidence_quote, 300);
          if (!value || !evidence_quote) return [];
          return [{ value, evidence_quote, turn_index: Number.isInteger(item.turn_index) ? item.turn_index : 0 }];
        });
    }
  }

  if (isRecord(raw.role_intake)) {
    state.role_intake.selection_status = ["selected", "none", "unclear"].includes(raw.role_intake.selection_status)
      ? raw.role_intake.selection_status
      : "unclear";
    if (Array.isArray(raw.role_intake.inventory)) {
      const seenIds = new Set();
      state.role_intake.inventory = raw.role_intake.inventory.slice(0, 10).flatMap(item => {
        if (!isRecord(item)) return [];
        const id = cleanText(item.id, 60).toLowerCase();
        const label = cleanText(item.label, 160);
        if (!/^[a-z0-9][a-z0-9_-]{1,59}$/.test(id) || !label || seenIds.has(id)) return [];
        seenIds.add(id);
        return [{ id, label }];
      });
    }
    if (Array.isArray(raw.role_intake.selected_responsibility_ids)) {
      const validIds = new Set(state.role_intake.inventory.map(item => item.id));
      state.role_intake.selected_responsibility_ids = [...new Set(raw.role_intake.selected_responsibility_ids
        .filter(id => typeof id === "string" && validIds.has(id)))].slice(0, 10);
    }
    if (Array.isArray(raw.role_intake.selected_responsibilities)) {
      state.role_intake.selected_responsibilities = raw.role_intake.selected_responsibilities
        .slice(-10)
        .flatMap(item => {
          if (!isRecord(item)) return [];
          const value = cleanText(item.value, 500);
          const evidence_quote = cleanText(item.evidence_quote, 300);
          if (!value || !evidence_quote) return [];
          const id = cleanText(item.id, 60).toLowerCase();
          return [{ ...(id ? { id } : {}), value, evidence_quote, turn_index: Number.isInteger(item.turn_index) ? item.turn_index : 0 }];
        });
    }
  }

  // Migrate explicit candidate-described responsibilities from older sessions.
  if (state.role_intake.selection_status !== "none" &&
      state.role_intake.selected_responsibility_ids.length === 0 &&
      state.role_intake.selected_responsibilities.length === 0 &&
      state.candidate_context.responsibilities.length) {
    for (const item of state.candidate_context.responsibilities) {
      const id = createResponsibilityId(item.value);
      if (!state.role_intake.inventory.some(entry => entry.id === id)) {
        state.role_intake.inventory.push({ id, label: item.value });
      }
      state.role_intake.selected_responsibility_ids.push(id);
      state.role_intake.selected_responsibilities.push({ id, ...item });
    }
    state.role_intake.selection_status = "selected";
  }

  // Existing sessions created before responsibility IDs existed must remain usable.
  // Their already-active competency map is treated as the legacy authorized scope;
  // new sessions are still required to select from a persisted inventory.
  if (!isRecord(raw.role_intake) && state.job_analysis.competencies.length) {
    const legacyId = "legacy_role_scope";
    if (!state.role_intake.inventory.some(item => item.id === legacyId)) {
      state.role_intake.inventory.push({ id: legacyId, label: "Previously active role scope" });
    }
    state.role_intake.selected_responsibility_ids.push(legacyId);
    state.role_intake.selection_status = "selected";
    state.job_analysis.competencies = state.job_analysis.competencies.map(item => ({
      ...item,
      responsibility_id: legacyId
    }));
  }

  // Preserve legacy competency links only when their name maps unambiguously
  // to one candidate-selected responsibility.
  const selectedResponsibilityIds = new Set(state.role_intake.selected_responsibility_ids);
  const selectedLabels = [
    ...state.role_intake.inventory.filter(item => selectedResponsibilityIds.has(item.id)),
    ...state.role_intake.selected_responsibilities
  ];
  const normalizeScopeText = value => String(value || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  state.job_analysis.competencies = state.job_analysis.competencies.map(item => {
    if (item.responsibility_id && selectedResponsibilityIds.has(item.responsibility_id)) return item;
    if (item.responsibility_id) return item;
    const skillName = normalizeScopeText(item.skill_name);
    const matches = selectedLabels.filter(responsibility => {
      const label = normalizeScopeText(responsibility.label || responsibility.value);
      return label && skillName && (label === skillName || label.includes(skillName) || skillName.includes(label));
    });
    const fallback = matches.length === 1
      ? matches[0]
      : selectedResponsibilityIds.size === 1
        ? state.role_intake.inventory.find(entry => selectedResponsibilityIds.has(entry.id))
        : null;
    return fallback ? { ...item, responsibility_id: fallback.id } : item;
  }).filter(item => item.responsibility_id && selectedResponsibilityIds.has(item.responsibility_id));

  if (Array.isArray(raw.skills)) {
    state.skills = raw.skills.slice(-15).flatMap(skill => {
      if (!isRecord(skill) || typeof skill.skill_key !== "string" || !/^[a-z0-9_]{2,60}$/.test(skill.skill_key)) return [];
      const dimensions = emptyDimensions();
      if (isRecord(skill.dimensions)) {
        for (const dimension of DIMENSIONS) {
          const value = skill.dimensions[dimension];
          if (!isRecord(value)) continue;
          const level = Number.isInteger(value.level) && value.level >= 0 && value.level <= 4 ? value.level : null;
          dimensions[dimension] = { level, evidence: normalizeEvidence(value.evidence) };
        }
      }
      return [{
        skill_key: skill.skill_key,
        skill_name: cleanText(skill.skill_name, 100) || skill.skill_key,
        involvement: INVOLVEMENT.has(skill.involvement) ? skill.involvement : "unknown",
        dimensions,
        confidence: typeof skill.confidence === "number" ? Math.max(0, Math.min(1, skill.confidence)) : 0,
        assessment_status: ASSESSMENT_STATUSES.has(skill.assessment_status) ? skill.assessment_status : "early_evidence"
      }];
    });
  }

  const normalizeFacts = (items, key) => Array.isArray(items)
    ? items.slice(-20).flatMap(item => {
        if (!isRecord(item)) return [];
        const value = cleanText(item[key], 500);
        const evidence_quote = cleanText(item.evidence_quote, 300);
        if (!value || !evidence_quote) return [];
        return [{
          [key]: value,
          evidence_quote,
          turn_index: Number.isInteger(item.turn_index) && item.turn_index > 0 ? item.turn_index : 0,
          ...(key === "claim" ? { reason: cleanText(item.reason, 300) } : {})
        }];
      })
    : [];

  state.confirmed_facts = normalizeFacts(raw.confirmed_facts, "fact");
  state.unverified_claims = normalizeFacts(raw.unverified_claims, "claim");
  state.assessment_trajectory = normalizeAssessmentTrajectory(raw.assessment_trajectory);
  state.pending_reviews = Array.isArray(raw.pending_reviews)
    ? raw.pending_reviews.slice(-10).flatMap(item => {
        if (!isRecord(item)) return [];
        const quote = cleanText(item.quote, 500);
        const question = cleanText(item.question, 500);
        if (!quote || !question) return [];
        return [{
          quote,
          question,
          topic: cleanText(item.topic, 160),
          reason: cleanText(item.reason, 300),
          turn_index: Number.isInteger(item.turn_index) && item.turn_index > 0 ? item.turn_index : 0,
          status: item.status === "reviewed" ? "reviewed" : "pending"
        }];
      })
    : [];

  if (Array.isArray(raw.contradictions)) {
    state.contradictions = raw.contradictions.slice(-10).flatMap(item => {
      if (!isRecord(item)) return [];
      const topic = cleanText(item.topic, 200);
      const earlier_quote = cleanText(item.earlier_quote, 500);
      const latest_quote = cleanText(item.latest_quote, 500);
      if (!topic || !earlier_quote || !latest_quote) return [];
      return [{
        topic,
        earlier_quote,
        latest_quote,
        earlier_turn: Number.isInteger(item.earlier_turn) ? item.earlier_turn : 0,
        latest_turn: Number.isInteger(item.latest_turn) ? item.latest_turn : 0,
        resolved: item.resolved === true
      }];
    });
  }

  state.open_questions = Array.isArray(raw.open_questions)
    ? [...new Set(raw.open_questions.map(item => cleanText(item, 300)).filter(Boolean))].slice(0, 15)
    : [];
  state.asked_questions = Array.isArray(raw.asked_questions)
    ? raw.asked_questions.slice(-20).flatMap(item => {
        if (!isRecord(item)) return [];
        const text = cleanText(item.text, 500);
        if (!text) return [];
        const status = ["pending", "completed", "needs_clarification", "not_assessed"].includes(item.status)
          ? item.status
          : "pending";
        return [{
          text,
          focus: cleanText(item.focus, 300),
          question_goal: QUESTION_GOALS.has(item.question_goal) ? item.question_goal : "other",
          turn_index: Number.isInteger(item.turn_index) ? item.turn_index : 0,
          status,
          answered_turn_index: Number.isInteger(item.answered_turn_index) && item.answered_turn_index > 0
            ? item.answered_turn_index
            : null
        }];
      })
    : [];
  state.last_processed_turn = Number.isInteger(raw.last_processed_turn) && raw.last_processed_turn >= 0
    ? raw.last_processed_turn
    : 0;
  return state;
}

function findQuoteSource(quote, history, previousState, currentTurnIndex) {
  if (!quote) return null;
  const messages = Array.isArray(history) ? history : [];
  const recentUserCount = messages.filter(message => message?.role === "user" && typeof message.content === "string").length;
  let userTurn = Math.max(0, (Number.isInteger(currentTurnIndex) ? currentTurnIndex : recentUserCount) - recentUserCount);
  for (const message of messages) {
    if (message?.role !== "user" || typeof message.content !== "string") continue;
    userTurn += 1;
    if (message.content.includes(quote)) return userTurn;
  }

  const state = isRecord(previousState) ? previousState : {};
  const storedQuotes = [];
  const context = isRecord(state.candidate_context) ? state.candidate_context : {};
  for (const field of ["current_work", "target_role", "work_setting", "decision_authority", "experience_years"]) {
    const item = context[field];
    if (isRecord(item)) storedQuotes.push({ quote: item.evidence_quote, turn_index: item.turn_index });
  }
  if (Array.isArray(context.responsibilities)) {
    for (const item of context.responsibilities) if (isRecord(item)) storedQuotes.push({ quote: item.evidence_quote, turn_index: item.turn_index });
  }
  if (Array.isArray(state.skills)) {
    for (const skill of state.skills) {
      if (!isRecord(skill) || !isRecord(skill.dimensions)) continue;
      for (const dimension of DIMENSIONS) {
        const evidence = skill.dimensions[dimension]?.evidence;
        if (Array.isArray(evidence)) {
          for (const item of evidence) if (isRecord(item)) storedQuotes.push({ quote: item.quote, turn_index: item.turn_index });
        }
      }
    }
  }
  for (const listName of ["confirmed_facts", "unverified_claims"]) {
    if (Array.isArray(state[listName])) {
      for (const item of state[listName]) if (isRecord(item)) storedQuotes.push({ quote: item.evidence_quote, turn_index: item.turn_index });
    }
  }
  if (Array.isArray(state.pending_reviews)) {
    for (const item of state.pending_reviews) storedQuotes.push({ quote: item.quote, turn_index: item.turn_index });
  }
  if (Array.isArray(state.contradictions)) {
    for (const item of state.contradictions) {
      if (!isRecord(item)) continue;
      storedQuotes.push({ quote: item.earlier_quote, turn_index: item.earlier_turn });
      storedQuotes.push({ quote: item.latest_quote, turn_index: item.latest_turn });
    }
  }
  const match = storedQuotes.find(item => item.quote === quote && Number.isInteger(item.turn_index) && item.turn_index > 0);
  return match ? match.turn_index : null;
}

function addUnique(list, item, keyFn) {
  const key = keyFn(item);
  if (!list.some(existing => keyFn(existing) === key)) list.push(item);
}

function createResponsibilityId(value) {
  const text = String(value || "").trim().toLowerCase();
  const asciiSlug = text.normalize("NFKD").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 50);
  const unicodeSlug = Array.from(text).map(char => char.codePointAt(0).toString(16)).join("_").slice(0, 50);
  return "custom_" + (asciiSlug || unicodeSlug || "responsibility");
}

export function mergeInterviewState(previous, patch, context) {
  if (!isRecord(patch)) throw new Error("The orchestrator did not return structured interview memory.");
  const history = Array.isArray(context?.history) ? context.history : [];
  const answerStatus = context?.answerStatus || "assessed";
  const turnIndex = Number.isInteger(context?.turnIndex) ? context.turnIndex : 0;
  const assistantReply = cleanText(context?.assistantReply, 1200);
  const state = normalizeInterviewState(previous);

  if (patch.preferred_language !== undefined) {
    state.preferred_language = normalizeInterviewLanguage(patch.preferred_language);
  }

  if (patch.phase !== undefined) {
    if (!PHASES.has(patch.phase)) throw new Error("The interview memory contains an invalid phase.");
    state.phase = patch.phase;
  }
  if (patch.current_focus !== undefined) {
    state.current_focus = cleanText(patch.current_focus, 300) || null;
  }

  if (isRecord(patch.job_analysis)) {
    const roleTitle = cleanText(patch.job_analysis.role_title, 160);
    const workCountry = cleanText(patch.job_analysis.work_country, 100);
    const roleSummary = cleanText(patch.job_analysis.role_summary, 500);
    if (patch.job_analysis.reset_competencies === true) {
      state.job_analysis.role_title = "";
      state.job_analysis.role_summary = "";
      state.job_analysis.competencies = [];
      state.candidate_context.target_role = null;
      state.role_intake.selection_status = "none";
      state.role_intake.selected_responsibility_ids = [];
      state.role_intake.selected_responsibilities = [];
      state.assessment_trajectory = { version: 1, turns: [] };
    }
    if (roleTitle) state.job_analysis.role_title = roleTitle;
    if (workCountry) state.job_analysis.work_country = workCountry;
    if (roleSummary) state.job_analysis.role_summary = roleSummary;
    if (Array.isArray(patch.job_analysis.competencies)) {
      const byKey = new Map(
        patch.job_analysis.reset_competencies === true
          ? []
          : state.job_analysis.competencies.map(item => [item.skill_key, item])
      );
      for (const item of patch.job_analysis.competencies.slice(0, 12)) {
        if (!isRecord(item)) continue;
        const skill_key = cleanText(item.skill_key, 60).toLowerCase();
        const skill_name = cleanText(item.skill_name, 120);
        const why_it_matters = cleanText(item.why_it_matters, 240);
        if (!/^[a-z0-9_]{2,60}$/.test(skill_key) || !skill_name) continue;
        const prior = byKey.get(skill_key);
        byKey.set(skill_key, {
          skill_key,
          skill_name,
          responsibility_id: cleanText(item.responsibility_id, 60).toLowerCase() || prior?.responsibility_id || "",
          why_it_matters: why_it_matters || prior?.why_it_matters || "",
          priority: item.priority === "secondary" ? "secondary" : prior?.priority || "core",
          coverage_status: ["not_tested", "partial", "sufficient", "not_applicable"].includes(item.coverage_status)
            ? item.coverage_status
            : prior?.coverage_status || "not_tested"
        });
      }
      state.job_analysis.competencies = [...byKey.values()].slice(0, 12);
    }
  }

  if (isRecord(patch.role_intake)) {
    const intake = patch.role_intake;
    const requestedStatus = ["selected", "none", "unclear"].includes(intake.selection_status)
      ? intake.selection_status
      : state.role_intake.selection_status;
    // Inventory creation and candidate selection must happen on separate turns.
    if (requestedStatus !== "selected" && Array.isArray(intake.inventory)) {
      const seenIds = new Set();
      state.role_intake.inventory = intake.inventory.slice(0, 10).flatMap(item => {
        if (!isRecord(item)) return [];
        const id = cleanText(item.id, 60).toLowerCase();
        const label = cleanText(item.label, 160);
        if (!/^[a-z0-9][a-z0-9_-]{1,59}$/.test(id) || !label || seenIds.has(id)) return [];
        seenIds.add(id);
        return [{ id, label }];
      });
    }
    if (requestedStatus === "none") {
      state.role_intake.selection_status = "none";
      state.role_intake.selected_responsibility_ids = [];
      state.role_intake.selected_responsibilities = [];
    } else if (requestedStatus === "selected") {
      const allowed = new Map(state.role_intake.inventory.map(item => [item.id, item]));
      const ids = Array.isArray(intake.selected_responsibility_ids)
        ? [...new Set(intake.selected_responsibility_ids.filter(id => typeof id === "string" && allowed.has(id)))].slice(0, 10)
        : [];
      const latestAnswer = [...history].reverse().find(message => message?.role === "user" && typeof message.content === "string")?.content || "";
      if (ids.length && latestAnswer.trim()) {
        state.role_intake.selected_responsibility_ids = ids;
        state.role_intake.selected_responsibilities = ids.map(id => ({
          id,
          value: allowed.get(id).label,
          evidence_quote: latestAnswer.trim().slice(0, 300),
          turn_index: turnIndex
        }));
        state.role_intake.selection_status = "selected";
      } else if (!state.role_intake.selected_responsibilities.length) {
        state.role_intake.selection_status = "unclear";
      }
    } else if (requestedStatus === "unclear") {
      state.role_intake.selection_status = "unclear";
    }
  }

  const contextUpdates = Array.isArray(patch.context_updates) ? patch.context_updates.slice(0, 10) : [];
  for (const update of contextUpdates) {
    if (!isRecord(update) || !CONTEXT_FIELDS.has(update.field)) continue;
    const value = cleanText(update.value, 500);
    const quote = cleanText(update.evidence_quote, 500);
    const sourceTurn = findQuoteSource(quote, history, state, turnIndex);
    if (!value || !quote || !sourceTurn) throw new Error("Interview context memory must cite an exact candidate statement.");
    if (answerStatus === "needs_clarification" && sourceTurn === turnIndex) {
      throw new Error("An unresolved answer cannot be saved as confirmed interview context.");
    }
    const item = { value, evidence_quote: quote, turn_index: sourceTurn };
    if (update.field === "responsibilities") {
      addUnique(state.candidate_context.responsibilities, item, x => `${x.value.toLowerCase()}|${x.evidence_quote.toLowerCase()}`);
      state.candidate_context.responsibilities = state.candidate_context.responsibilities.slice(-10);
      addUnique(state.role_intake.selected_responsibilities, item, x => `${x.value.toLowerCase()}|${x.evidence_quote.toLowerCase()}`);
      state.role_intake.selected_responsibilities = state.role_intake.selected_responsibilities.slice(-10);
      const customId = createResponsibilityId(value);
      if (!state.role_intake.inventory.some(entry => entry.id === customId)) {
        state.role_intake.inventory = [...state.role_intake.inventory.filter(entry => entry.id !== customId), { id: customId, label: value }].slice(-10);
      }
      if (!state.role_intake.selected_responsibility_ids.includes(customId)) {
        state.role_intake.selected_responsibility_ids = [...state.role_intake.selected_responsibility_ids, customId].slice(-10);
      }
      state.role_intake.selection_status = "selected";
    } else {
      state.candidate_context[update.field] = item;
    }
  }

  const selectedIdsAfterContext = new Set(state.role_intake.selected_responsibility_ids);
  state.job_analysis.competencies = state.job_analysis.competencies
    .filter(item => item.responsibility_id && selectedIdsAfterContext.has(item.responsibility_id));

  const skillUpdates = answerStatus === "not_assessed" ? [] : (Array.isArray(patch.skill_updates) ? patch.skill_updates.slice(0, 12) : []);
  for (const update of skillUpdates) {
    if (!isRecord(update)) continue;
    // The model can occasionally emit a malformed optional skill record.
    // Normalize harmless key formatting differences, then skip only that record
    // if its identity or dimension is still invalid; never fail the whole turn.
    const rawKey = typeof update.skill_key === "string" ? update.skill_key.trim().toLowerCase() : "";
    const key = rawKey.replace(/[\s-]+/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "");
    const name = cleanText(update.skill_name, 100);
    const dimension = update.dimension;
    const level = update.level === null ? null : update.level;
    const quote = cleanText(update.evidence_quote, 500);
    const sourceType = update.source_type === "scenario" ? "scenario" : update.source_type === "past_work" ? "past_work" : "";
    const sourceTurn = findQuoteSource(quote, history, state, turnIndex);
    if (!/^[a-z0-9_]{2,60}$/.test(key) || !name || !DIMENSIONS.includes(dimension)) {
      continue;
    }
    if (level === null) continue;
    // Skill evidence is optional memory. A malformed model-generated record
    // must be discarded without failing an otherwise valid interview turn.
    // Keep the evidence gate strict: only valid levels and exact candidate quotes
    // can enter the structured skill profile.
    if (!Number.isInteger(level) || level < 0 || level > 4 || !quote || !sourceTurn || !sourceType) {
      continue;
    }
    if (answerStatus === "needs_clarification" && sourceTurn === turnIndex) {
      throw new Error("An unresolved answer cannot be saved as positive skill evidence.");
    }
    if (sourceType === "scenario" && ["practical", "responsibility"].includes(dimension)) {
      throw new Error("A hypothetical scenario cannot establish past practical execution or responsibility.");
    }

    let skill = state.skills.find(item => item.skill_key === key);
    if (!skill) {
      skill = {
        skill_key: key,
        skill_name: name,
        involvement: "unknown",
        dimensions: emptyDimensions(),
        confidence: 0,
        assessment_status: "early_evidence"
      };
      state.skills.push(skill);
    }
    skill.skill_name = name;
    if (INVOLVEMENT.has(update.involvement)) skill.involvement = update.involvement;
    const skillPosition = state.skills.indexOf(skill);
    if (skillPosition >= 0) state.skills.splice(skillPosition, 1);
    state.skills.push(skill);
    const evidence = skill.dimensions[dimension].evidence;
    addUnique(evidence, { quote, source_type: sourceType, turn_index: sourceTurn }, x => x.quote.toLowerCase());
    skill.dimensions[dimension] = {
      level,
      evidence: evidence.slice(-5)
    };
    if (typeof update.confidence === "number") {
      skill.confidence = Math.max(0, Math.min(1, update.confidence));
    }
    if (ASSESSMENT_STATUSES.has(update.assessment_status)) {
      skill.assessment_status = update.assessment_status;
    }
  }
  state.skills = state.skills.slice(-15);

  const factUpdates = answerStatus === "not_assessed" ? [] : (Array.isArray(patch.confirmed_facts) ? patch.confirmed_facts.slice(0, 12) : []);
  for (const item of factUpdates) {
    if (!isRecord(item)) continue;
    const fact = cleanText(item.fact, 500);
    const quote = cleanText(item.evidence_quote, 300);
    const sourceTurn = findQuoteSource(quote, history, state, turnIndex);
    // Confirmed facts are optional memory. If the model supplies a paraphrase,
    // assistant quote, or quote that cannot be traced to a candidate turn, discard
    // that fact rather than failing the entire interview response. Evidence remains
    // strict: only an exact candidate quote can enter confirmed_facts.
    if (!fact || !quote || !sourceTurn) continue;
    if (answerStatus === "needs_clarification" && sourceTurn === turnIndex) continue;
    addUnique(state.confirmed_facts, { fact, evidence_quote: quote, turn_index: sourceTurn }, x => x.evidence_quote.toLowerCase());
  }
  state.confirmed_facts = state.confirmed_facts.slice(-20);

  const claimUpdates = answerStatus === "not_assessed" ? [] : (Array.isArray(patch.unverified_claims) ? patch.unverified_claims.slice(0, 12) : []);
  for (const item of claimUpdates) {
    if (!isRecord(item)) continue;
    const claim = cleanText(item.claim, 500);
    const quote = cleanText(item.evidence_quote, 300);
    const reason = cleanText(item.reason, 300);
    const sourceTurn = findQuoteSource(quote, history, state, turnIndex);
    if (!claim || !quote || !sourceTurn) throw new Error("Unverified claims must cite exact candidate statements.");
    addUnique(state.unverified_claims, { claim, evidence_quote: quote, reason, turn_index: sourceTurn }, x => x.evidence_quote.toLowerCase());
  }
  state.unverified_claims = state.unverified_claims.slice(-20);

  const resolvedPendingReviews = Array.isArray(patch.resolved_pending_reviews) ? patch.resolved_pending_reviews.slice(0, 5) : [];
  for (const item of resolvedPendingReviews) {
    if (!isRecord(item)) continue;
    const quote = cleanText(item.quote, 500);
    const question = cleanText(item.question, 500);
    if (!quote || !question) continue;
    const pending = [...state.pending_reviews].reverse().find(entry =>
      entry.status !== "reviewed" && entry.quote === quote && entry.question === question
    );
    if (pending) pending.status = "reviewed";
  }

  const pendingReviewUpdates = Array.isArray(patch.pending_reviews) ? patch.pending_reviews.slice(0, 5) : [];
  for (const item of pendingReviewUpdates) {
    if (!isRecord(item)) continue;
    const quote = cleanText(item.quote, 500);
    const question = cleanText(item.question, 500);
    const sourceTurn = findQuoteSource(quote, history, state, turnIndex);
    if (!quote || !question || !sourceTurn) continue;
    const entry = {
      quote,
      question,
      topic: cleanText(item.topic, 160),
      reason: cleanText(item.reason, 300),
      turn_index: sourceTurn,
      status: "pending"
    };
    addUnique(state.pending_reviews, entry, x => x.quote.toLowerCase() + "|" + x.question.toLowerCase());
  }
  state.pending_reviews = state.pending_reviews.slice(-10);

  const contradictionUpdates = Array.isArray(patch.contradictions) ? patch.contradictions.slice(0, 8) : [];
  for (const item of contradictionUpdates) {
    if (!isRecord(item)) continue;
    const topic = cleanText(item.topic, 200);
    const earlierQuote = cleanText(item.earlier_quote, 500);
    const latestQuote = cleanText(item.latest_quote, 500);
    const earlierTurn = findQuoteSource(earlierQuote, history, state, turnIndex);
    const latestTurn = findQuoteSource(latestQuote, history, state, turnIndex);
    if (!topic || !earlierTurn || !latestTurn || earlierTurn >= latestTurn) {
      throw new Error("Contradictions must cite two distinct candidate statements in chronological order.");
    }
    const contradictionKey = topic.toLowerCase() + "|" + earlierQuote.toLowerCase() + "|" + latestQuote.toLowerCase();
    const existingContradiction = state.contradictions.find(x =>
      x.topic.toLowerCase() + "|" + x.earlier_quote.toLowerCase() + "|" + x.latest_quote.toLowerCase() === contradictionKey
    );
    if (existingContradiction) {
      existingContradiction.resolved = item.resolved === true;
    } else {
      state.contradictions.push({
        topic,
        earlier_quote: earlierQuote,
        latest_quote: latestQuote,
        earlier_turn: earlierTurn,
        latest_turn: latestTurn,
        resolved: item.resolved === true
      });
    }
  }
  state.contradictions = state.contradictions.slice(-10);

  if (Array.isArray(patch.open_questions)) {
    state.open_questions = [...new Set(patch.open_questions.map(item => cleanText(item, 300)).filter(Boolean))].slice(0, 15);
  }

  // Resolve the question that elicited the latest candidate answer before
  // recording the next interviewer question. Accepted answers close that
  // question; clarification turns keep it open without losing its history.
  const previousQuestion = cleanText(context?.previousQuestion, 1200);
  if (previousQuestion) {
    const previousKey = previousQuestion.toLowerCase().replace(/[؟?!.،,:;]+/g, " ").replace(/\s+/g, " ").trim();
    const previousEntry = [...state.asked_questions].reverse().find(item => {
      const key = item.text.toLowerCase().replace(/[؟?!.،,:;]+/g, " ").replace(/\s+/g, " ").trim();
      return key === previousKey;
    });
    if (previousEntry) {
      previousEntry.status = answerStatus === "assessed"
        ? "completed"
        : answerStatus === "needs_clarification" ? "needs_clarification" : "not_assessed";
      previousEntry.answered_turn_index = turnIndex;
    }
  }

  if (assistantReply) {
    addUnique(state.asked_questions, {
      text: assistantReply,
      focus: cleanText(patch.current_focus, 300) || state.current_focus || "",
      question_goal: QUESTION_GOALS.has(context?.questionGoal) ? context.questionGoal : "other",
      turn_index: turnIndex,
      status: "pending",
      answered_turn_index: null
    }, x => x.text.toLowerCase());
    state.asked_questions = state.asked_questions.slice(-20);
  }
  state.last_processed_turn = Math.max(state.last_processed_turn, turnIndex);
  return state;
}
