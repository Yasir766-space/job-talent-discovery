const VALID_GOALS = new Set([
  "scope", "identify", "diagnose", "decide", "execute", "verify", "explain"
]);

function normalizeText(value) {
  return String(value || "")
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[؟?!.،,:;]+/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Detects a semantic loop where the interviewer asks for the same kind of
 * information again under the same competency after an assessed answer.
 * A new wording does not make the question a new stage.
 */
export function repeatsQuestionGoal({
  askedQuestions = [],
  previousQuestion = "",
  currentFocus = "",
  nextFocus = "",
  nextQuestionGoal = "",
  answerStatus = "",
  action = ""
} = {}) {
  if (answerStatus !== "assessed" || action === "clarify") return false;
  const current = normalizeText(currentFocus);
  const next = normalizeText(nextFocus);
  if (!current || (next && next !== current)) return false;
  const previous = normalizeText(previousQuestion);
  if (!previous || !Array.isArray(askedQuestions)) return false;
  const entry = [...askedQuestions].reverse().find(item =>
    item && normalizeText(item.text) === previous
  );
  if (!entry || !VALID_GOALS.has(entry.question_goal)) return false;
  return entry.question_goal === nextQuestionGoal &&
    normalizeText(entry.focus || currentFocus) === current;
}
