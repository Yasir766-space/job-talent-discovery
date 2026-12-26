import { summarizeAssessmentTrajectory } from "./interview-trajectory.mjs";

function isRecord(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function clip(value, maxLength) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function compactEvidence(items, limit = 1) {
  return Array.isArray(items) ? items.slice(-limit).flatMap(item => {
    if (!isRecord(item)) return [];
    const quote = clip(item.quote, 140);
    return quote ? [{
      quote,
      source_type: item.source_type === "scenario" ? "scenario" : "past_work",
      turn_index: Number.isInteger(item.turn_index) ? item.turn_index : 0
    }] : [];
  }) : [];
}

/**
 * Builds a bounded prompt view without mutating or truncating persisted interview data.
 * Older evidence remains in server-side memory; recent transcript turns preserve local context.
 */
export function buildOrchestratorContext({ history = [], interviewState = {}, currentQuestion = "" } = {}) {
  const state = isRecord(interviewState) ? interviewState : {};
  const context = isRecord(state.candidate_context) ? state.candidate_context : {};
  const job = isRecord(state.job_analysis) ? state.job_analysis : {};

  const recentConversation = (Array.isArray(history) ? history : [])
    .filter(item => item && ["user", "assistant"].includes(item.role) && typeof item.content === "string")
    .filter(item => !(item.role === "assistant" && clip(item.content, 1200) === clip(currentQuestion, 1200)))
    .slice(-6)
    .map(item => ({
      role: item.role,
      content: clip(item.content, 900),
      ...(item.role === "user" && ["none", "translation", "editing", "generation"].includes(item.ai_assistance)
        ? { ai_assistance: item.ai_assistance }
        : {})
    }));

  const candidateContext = {};
  for (const field of ["current_work", "target_role", "work_setting", "decision_authority"]) {
    const item = context[field];
    if (!isRecord(item)) continue;
    const value = clip(item.value, 220);
    if (!value) continue;
    candidateContext[field] = {
      value,
      evidence_quote: clip(item.evidence_quote, 180),
      turn_index: Number.isInteger(item.turn_index) ? item.turn_index : 0
    };
  }
  candidateContext.responsibilities = (Array.isArray(context.responsibilities) ? context.responsibilities : [])
    .slice(-5)
    .flatMap(item => {
      if (!isRecord(item)) return [];
      const value = clip(item.value, 160);
      return value ? [{
        value,
        evidence_quote: clip(item.evidence_quote, 140),
        turn_index: Number.isInteger(item.turn_index) ? item.turn_index : 0
      }] : [];
    });

  const skills = (Array.isArray(state.skills) ? state.skills : []).slice(-10).map(skill => {
    if (!isRecord(skill)) return null;
    const dimensions = {};
    for (const dimension of ["theory", "reasoning", "practical", "responsibility"]) {
      const item = skill.dimensions?.[dimension];
      if (!isRecord(item)) continue;
      const evidence = compactEvidence(item.evidence, 1);
      if (item.level !== null || evidence.length) {
        dimensions[dimension] = {
          level: Number.isInteger(item.level) && item.level >= 0 && item.level <= 4 ? item.level : null,
          evidence
        };
      }
    }
    return {
      skill_key: clip(skill.skill_key, 60),
      skill_name: clip(skill.skill_name, 100),
      involvement: clip(skill.involvement, 40),
      assessment_status: clip(skill.assessment_status, 40),
      dimensions
    };
  }).filter(Boolean);

  const competencies = (Array.isArray(job.competencies) ? job.competencies : []).slice(0, 12).flatMap(item => {
    if (!isRecord(item)) return [];
    const skill_key = clip(item.skill_key, 60);
    const skill_name = clip(item.skill_name, 100);
    if (!skill_key || !skill_name) return [];
    return [{
      skill_key,
      skill_name,
      why_it_matters: clip(item.why_it_matters, 140),
      priority: item.priority === "secondary" ? "secondary" : "core",
      coverage_status: clip(item.coverage_status, 30)
    }];
  });

  const compactFacts = (items, key, limit) => (Array.isArray(items) ? items : []).slice(-limit).flatMap(item => {
    if (!isRecord(item)) return [];
    const value = clip(item[key], 180);
    const evidence_quote = clip(item.evidence_quote, 140);
    return value && evidence_quote ? [{
      [key]: value,
      evidence_quote,
      turn_index: Number.isInteger(item.turn_index) ? item.turn_index : 0
    }] : [];
  });

  const askedQuestions = (Array.isArray(state.asked_questions) ? state.asked_questions : [])
    .slice(-20)
    .flatMap(item => {
      if (!isRecord(item)) return [];
      const text = clip(item.text, 180);
      return text ? [{
        text,
        focus: clip(item.focus, 100),
        question_goal: clip(item.question_goal, 24) || "other",
        status: clip(item.status, 24),
        turn_index: Number.isInteger(item.turn_index) ? item.turn_index : 0
      }] : [];
    });

  const contradictions = (Array.isArray(state.contradictions) ? state.contradictions : []).slice(-4).flatMap(item => {
    if (!isRecord(item)) return [];
    const topic = clip(item.topic, 100);
    const earlier_quote = clip(item.earlier_quote, 140);
    const latest_quote = clip(item.latest_quote, 140);
    return topic && earlier_quote && latest_quote ? [{
      topic, earlier_quote, latest_quote, resolved: item.resolved === true
    }] : [];
  });

  return {
    recentConversation,
    interviewState: {
      phase: clip(state.phase, 40) || "context",
      current_focus: clip(state.current_focus, 180) || null,
      job_analysis: {
        role_title: clip(job.role_title, 120),
        work_country: clip(job.work_country, 80),
        role_summary: clip(job.role_summary, 300),
        competencies
      },
      candidate_context: candidateContext,
      skills,
      assessment_trajectory: summarizeAssessmentTrajectory(state.assessment_trajectory),
      confirmed_facts: compactFacts(state.confirmed_facts, "fact", 6),
      unverified_claims: compactFacts(state.unverified_claims, "claim", 4),
      contradictions,
      pending_reviews: (Array.isArray(state.pending_reviews) ? state.pending_reviews : [])
        .slice(-5)
        .flatMap(item => {
          if (!isRecord(item)) return [];
          const quote = clip(item.quote, 180);
          const question = clip(item.question, 180);
          return quote && question ? [{
            quote,
            question,
            topic: clip(item.topic, 100),
            reason: clip(item.reason, 180),
            status: item.status === "reviewed" ? "reviewed" : "pending"
          }] : [];
        }),
      open_questions: (Array.isArray(state.open_questions) ? state.open_questions : [])
        .slice(-8).map(item => clip(item, 180)).filter(Boolean),
      asked_questions: askedQuestions,
      last_processed_turn: Number.isInteger(state.last_processed_turn) ? state.last_processed_turn : 0
    }
  };
}

export function rateLimitRetryDelayMs(response, attempt = 0) {
  const retryAfter = response.headers.get("retry-after");
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds)) {
      const delay = Math.ceil(seconds * 1000);
      return delay > 22000 ? null : Math.max(250, delay);
    }
    const dateDelay = Date.parse(retryAfter) - Date.now();
    if (Number.isFinite(dateDelay) && dateDelay > 0) {
      return dateDelay > 22000 ? null : Math.max(250, dateDelay);
    }
  }

  const resetValues = [
    response.headers.get("x-ratelimit-reset-requests"),
    response.headers.get("x-ratelimit-reset-tokens")
  ].filter(Boolean);
  if (resetValues.length) {
    const delays = resetValues.map(value => {
      const match = String(value).trim().match(/^(\d+(?:\.\d+)?)(ms|s|m)?$/i);
      if (!match) return null;
      const amount = Number(match[1]);
      const unit = (match[2] || "s").toLowerCase();
      return Math.ceil(amount * (unit === "ms" ? 1 : unit === "m" ? 60000 : 1000));
    }).filter(value => Number.isFinite(value) && value >= 0);
    if (delays.length) {
      const delay = Math.max(...delays);
      return delay > 22000 ? null : Math.max(250, delay);
    }
  }

  return Math.min(3000, 900 * (attempt + 1));
}


/**
 * Recognises a short, explicit request to change the interview language.
 * It deliberately rejects mixed messages so real answers are never discarded.
 */
export function detectLanguagePreferenceRequest(input) {
  if (typeof input !== "string") return null;
  const text = input.normalize("NFKC")
    .replace(/[ي]/g, "ی")
    .replace(/[ك]/g, "ک")
    .replace(/[\u064B-\u065F]/g, "")
    .replace(/[\u200C\u200D]/g, "")
    .replace(/[؟?!.,،؛;:]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase();
  if (!text || text.length > 100) return null;

  const persian = /^(?:(?:لطفا|خواهشا)\s*)?(?:(?:سوال(?:ات|ها)?|پرسش(?:ها)?)\s*(?:را|رو)?\s*)?(?:(?:میشه|میتونی|می تونی|می‌توانی|ممکنه|امکانش هست)\s*)?(?:به\s*)?(فارسی|انگلیسی|ترکی|عربی)(?:\s*زبان)?(?:\s*(?:بپرسی|بپرس|بپرسید|صحبت کن|صحبت کنی|صحبت کنید|ادامه بدی|ادامه دهید))?$/u.exec(text);
  if (persian) return { language: persian[1], locale: persian[1] };

  const english = /^(?:(?:please|could you|can you|would you)\s+)?(?:ask|speak|continue|switch|use)\s+(?:in\s+)?(persian|farsi|english|turkish|arabic)(?:\s+(?:please|from now on))?$/i.exec(text);
  if (english) return { language: english[1], locale: english[1].toLowerCase() };

  const simpleEnglish = /^(?:please\s+)?(persian|farsi|english|turkish|arabic)\s+please$/i.exec(text);
  if (simpleEnglish) return { language: simpleEnglish[1], locale: simpleEnglish[1].toLowerCase() };
  return null;
}


/**
 * Measures the UTF-8 byte length of a serialized provider request.
 * JavaScript string length is not a byte count for Persian or other multibyte text.
 */
export function measureUtf8Bytes(value) {
  const text = typeof value === "string" ? value : JSON.stringify(value ?? "");
  return new TextEncoder().encode(text).byteLength;
}

/**
 * Returns a smaller, transient orchestrator payload after a provider HTTP 413.
 * The current question and latest candidate answer are immutable across all levels.
 * Persisted interview history/state are never modified by this function.
 */
export function compactOrchestratorRequestPayload(payload, level = 1) {
  if (!isRecord(payload) || !Array.isArray(payload.messages) || ![1, 2, 3].includes(level)) return null;
  let compacted;
  try {
    compacted = JSON.parse(JSON.stringify(payload));
  } catch {
    return null;
  }

  const userMessage = [...compacted.messages].reverse().find(item => item?.role === "user" && typeof item.content === "string");
  if (!userMessage) return null;

  let context;
  try {
    context = JSON.parse(userMessage.content);
  } catch {
    return null;
  }
  if (!isRecord(context) ||
      typeof context.latest_candidate_answer !== "string" ||
      typeof context.question !== "string" ||
      !isRecord(context.existing_interview_state)) return null;

  const state = context.existing_interview_state;
  const recentLimit = level === 1 ? 3 : level === 2 ? 1 : 0;
  const recentChars = level === 1 ? 650 : 400;
  if (Array.isArray(context.earlier_conversation)) {
    context.earlier_conversation = recentLimit
      ? context.earlier_conversation.slice(-recentLimit).map(item => ({
          ...item,
          content: typeof item?.content === "string" ? item.content.slice(-recentChars) : ""
        }))
      : [];
  }

  const askedLimit = level === 1 ? 12 : level === 2 ? 8 : 6;
  if (Array.isArray(state.asked_questions)) state.asked_questions = state.asked_questions.slice(-askedLimit);

  const trajectory = state.assessment_trajectory;
  if (isRecord(trajectory)) {
    const competencyLimit = level === 1 ? 8 : level === 2 ? 5 : 3;
    const turnLimit = level === 1 ? 8 : level === 2 ? 5 : 3;
    if (Array.isArray(trajectory.by_competency)) {
      trajectory.by_competency = trajectory.by_competency.slice(0, competencyLimit);
    }
    if (Array.isArray(trajectory.recent_turns)) {
      trajectory.recent_turns = trajectory.recent_turns.slice(-turnLimit);
    }
  }

  const factLimit = level === 1 ? 4 : level === 2 ? 3 : 2;
  const claimLimit = level === 1 ? 3 : level === 2 ? 2 : 1;
  const contradictionLimit = level === 1 ? 3 : level === 2 ? 2 : 1;
  const questionLimit = level === 1 ? 6 : level === 2 ? 4 : 3;
  if (Array.isArray(state.confirmed_facts)) state.confirmed_facts = state.confirmed_facts.slice(-factLimit);
  if (Array.isArray(state.unverified_claims)) state.unverified_claims = state.unverified_claims.slice(-claimLimit);
  if (Array.isArray(state.contradictions)) state.contradictions = state.contradictions.slice(-contradictionLimit);
  if (Array.isArray(state.open_questions)) state.open_questions = state.open_questions.slice(-questionLimit);

  // Deliberately preserve the full role map, candidate responsibilities, skill evidence,
  // pending specialist reviews, current question, and latest candidate answer.
  userMessage.content = JSON.stringify(context);
  return compacted;
}
