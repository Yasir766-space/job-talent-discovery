const AUTOMOTIVE_ELECTRICAL_TERMS = [
  /\b(?:automotive\s+)?electrical(?:\s+system|\s+diagnostics?)?\b/i,
  /\bcharging\s+system\b/i,
  /\b(?:battery|alternator)\s+(?:and|\/)\s*(?:alternator|battery)\b/i,
  /\btest(?:ing)?\s+(?:the\s+)?alternator\b/i,
  /\balternator\s+(?:output|charging|diagnostics?)\b/i,
  /\bbattery\s+light\b/i,
  /\bcharging\s+warning\s+light\b/i,
  /سیستم\s+شارژ/,
  /چراغ\s+باتری/,
  /عیب[‌ ]یابی\s+برق/

];

function normalize(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[\u200c\u200f]/g, " ")
    .replace(/[^\p{L}\p{N}_]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function focusMatchesCompetency(focus, competency) {
  const target = normalize(focus);
  if (!target) return false;
  const key = normalize(competency?.skill_key).replace(/ /g, "_");
  const name = normalize(competency?.skill_name);
  return Boolean(
    (key && (target === key || target.includes(key) || key.includes(target))) ||
    (name && (target === name || target.includes(name) || name.includes(target)))
  );
}

function isAutomotiveElectricalQuestion(question) {
  return AUTOMOTIVE_ELECTRICAL_TERMS.some(pattern => pattern.test(String(question || "")));
}

/**
 * Once specialist assessment has started, the persisted competency map is the
 * server-side record of the candidate-authorized scope. The model may suggest
 * questions and evidence, but it cannot enlarge that map on later turns.
 */
export function enforceSelectedAssessmentScope({
  previousState,
  proposedStateUpdate,
  nextFocus,
  nextQuestion,
  currentFocus
}) {
  const competencies = Array.isArray(previousState?.job_analysis?.competencies)
    ? previousState.job_analysis.competencies.filter(item => item && item.skill_key && item.skill_name)
    : [];
  const specialistPhase = previousState?.phase === "specialist_exploration" ||
    previousState?.phase === "evidence_review";

  if (!specialistPhase || competencies.length === 0) {
    return {
      enforced: false,
      nextFocus,
      nextQuestion,
      stateUpdate: proposedStateUpdate
    };
  }

  const allowedKeys = new Set(competencies.map(item => String(item.skill_key).toLowerCase()));
  const stateUpdate = {
    ...(proposedStateUpdate && typeof proposedStateUpdate === "object" ? proposedStateUpdate : {}),
    job_analysis: {
      ...(proposedStateUpdate?.job_analysis && typeof proposedStateUpdate.job_analysis === "object"
        ? proposedStateUpdate.job_analysis
        : {}),
      reset_competencies: false,
      competencies
    }
  };

  if (Array.isArray(stateUpdate.skill_updates)) {
    stateUpdate.skill_updates = stateUpdate.skill_updates.filter(item =>
      item && typeof item.skill_key === "string" && allowedKeys.has(item.skill_key.trim().toLowerCase())
    );
  }

  const roleDescriptor = String(previousState?.job_analysis?.role_title || "") + " " + String(previousState?.job_analysis?.role_summary || "");
  const automotiveRole = /automotive|vehicle|car mechanic|mechanic|مکانیک|خودرو|اتومبیل/i.test(roleDescriptor);
  const selectedElectrical = competencies.some(item =>
    /electrical|charging|alternator|battery|برق|دینام|باتری/i.test(
      String(item.skill_key || "") + " " + String(item.skill_name || "")
    )
  );
  const focusIsAuthorized = competencies.some(item => focusMatchesCompetency(nextFocus, item));
  const questionLeavesAutomotiveScope = automotiveRole && !selectedElectrical && isAutomotiveElectricalQuestion(nextQuestion);

  if (focusIsAuthorized && !questionLeavesAutomotiveScope) {
    return { enforced: true, nextFocus, nextQuestion, stateUpdate };
  }

  const current = normalize(currentFocus);
  const history = [
    previousState?.current_focus,
    ...(Array.isArray(previousState?.asked_questions) ? previousState.asked_questions.map(item => item?.focus) : []),
    ...(Array.isArray(previousState?.skills) ? previousState.skills.flatMap(item => [item?.skill_name, item?.skill_key]) : []),
    ...(Array.isArray(previousState?.pending_reviews) ? previousState.pending_reviews.map(item => item?.topic) : []),
    ...(Array.isArray(previousState?.assessment_trajectory?.turns)
      ? previousState.assessment_trajectory.turns.map(item => item?.focus)
      : [])
  ].map(normalize).filter(Boolean);
  const wasVisited = competency => history.some(focus => focusMatchesCompetency(focus, competency));
  const eligible = competencies.filter(item =>
    !["sufficient", "not_applicable"].includes(item.coverage_status)
  );

  // Prefer an uncovered competency that has not yet been asked about. If all
  // eligible areas have been visited, preserve the prior behavior and return
  // to an incomplete area rather than inventing a new responsibility.
  const replacement = eligible.find(item =>
    normalize(item.skill_name) !== current && !wasVisited(item)
  ) || eligible.find(item => normalize(item.skill_name) !== current) ||
    competencies.find(item => normalize(item.skill_name) !== current) || competencies[0];

  const persian = /[\u0600-\u06ff]/.test(String(nextQuestion || ""));
  const safeFocus = replacement.skill_name;
  const safeQuestion = persian
    ? `فرض کنید در مسئولیت «${safeFocus}» یک مشکل غیرمنتظره در روند کار پیش بیاید؛ چطور علتش را پیدا می‌کنید، برطرفش می‌کنید و از رفع مشکل مطمئن می‌شوید؟`
    : `Suppose an unexpected problem occurs while carrying out your selected responsibility “${safeFocus}”; how would you find its cause, fix it, and verify that it is resolved?`;

  stateUpdate.current_focus = safeFocus;
  return {
    enforced: true,
    blocked: true,
    nextFocus: safeFocus,
    nextQuestion: safeQuestion,
    stateUpdate
  };
}
