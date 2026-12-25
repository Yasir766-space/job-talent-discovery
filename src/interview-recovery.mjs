export function isOpeningIntroductionTurn({ answerTurnIndex, serverProcessedTurn }) {
  return Number.isInteger(answerTurnIndex) &&
    Number.isInteger(serverProcessedTurn) &&
    answerTurnIndex === 1 &&
    serverProcessedTurn === 0;
}

export function createSafeReviewFallback({ turnIndex, answer, question }) {
  const safeQuestion = String(question || "").trim().slice(0, 500);
  const safeAnswer = String(answer || "").trim().slice(0, 600);
  const reply = safeQuestion
    ? `نتوانستم این پاسخ را با اطمینان ارزیابی کنم و برای آن امتیازی ثبت نمی‌کنم. لطفاً همان سؤال را دوباره پاسخ دهید:\n${safeQuestion}`
    : "نتوانستم این پاسخ را با اطمینان ارزیابی کنم و امتیازی ثبت نمی‌کنم. لطفاً پاسخ خود را دوباره ارسال کنید.";

  return {
    reply,
    decision: {
      action: "not_assessable",
      next_focus: null,
      reason_summary: "The answer review failed; the turn was preserved without scoring or evidence."
    },
    answerEvaluation: {
      turn_index: Number.isInteger(turnIndex) && turnIndex > 0 ? turnIndex : 1,
      answer_excerpt: safeAnswer,
      score: null,
      relevance: null,
      specificity: null,
      reasoning: null,
      technical_accuracy: null,
      consistency: null,
      confidence: 0,
      status: "not_assessed",
      concern_type: "not_applicable",
      explanation: "The answer could not be assessed reliably. No score or skill evidence was recorded.",
      follow_up_question: null,
      evidence_quote: ""
    },
    stateUpdate: {
      context_updates: [],
      skill_updates: [],
      confirmed_facts: [],
      unverified_claims: [],
      contradictions: [],
      pending_reviews: [],
      open_questions: []
    }
  };
}
