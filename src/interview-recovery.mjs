export function isOpeningIntroductionTurn({ answerTurnIndex, serverProcessedTurn }) {
  return Number.isInteger(answerTurnIndex) &&
    Number.isInteger(serverProcessedTurn) &&
    answerTurnIndex === 1 &&
    serverProcessedTurn === 0;
}

export function countClarificationAttempts(askedQuestions, focus) {
  const key = value => String(value || "").toLowerCase().replace(/[\\W_]+/g, " ").replace(/\\s+/g, " ").trim();
  const focusKey = key(focus);
  if (!focusKey || !Array.isArray(askedQuestions)) return 0;
  let count = 0;
  let skippedLatestPending = false;
  for (const item of [...askedQuestions].reverse()) {
    if (!item || key(item.focus) !== focusKey) break;
    if (item.status === "needs_clarification") {
      count += 1;
      continue;
    }
    if (item.status === "pending" && !skippedLatestPending) {
      skippedLatestPending = true;
      continue;
    }
    break;
  }
  return count;
}

export function createSafeReviewFallback({ turnIndex, answer, question, clarificationAttempts = 0, nextFocus = "another core responsibility", nextQuestion = "در بخش دیگری از مسئولیت‌های شغلی‌تان، کدام تصمیم تخصصی را شخصاً می‌گیرید؟" }) {
  const safeQuestion = String(question || "").trim().slice(0, 500);
  const safeAnswer = String(answer || "").trim().slice(0, 500);
  const safeFocus = String(nextFocus || "another core responsibility").trim().slice(0, 300);
  const safeNextQuestion = String(nextQuestion || "").trim().slice(0, 500);
  const needsClarification = clarificationAttempts < 1;
  const excerpt = safeAnswer.length > 220 ? safeAnswer.slice(0, 220) + "…" : safeAnswer;
  const clarificationQuestion = `برای اینکه پاسخ‌تان را منصفانه ارزیابی کنم، لطفاً همین بخش را روشن کنید: «${excerpt}» دقیقاً منظورتان از این قسمت چیست؟`;
  const reply = needsClarification
    ? clarificationQuestion
    : `این بخش را با سؤال و پاسخ اصلی برای بررسی تخصصی نگه می‌دارم؛ فعلاً هیچ امتیاز مثبت یا منفی ثبت نمی‌شود. ${safeNextQuestion}`;

  const stateUpdate = {
    phase: needsClarification ? "evidence_review" : "specialist_exploration",
    ...(needsClarification ? {} : { current_focus: safeFocus }),
    context_updates: [],
    skill_updates: [],
    confirmed_facts: [],
    unverified_claims: [],
    contradictions: [],
    pending_reviews: needsClarification ? [] : [{
      quote: safeAnswer,
      question: safeQuestion || "سؤال قبلی در دسترس نبود.",
      topic: safeFocus,
      reason: "The answer review failed again after a clarification opportunity; retained without a positive or negative assessment."
    }],
    open_questions: needsClarification ? ["Clarify the latest candidate answer before assessing it."] : []
  };

  return {
    reply,
    decision: {
      action: needsClarification ? "clarify" : "pending_review",
      next_focus: needsClarification ? null : safeFocus,
      reason_summary: needsClarification
        ? "The answer was preserved without scoring and one focused clarification was requested."
        : "The answer remained unassessable after a clarification opportunity and was retained for specialist review while the interview moved on."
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
      status: needsClarification ? "needs_clarification" : "not_assessed",
      concern_type: needsClarification ? "unclear" : "not_applicable",
      explanation: needsClarification
        ? "The automated review failed; a focused clarification is requested without scoring."
        : "The answer remained unassessable after clarification and was retained for specialist review without scoring.",
      follow_up_question: needsClarification ? clarificationQuestion : null,
      evidence_quote: ""
    },
    stateUpdate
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
