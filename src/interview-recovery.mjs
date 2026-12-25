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


export function createOpeningIntroductionFallback({ answer }) {
  const text = String(answer || "");
  const isPersian = /[\u0600-\u06FF]/.test(text);
  const isGreenhouseRole = /greenhouse|head grower|grower|گلخانه|سرپرست کشت|مدیر گلخانه/i.test(text);

  if (isPersian && isGreenhouseRole) {
    return "ممنون از معرفی‌تان. برای اینکه مصاحبه را بر اساس مسئولیت‌های واقعی شما تنظیم کنم، کدام‌یک از حوزه‌های زیر را شخصاً انجام می‌دهید یا مدیریت می‌کنید؟\n۱. تغذیه، آبیاری و مدیریت محلول غذایی\n۲. کنترل اقلیم، دما، رطوبت و تهویه\n۳. سلامت گیاه و مدیریت آفات و بیماری‌ها\n۴. برنامه‌ریزی کشت، رشد و برداشت\n۵. مدیریت کارکنان و تقسیم وظایف\n۶. کنترل کیفیت و آماده‌سازی محصول\n۷. برنامه‌ریزی تولید، هزینه‌ها و بهره‌وری\n۸. طراحی، توسعه یا بهینه‌سازی گلخانه\nمی‌توانید چند مورد را انتخاب کنید و مسئولیت دیگری را هم اضافه کنید.";
  }

  if (!isPersian && isGreenhouseRole) {
    return "Thanks for the introduction. Which of these areas do you personally handle or manage?\n1. Irrigation, fertigation and nutrient-solution management\n2. Climate control, temperature, humidity and ventilation\n3. Crop health, pest and disease management\n4. Crop planning, growing and harvesting\n5. Team leadership and work allocation\n6. Product quality and post-harvest handling\n7. Production planning, costs and productivity\n8. Greenhouse design, development or optimisation\nYou can choose several areas and add any responsibility missing from the list.";
  }

  return isPersian
    ? "ممنون از معرفی‌تان. برای اینکه مصاحبه را متناسب با کار واقعی شما تنظیم کنم، مهم‌ترین مسئولیت‌هایی که شخصاً انجام می‌دهید یا بر عهده دارید کدام‌اند؟ می‌توانید چند مورد را نام ببرید و موارد جاافتاده را هم اضافه کنید."
    : "Thanks for the introduction. To tailor the interview to your actual work, which major responsibilities do you personally perform or own? You can name several areas and add anything missing.";
}


export function hasMissingTurnContract({ hasCandidateMessage, isOpeningIntroduction, answerEvaluation, orchestrationDecision }) {
  // Opening introductions are context-only turns: a null assessment is intentional.
  if (!hasCandidateMessage || isOpeningIntroduction) return false;
  return !answerEvaluation || !orchestrationDecision;
}
