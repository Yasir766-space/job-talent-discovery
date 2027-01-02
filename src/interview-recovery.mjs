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
  currentFocus = "",
  reviewTopic = null,
  language = "fa"
}) {
  const safeQuestion = String(question || "").trim().slice(0, 500);
  const safeAnswer = String(answer || "").trim().slice(0, 500);
  const safeFocus = String(currentFocus || reviewTopic || "unresolved interview topic").trim().slice(0, 300);
  const safeReviewTopic = String(reviewTopic || safeFocus).trim().slice(0, 300);
  const retryInstruction = language === "fa"
    ? "پاسخ شما ذخیره شده و هنوز ارزیابی نشده است. برای ارزیابی دوباره همین پاسخ، بدون نوشتن متن جدید دکمه ارسال را بزنید."
    : language === "tr"
      ? "Yanıtınız kaydedildi ancak henüz değerlendirilmedi. Aynı yanıtı yeniden değerlendirmek için yeni bir metin yazmadan gönder düğmesine basın."
      : language === "ar"
        ? "تم حفظ إجابتك لكنها لم تُقيَّم بعد. لإعادة تقييم الإجابة نفسها، اضغط زر الإرسال دون كتابة رسالة جديدة."
        : "Your answer has been saved but not assessed. To retry assessment of this same answer, press Send without entering a new message.";
  const reply = language === "fa"
    ? "به‌دلیل اختلال فنی، ارزیابی این پاسخ کامل نشد و هیچ امتیازی ثبت نشده است. " + retryInstruction
    : language === "tr"
      ? "Teknik bir sorun nedeniyle bu yanıt değerlendirilemedi ve puan verilmedi. " + retryInstruction
      : language === "ar"
        ? "تعذّر تقييم هذه الإجابة بسبب مشكلة تقنية ولم تُسجَّل أي درجة. " + retryInstruction
        : "A technical issue interrupted this assessment; no score was recorded. " + retryInstruction;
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
      reason: "Provider failure interrupted assessment; preserve the original answer and question for same-turn retry."
    }],
    open_questions: ["Retry assessment for the preserved answer in: " + safeReviewTopic]
  };
  return {
    reply,
    decision: {
      action: "pending_review",
      next_focus: safeFocus,
      reason_summary: "Provider failure interrupted assessment; the same competency remains active and the preserved answer can be retried."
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
      explanation: "Provider failure interrupted assessment; the answer was retained without scoring.",
      follow_up_question: null,
      evidence_quote: ""
    },
    stateUpdate
  };
}

export function findRetryablePendingReview({ pendingReviews = [], answer = "", replySource = "", assessmentStatus = "" } = {}) {
  if (replySource !== "system_recovery" || assessmentStatus !== "not_assessed") return null;
  const answerKey = String(answer || "").trim().slice(0, 500);
  if (!answerKey || !Array.isArray(pendingReviews)) return null;
  return [...pendingReviews].reverse().find(item =>
    item && item.status !== "reviewed" &&
    String(item.quote || "").trim().slice(0, 500) === answerKey &&
    String(item.question || "").trim()
  ) || null;
}


export function createOpeningIntroductionRecovery({ answer, turnIndex = 1, language = "fa" }) {
  const safeAnswer = String(answer || "").trim().slice(0, 500);
  const messages = {
    fa: "معرفی و اطلاعات حرفه‌ای شما ذخیره شد. به‌دلیل اختلال موقت، تحلیل عنوان شغلی کامل نشد. لطفاً دوباره درخواست تحلیل عنوان شغلی را ارسال کنید تا هوش مصنوعی معرفی شما را بررسی کند.",
    tr: "Tanıtımınız ve mesleki bilgileriniz kaydedildi. Geçici bir teknik sorun nedeniyle iş unvanı analizi tamamlanamadı. Yapay zekânın tanıtımınızı incelemesi için lütfen iş unvanı analizini yeniden isteyin.",
    ar: "تم حفظ نبذتك ومعلوماتك المهنية. تعذّر إكمال تحليل المسمى الوظيفي بسبب مشكلة تقنية مؤقتة. يُرجى طلب تحليل المسمى الوظيفي مرة أخرى ليتمكن الذكاء الاصطناعي من مراجعة نبذتك.",
    en: "Your introduction and professional profile were saved. A temporary technical issue prevented job-title analysis. Please retry the job-title analysis so the AI can review your introduction."
  };
  return {
    reply: messages[language] || messages.en,
    decision: {
      action: "pending_review",
      next_focus: "role title confirmation",
      reason_summary: "Opening profile analysis was interrupted by a provider failure; the profile was preserved and role identification remains pending."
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
      explanation: "Opening profile analysis failed technically; no candidate skill judgment was made.",
      follow_up_question: null,
      evidence_quote: ""
    },
    stateUpdate: {
      phase: "context",
      current_focus: "role title confirmation",
      context_updates: [],
      skill_updates: [],
      confirmed_facts: [],
      unverified_claims: [],
      contradictions: [],
      open_questions: ["Analyze and confirm the job title from the candidate's saved opening professional profile."]
    }
  };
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
