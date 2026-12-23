const PHASES = new Set([
  "context",
  "skill_discovery",
  "role_clarification",
  "specialist_exploration",
  "evidence_review"
]);
const DIMENSIONS = ["theory", "reasoning", "practical", "responsibility"];
import { mergeCompetencyPlan } from "./competency-runtime.mjs";
const CONTEXT_FIELDS = new Set([
  "current_work",
  "target_role",
  "work_setting",
  "responsibilities",
  "decision_authority"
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
    work_country: null,
    candidate_context: {
      current_work: null,
      target_role: null,
      work_setting: null,
      responsibilities: [],
      decision_authority: null
    },
    skills: [],
    confirmed_facts: [],
    unverified_claims: [],
    contradictions: [],
    open_questions: [],
    asked_questions: [],
    conversation_control: { turn_intents: [], question_events: [], current_question_id: null },
    competency_plan: { schema_version: 1, items: [], current_id: null },
    competency_planner: { status: "not_started", evidence_count: 0, attempted_turn: 0 },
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
  state.work_country = cleanText(raw.work_country, 80) || null;

  if (isRecord(raw.candidate_context)) {
    for (const field of ["current_work", "target_role", "work_setting", "decision_authority"]) {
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
    ? raw.asked_questions.slice(-20).flatMap((item, index) => {
        if (!isRecord(item)) return [];
        const text = cleanText(item.text, 500);
        if (!text) return [];
        const status = ["pending", "completed", "needs_clarification", "not_assessed", "skipped", "parked"].includes(item.status)
          ? item.status
          : "pending";
        return [{
          question_id: cleanText(item.question_id, 100) || "legacy_q_" + String(Number.isInteger(item.turn_index) && item.turn_index > 0 ? item.turn_index : index + 1),
          previous_texts: Array.isArray(item.previous_texts) ? item.previous_texts.map(value => cleanText(value, 1200)).filter(Boolean).slice(-5) : [],
          text,
          focus: cleanText(item.focus, 300),
          competency_id: cleanText(item.competency_id, 60) || null,
          turn_index: Number.isInteger(item.turn_index) ? item.turn_index : 0,
          status,
          answered_turn_index: Number.isInteger(item.answered_turn_index) && item.answered_turn_index > 0
            ? item.answered_turn_index
            : null
        }];
      })
    : [];
  if (isRecord(raw.conversation_control)) {
    const control = raw.conversation_control;
    state.conversation_control = {
      current_question_id: cleanText(control.current_question_id, 100) || null,
      turn_intents: Array.isArray(control.turn_intents) ? control.turn_intents.slice(-30).flatMap(item => {
        if (!isRecord(item)) return [];
        const intent = cleanText(item.intent, 60);
        if (!intent) return [];
        return [{ intent, confidence: Number.isFinite(item.confidence) ? Math.max(0, Math.min(1, item.confidence)) : 0, turn_index: Number.isInteger(item.turn_index) ? item.turn_index : 0, reason_code: cleanText(item.reason_code, 80) }];
      }) : [],
      question_events: Array.isArray(control.question_events) ? control.question_events.slice(-40).flatMap(item => {
        if (!isRecord(item)) return [];
        const question_id = cleanText(item.question_id, 100);
        const status = ["pending", "completed", "needs_clarification", "not_assessed", "skipped", "parked"].includes(item.status) ? item.status : "";
        if (!question_id || !status) return [];
        return [{ question_id, status, turn_index: Number.isInteger(item.turn_index) ? item.turn_index : 0, reason_code: cleanText(item.reason_code, 80) }];
      }) : []
    };
  }
  state.competency_plan = mergeCompetencyPlan(
    { ...(isRecord(raw.competency_plan) ? raw.competency_plan : {}), current_id: raw.competency_plan?.current_id || null },
    []
  );
  if (isRecord(raw.competency_planner)) {
    state.competency_planner = {
      status: ["not_started", "planned", "needs_more_context", "failed"].includes(raw.competency_planner.status) ? raw.competency_planner.status : "not_started",
      evidence_count: Number.isInteger(raw.competency_planner.evidence_count) ? Math.max(0, Math.min(10, raw.competency_planner.evidence_count)) : 0,
      attempted_turn: Number.isInteger(raw.competency_planner.attempted_turn) ? Math.max(0, raw.competency_planner.attempted_turn) : 0
    };
  }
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
  for (const field of ["current_work", "target_role", "work_setting", "decision_authority"]) {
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

export function mergeInterviewState(previous, patch, context) {
  if (!isRecord(patch)) throw new Error("The orchestrator did not return structured interview memory.");
  const history = Array.isArray(context?.history) ? context.history : [];
  const answerStatus = context?.answerStatus || "assessed";
  const turnIndex = Number.isInteger(context?.turnIndex) ? context.turnIndex : 0;
  const assistantReply = cleanText(context?.assistantReply, 1200);
  const state = normalizeInterviewState(previous);

  if (patch.phase !== undefined) {
    if (!PHASES.has(patch.phase)) throw new Error("The interview memory contains an invalid phase.");
    state.phase = patch.phase;
  }
  if (patch.current_focus !== undefined) {
    state.current_focus = cleanText(patch.current_focus, 300) || null;
  }

  const contextUpdates = Array.isArray(patch.context_updates) ? patch.context_updates.slice(0, 10) : [];
  for (const update of contextUpdates) {
    if (!isRecord(update) || !CONTEXT_FIELDS.has(update.field)) continue;
    const value = cleanText(update.value, 500);
    const quote = cleanText(update.evidence_quote, 500);
    const sourceTurn = findQuoteSource(quote, history, state, turnIndex);
    // Context extraction is optional memory. Discard ungrounded model records rather than failing the candidate's interview turn.
    if (!value || !quote || !sourceTurn) continue;
    if (answerStatus === "needs_clarification" && sourceTurn === turnIndex) {
      throw new Error("An unresolved answer cannot be saved as confirmed interview context.");
    }
    const item = { value, evidence_quote: quote, turn_index: sourceTurn };
    if (update.field === "responsibilities") {
      addUnique(state.candidate_context.responsibilities, item, x => x.evidence_quote.toLowerCase());
      state.candidate_context.responsibilities = state.candidate_context.responsibilities.slice(-10);
    } else {
      state.candidate_context[update.field] = item;
    }
  }

  if (patch.competency_plan !== undefined) {
    state.competency_plan = mergeCompetencyPlan(state.competency_plan, patch.competency_plan);
  }

  const skillUpdates = Array.isArray(patch.skill_updates) ? patch.skill_updates.slice(0, 12) : [];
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

  const factUpdates = Array.isArray(patch.confirmed_facts) ? patch.confirmed_facts.slice(0, 12) : [];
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

  const claimUpdates = Array.isArray(patch.unverified_claims) ? patch.unverified_claims.slice(0, 12) : [];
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

  // Maintain one stable active question across rephrasing and clarification turns.
  // Social/navigation replies do not replace the technical question the candidate is answering.
  const previousQuestion = cleanText(context?.previousQuestion, 1200);
  const intent = typeof context?.intent === "string" ? context.intent : "answer";
  const activeId = state.conversation_control.current_question_id;
  let activeEntry = activeId
    ? state.asked_questions.find(item => item.question_id === activeId && ["pending", "needs_clarification"].includes(item.status))
    : null;
  if (!activeEntry && previousQuestion) {
    const previousKey = previousQuestion.toLowerCase().replace(/[؟?!.،,:;]+/g, " ").replace(/\\s+/g, " ").trim();
    activeEntry = [...state.asked_questions].reverse().find(item => {
      const variants = [item.text, ...(Array.isArray(item.previous_texts) ? item.previous_texts : [])];
      return ["pending", "needs_clarification"].includes(item.status) && variants.some(value => value.toLowerCase().replace(/[؟?!.،,:;]+/g, " ").replace(/\\s+/g, " ").trim() === previousKey);
    }) || null;
  }

  let reuseActiveQuestion = false;
  if (activeEntry) {
    const keepOpenWithoutReplacement = ["ask_why", "small_talk_or_greeting", "pause", "end", "correct_previous_answer"].includes(intent);
    const rephraseSameQuestion = ["ask_for_simplification", "ask_for_rephrasing"].includes(intent) ||
      (intent === "answer" && answerStatus === "needs_clarification");
    if (keepOpenWithoutReplacement || rephraseSameQuestion) {
      if (rephraseSameQuestion && assistantReply && assistantReply !== activeEntry.text) {
        activeEntry.previous_texts = [...(activeEntry.previous_texts || []), activeEntry.text].slice(-5);
        activeEntry.text = assistantReply;
      }
      activeEntry.status = intent === "answer" && answerStatus === "needs_clarification" ? "needs_clarification" : "pending";
      activeEntry.answered_turn_index = intent === "answer" && answerStatus === "needs_clarification" ? turnIndex : null;
      state.conversation_control.current_question_id = activeEntry.question_id;
      reuseActiveQuestion = true;
    } else {
      activeEntry.status = answerStatus === "assessed"
        ? "completed"
        : answerStatus === "needs_clarification" ? "needs_clarification"
        : answerStatus === "skipped" ? "skipped"
        : answerStatus === "parked" ? "parked" : "not_assessed";
      activeEntry.answered_turn_index = turnIndex;
      state.conversation_control.current_question_id = null;
    }
  }

  if (assistantReply && !reuseActiveQuestion) {
    const questionId = "q_" + String(turnIndex || state.asked_questions.length + 1);
    addUnique(state.asked_questions, {
      question_id: questionId,
      previous_texts: [],
      text: assistantReply,
      focus: cleanText(patch.current_focus, 300) || state.current_focus || "",
      turn_index: turnIndex,
      status: "pending",
      answered_turn_index: null
    }, x => x.text.toLowerCase());
    const newQuestion = [...state.asked_questions].reverse().find(item => item.text === assistantReply && item.status === "pending");
    state.conversation_control.current_question_id = newQuestion?.question_id || questionId;
    state.asked_questions = state.asked_questions.slice(-20);
  }

  if (context?.intent && typeof context.intent === "string") {
    state.conversation_control.turn_intents.push({ intent: context.intent.slice(0, 60), confidence: Number.isFinite(context.intentConfidence) ? Math.max(0, Math.min(1, context.intentConfidence)) : 0, turn_index: turnIndex, reason_code: cleanText(context.intentReason, 80) });
    state.conversation_control.turn_intents = state.conversation_control.turn_intents.slice(-30);
  }
  const changedQuestion = previousQuestion ? [...state.asked_questions].reverse().find(item => item.text === previousQuestion) : null;
  if (changedQuestion?.question_id && ["assessed","needs_clarification","not_assessed","skipped","parked"].includes(answerStatus)) {
    state.conversation_control.question_events.push({ question_id: changedQuestion.question_id, status: changedQuestion.status, turn_index: turnIndex, reason_code: context?.intent || answerStatus });
    state.conversation_control.question_events = state.conversation_control.question_events.slice(-40);
  }
  state.last_processed_turn = Math.max(state.last_processed_turn, turnIndex);
  return state;
}
