export function isOpeningIntroductionTurn({ answerTurnIndex, serverProcessedTurn }) {
  return Number.isInteger(answerTurnIndex) &&
    Number.isInteger(serverProcessedTurn) &&
    answerTurnIndex === 1 &&
    serverProcessedTurn === 0;
}

export function normalizeInterviewFocus(value) {
  return String(value || "")
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[\u200c\u200d]/g, " ")
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function countClarificationAttempts(askedQuestions, focus) {
  const focusKey = normalizeInterviewFocus(focus);
  if (!focusKey || !Array.isArray(askedQuestions)) return 0;
  let count = 0;
  let skippedLatestPending = false;
  for (const item of [...askedQuestions].reverse()) {
    if (!item || normalizeInterviewFocus(item.focus) !== focusKey) break;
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

export function canAskClarification(askedQuestions, focus) {
  return countClarificationAttempts(askedQuestions, focus) === 0;
}

export function createSafeReviewFallback({
  turnIndex,
  answer,
  question,
  nextFocus = "another core responsibility",
  nextQuestion = null,
  reviewTopic = null,
  language = "fa"
}) {
  const safeQuestion = String(question || "").trim().slice(0, 500);
  const safeAnswer = String(answer || "").trim().slice(0, 500);
  const safeFocus = String(nextFocus || "another core responsibility").trim().slice(0, 300);
  const safeReviewTopic = String(reviewTopic || safeFocus).trim().slice(0, 300);
  // A provider failure must not turn into an abstract decision-authority question.
  // Continue with a practical, hypothetical fault in the selected work area.
  const defaultNextQuestion = language === "fa"
    ? `فرض کنید در حوزه «${safeFocus}» یک مشکل غیرمنتظره در روند کار پیش بیاید؛ چطور علتش را پیدا می‌کنید، برطرفش می‌کنید و از رفع مشکل مطمئن می‌شوید؟`
    : language === "tr"
      ? `“${safeFocus}” alanında işleyişte beklenmedik bir sorun çıktığını varsayın; nedenini nasıl bulur, nasıl giderir ve çözüldüğünü nasıl doğrularsınız?`
      : language === "ar"
        ? `افترض حدوث مشكلة غير متوقعة في مجال «${safeFocus}»؛ كيف تحدد سببها وتعالجها وتتحقق من حلها؟`
        : `Suppose an unexpected problem occurs in ${safeFocus}; how would you find its cause, fix it, and verify that it is resolved?`;
  const safeNextQuestion = String(nextQuestion || defaultNextQuestion).trim().slice(0, 500);

  // A failed AI review is a service failure, not evidence that the candidate's
  // answer is unclear. Preserve the answer without scoring and continue safely.
  const reply = language === "fa"
    ? `ارزیابی این نوبت به‌دلیل خطای فنی کامل نشد؛ پاسخ شما را بدون امتیاز نگه می‌دارم و به بخش دیگری می‌رویم. ${safeNextQuestion}`
    : language === "ar"
      ? `تعذّر إكمال تقييم هذه الإجابة بسبب خلل تقني؛ سأحتفظ بها دون درجة وننتقل إلى جانب آخر. ${safeNextQuestion}`
      : language === "tr"
        ? `Bu yanıtın değerlendirmesi teknik bir sorun nedeniyle tamamlanamadı; yanıtınızı puan vermeden saklayıp başka bir alana geçiyorum. ${safeNextQuestion}`
        : `The review could not be completed because of a technical issue. I’ll retain your answer without a score and move to another area. ${safeNextQuestion}`;

  const stateUpdate = {
    phase: "specialist_exploration",
    current_focus: safeFocus,
    context_updates: [],
    skill_updates: [],
    confirmed_facts: [],
    unverified_claims: [],
    contradictions: [],
    pending_reviews: [{
      quote: safeAnswer,
      question: safeQuestion || (language === "fa" ? "سؤال قبلی در دسترس نبود." : "The previous question was unavailable."),
      topic: safeReviewTopic,
      reason: "Automated review failed; the candidate answer was retained without scoring and routed for specialist review."
    }],
    open_questions: []
  };

  return {
    reply,
    decision: {
      action: "pending_review",
      next_focus: safeFocus,
      reason_summary: "The automated review failed; the answer was preserved without scoring and the interview moved to another competency."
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
      explanation: "Automated review failed; the answer was retained without scoring.",
      follow_up_question: null,
      evidence_quote: ""
    },
    stateUpdate
  };
}



export function createOpeningIntroductionRecovery({ language = "fa" } = {}) {
  const messages = {
    fa: "معرفی و اطلاعات حرفه‌ای شما ذخیره شد. به‌دلیل اختلال موقت، تحلیل عنوان شغلی کامل نشد. برای تلاش دوباره، دکمهٔ ارسال را بدون نوشتن پیام بزنید تا هوش مصنوعی معرفی شما را بررسی کند.",
    tr: "Tanıtımınız ve mesleki bilgileriniz kaydedildi. Geçici bir teknik sorun nedeniyle iş unvanı analizi tamamlanamadı. Yeniden denemek için mesaj yazmadan gönder düğmesine basın; yapay zekâ tanıtımınızı inceleyecektir.",
    ar: "تم حفظ نبذتك ومعلوماتك المهنية. تعذّر إكمال تحليل المسمى الوظيفي بسبب مشكلة تقنية مؤقتة. لإعادة المحاولة، اضغط زر الإرسال دون كتابة رسالة ليتمكن الذكاء الاصطناعي من مراجعة نبذتك.",
    en: "Your introduction and professional profile were saved. A temporary technical issue prevented job-title analysis. Tap send with an empty message to retry so the AI can review your introduction."
  };
  return {
    reply: messages[language] || messages.en,
    decision: {
      action: "pending_review",
      next_focus: "role title confirmation",
      reason_summary: "Opening profile analysis was interrupted by a provider failure; the profile was preserved and role identification remains pending."
    },
    stateUpdate: {
      phase: "context",
      current_focus: "role title confirmation",
      context_updates: [],
      skill_updates: [],
      confirmed_facts: [],
      unverified_claims: [],
      contradictions: [],
      opening_profile_retry: true,
      open_questions: ["Analyze and confirm the job title from the candidate's saved opening professional profile."]
    }
  };
}

export function isOpeningIntroductionRecoveryRetry({ history = [], interviewState = {} } = {}) {
  const candidateMessages = Array.isArray(history)
    ? history.filter(item => item?.role === "user")
    : [];
  const lastMessage = Array.isArray(history) ? history.at(-1) : null;
  return interviewState.last_processed_turn === 1 &&
    interviewState.opening_profile_retry === true &&
    normalizeInterviewFocus(interviewState.current_focus) === "role title confirmation" &&
    candidateMessages.length === 1 &&
    lastMessage?.role === "assistant" &&
    lastMessage.reply_source === "system_recovery" &&
    lastMessage.opening_profile_retry === true;
}

export function createOpeningIntroductionFallback({ answer, language = null }) {
  const text = String(answer || "");
  const isPersian = language === "fa" || (!language && /[پچژگکی]/u.test(text));
  const isGreenhouseRole = /greenhouse|head grower|grower|گلخانه|سرپرست کشت|مدیر گلخانه/i.test(text);

  if (isPersian && isGreenhouseRole) {
    return "ممنون از معرفی‌تان. برای اینکه مصاحبه را بر اساس مسئولیت‌های واقعی شما تنظیم کنم، کدام‌یک از حوزه‌های زیر را شخصاً انجام می‌دهید یا مدیریت می‌کنید؟\n۱. تغذیه، آبیاری و مدیریت محلول غذایی\n۲. کنترل اقلیم، دما، رطوبت و تهویه\n۳. سلامت گیاه و مدیریت آفات و بیماری‌ها\n۴. برنامه‌ریزی کشت، رشد و برداشت\n۵. مدیریت کارکنان و تقسیم وظایف\n۶. کنترل کیفیت و آماده‌سازی محصول\n۷. برنامه‌ریزی تولید، هزینه‌ها و بهره‌وری\n۸. طراحی، توسعه یا بهینه‌سازی گلخانه\nمی‌توانید چند مورد را انتخاب کنید، مسئولیت دیگری را اضافه کنید و حدود سابقه‌تان در این کار را هم بگویید.";
  }

  if (!isPersian && isGreenhouseRole) {
    return "Thanks for the introduction. Which of these areas do you personally handle or manage?\n1. Irrigation, fertigation and nutrient-solution management\n2. Climate control, temperature, humidity and ventilation\n3. Crop health, pest and disease management\n4. Crop planning, growing and harvesting\n5. Team leadership and work allocation\n6. Product quality and post-harvest handling\n7. Production planning, costs and productivity\n8. Greenhouse design, development or optimisation\nYou can choose several areas, add any missing responsibility, and mention approximately how many years you have worked in this field.";
  }

  return isPersian
    ? "ممنون از معرفی‌تان. برای اینکه مصاحبه را متناسب با کار واقعی شما تنظیم کنم، مهم‌ترین مسئولیت‌هایی که شخصاً انجام می‌دهید یا بر عهده دارید کدام‌اند؟ می‌توانید چند مورد را نام ببرید، موارد جاافتاده را اضافه کنید و حدود سابقه‌تان در این کار را هم بگویید."
    : "Thanks for the introduction. To tailor the interview to your actual work, which major responsibilities do you personally perform or own? You can name several areas, add anything missing, and mention approximately how many years you have worked in this field.";
}


export function hasMissingTurnContract({ hasCandidateMessage, isOpeningIntroduction, isContextOnlyTurn = false, answerEvaluation, orchestrationDecision }) {
  // Opening introductions, role-intake turns and explicit language changes are context-only.
  // They intentionally have no answerEvaluation and must not be rejected by the scoring contract.
  if (!hasCandidateMessage || isOpeningIntroduction || isContextOnlyTurn || orchestrationDecision?.action === "language_change") return false;
  return !answerEvaluation || !orchestrationDecision;
}


/**
 * Select the next responsibility without revisiting a focus already asked,
 * assessed, or retained for review. A failed provider call must not rewind
 * the interview to an earlier responsibility.
 */
export function selectNextUnvisitedFocus({
  candidates = [],
  currentFocus = "",
  askedQuestions = [],
  skills = [],
  pendingReviews = []
} = {}) {
  const visited = new Set([
    currentFocus,
    ...(Array.isArray(askedQuestions) ? askedQuestions.map(item => item?.focus) : []),
    ...(Array.isArray(skills) ? skills.map(item => item?.skill_name) : []),
    ...(Array.isArray(pendingReviews) ? pendingReviews.map(item => item?.topic) : [])
  ].map(normalizeInterviewFocus).filter(Boolean));

  const next = (Array.isArray(candidates) ? candidates : []).find(value => {
    if (typeof value !== "string" || !value.trim()) return false;
    return !visited.has(normalizeInterviewFocus(value));
  });
  return next || "another core responsibility";
}
