export function isOpeningIntroductionTurn({ answerTurnIndex, serverProcessedTurn }) {
  return Number.isInteger(answerTurnIndex) &&
    Number.isInteger(serverProcessedTurn) &&
    answerTurnIndex === 1 &&
    serverProcessedTurn === 0;
}

export function countClarificationAttempts(askedQuestions, focus) {
  const key = value => String(value || "").toLowerCase().replace(/[\W_]+/g, " ").replace(/\s+/g, " ").trim();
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

export function createSafeReviewFallback({ turnIndex, answer, question, clarificationAttempts = 0, nextFocus = "another core responsibility", nextQuestion = "در بخش دیگری از مسئولیت‌های شغلی‌تان، کدام تصمیم تخصصی را شخصاً می‌گیرید؟", language = "fa" }) {
  const safeQuestion = String(question || "").trim().slice(0, 500);
  const safeAnswer = String(answer || "").trim().slice(0, 500);
  const safeFocus = String(nextFocus || "another core responsibility").trim().slice(0, 300);
  const safeNextQuestion = String(nextQuestion || "").trim().slice(0, 500);
  const needsClarification = clarificationAttempts < 1;
  const excerpt = safeAnswer.length > 220 ? safeAnswer.slice(0, 220) + "…" : safeAnswer;
  const clarificationQuestion = language === "fa"
    ? `برای اینکه پاسخ‌تان را منصفانه ارزیابی کنم، لطفاً همین بخش را روشن کنید: «${excerpt}» دقیقاً منظورتان از این قسمت چیست؟`
    : language === "ar"
      ? `حتى أقيّم إجابتك بإنصاف، يرجى توضيح هذا الجزء: «${excerpt}». ماذا تقصد تحديداً؟`
      : language === "tr"
        ? `Yanıtınızı adil değerlendirebilmem için lütfen şu kısmı açıklayın: «${excerpt}». Tam olarak ne demek istediniz?`
        : `To assess your answer fairly, please clarify this part: “${excerpt}”. What exactly did you mean?`;
  const reply = needsClarification
    ? clarificationQuestion
    : language === "fa"
      ? `این بخش را با سؤال و پاسخ اصلی برای بررسی تخصصی نگه می‌دارم؛ فعلاً هیچ امتیاز مثبت یا منفی ثبت نمی‌شود. ${safeNextQuestion}`
      : language === "ar"
        ? `سأحتفظ بهذه الإجابة مع السؤال الأصلي لمراجعتها من قبل مختص؛ ولن أسجل أي تقييم إيجابي أو سلبي الآن. ${safeNextQuestion}`
        : language === "tr"
          ? `Bu yanıtı asıl soruyla birlikte uzman incelemesi için saklayacağım; şimdilik olumlu veya olumsuz puan verilmeyecek. ${safeNextQuestion}`
          : `I’ll retain this answer with the original question for specialist review; no positive or negative score will be recorded now. ${safeNextQuestion}`;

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
      question: safeQuestion || (language === "fa" ? "سؤال قبلی در دسترس نبود." : "The previous question was unavailable."),
      topic: safeFocus,
      reason: "The answer review failed again after a clarification opportunity; retained without a positive or negative assessment."
    }],
    open_questions: needsClarification ? [language === "fa" ? "پیش از ارزیابی، پاسخ اخیر کارجو روشن شود." : language === "ar" ? "يرجى توضيح إجابة المرشح الأخيرة قبل تقييمها." : language === "tr" ? "Değerlendirmeden önce adayın son yanıtını açıklığa kavuşturun." : "Clarify the candidate's latest answer before assessing it."] : []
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


export function createOpeningIntroductionFallback({ answer, language = null }) {
  const text = String(answer || "");
  const isPersian = language === "fa" || (!language && /[پچژگکی]/u.test(text));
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


export function hasMissingTurnContract({ hasCandidateMessage, isOpeningIntroduction, isContextOnlyTurn = false, answerEvaluation, orchestrationDecision }) {
  // Opening introductions, role-intake turns and explicit language changes are context-only.
  // They intentionally have no answerEvaluation and must not be rejected by the scoring contract.
  if (!hasCandidateMessage || isOpeningIntroduction || isContextOnlyTurn || orchestrationDecision?.action === "language_change") return false;
  return !answerEvaluation || !orchestrationDecision;
}


/**
 * A provider payload rejection is an infrastructure failure, not evidence that
 * the candidate answer is unclear. Preserve the turn without asking for clarification.
 */
export function createProviderFailureFallback({
  turnIndex,
  answer,
  nextFocus = "another core responsibility",
  nextQuestion = "What is an important specialist decision you personally make in this area?",
  language = "en"
}) {
  const safeAnswer = typeof answer === "string" ? answer.slice(0, 600) : "";
  const safeFocus = String(nextFocus || "another core responsibility").trim().slice(0, 300);
  const safeNextQuestion = String(nextQuestion || "").trim().slice(0, 500);
  const prefix = language === "fa"
    ? "پاسخ شما ثبت شد و بدون امتیاز نگه داشته شد؛ این نوبت به‌دلیل خطای فنی سرویس ارزیابی نشد. "
    : language === "tr"
      ? "Yanıtınız kaydedildi ve puan verilmeden korundu; teknik bir servis hatası nedeniyle bu tur değerlendirilemedi. "
      : language === "ar"
        ? "تم حفظ إجابتك دون درجة؛ تعذر تقييم هذه الجولة بسبب خطأ تقني في الخدمة. "
        : "Your answer was saved and retained without a score; a technical service error prevented assessment of this turn. ";
  return {
    reply: prefix + safeNextQuestion,
    decision: {
      action: "specialist_question",
      next_focus: safeFocus,
      reason_summary: "The provider rejected the assessment request; the candidate answer was retained without scoring and the interview moved to another focus."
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
      explanation: "Assessment unavailable because the AI provider rejected the request payload; no candidate score was assigned.",
      follow_up_question: null,
      evidence_quote: ""
    },
    stateUpdate: {
      phase: "specialist_exploration",
      current_focus: safeFocus,
      context_updates: [],
      skill_updates: [],
      confirmed_facts: [],
      unverified_claims: [],
      contradictions: []
    }
  };
}
