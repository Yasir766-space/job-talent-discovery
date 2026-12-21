const INTENTS = new Set(["answer","skip_question","ask_for_simplification","ask_for_rephrasing","ask_why","say_does_not_know","correct_previous_answer","change_topic","change_professional_direction","small_talk_or_greeting","pause","end"]);
const NON_ANSWER = new Set(["skip_question","ask_for_simplification","ask_for_rephrasing","ask_why","say_does_not_know","small_talk_or_greeting","pause","end","change_topic","change_professional_direction"]);
const QUESTION_STATUSES = new Set(["pending","completed","needs_clarification","skipped","not_assessed","parked"]);
const clean = (v,n=1200) => typeof v === "string" ? v.trim().slice(0,n) : "";
const norm = v => clean(v).toLocaleLowerCase().replace(/[؟?!.,،؛:]+/g," ").replace(/\s+/g," ").trim();

function hasAny(text, patterns) { return patterns.some(pattern => pattern.test(text)); }

export function detectCandidateTurnIntent(message, options = {}) {
  const raw = clean(message);
  if (!raw) return { intent:"answer", confidence:0.25, reason_code:"empty_or_missing_message" };
  const t = raw.toLocaleLowerCase();
  const hasSubstantiveExplanation = raw.length > 45 && /\b(because|since|when|after|before|because of|only|unless|but|however|although)\b|چون|زیرا|برای اینکه|به خاطر|فقط|تنها|ولی|اما|ancaq|sonra|çünkü|ona görə/i.test(raw);

  if (hasAny(t,[/\b(stop|end|finish|quit) (the )?(interview|session)\b/i,/\bthat's all\b/i,/مصاحبه رو تموم کن|تمامش کنیم|دیگه نمیخوام ادامه بدم|پایان بده|جلسه رو ببند/i,/müsahibəni bitir|dayandıraq/i])) return {intent:"end",confidence:0.97,reason_code:"explicit_end_request"};
  if (hasAny(t,[/\b(pause|take a break|hold on)\b/i,/فعلا صبر کن|مکث کنیم|بعدا ادامه بدیم|الان سرم شلوغه/i,/bir az gözlə|fasilə ver/i])) return {intent:"pause",confidence:0.95,reason_code:"explicit_pause_request"};
  if (hasAny(t,[/\b(next question|another question|skip (this|that)|pass this)\b/i,/سوال بعدی|سؤال بعدی|ردش کن|از این بگذر|این رو نمیخوام جواب بدم|برو سوال بعد/i,/növbəti sual|başqa sual ver/i])) return {intent:"skip_question",confidence:0.98,reason_code:"explicit_skip_request"};
  if (hasSubstantiveExplanation) return { intent:"answer", confidence:0.78, reason_code:"substantive_explanation_overrides_short_phrase" };
  if (hasAny(t,[/\b(i don't know|i do not know|no idea|not sure)\b/i,/نمی دونم|نمی‌دونم|اطلاعی ندارم|خبر ندارم/i,/bilmirəm|məlumatım yoxdur/i])) return {intent:"say_does_not_know",confidence:0.91,reason_code:"explicit_uncertainty"};
  if (hasAny(t,[/\b(simpler|more simply|explain (it|that) simply|in simple terms)\b/i,/ساده تر|ساده‌تر|ساده توضیح بده|متوجه نشدم|نفهمیدم/i,/sadə izah et|daha sadə/i])) return {intent:"ask_for_simplification",confidence:0.94,reason_code:"simplification_request"};
  if (hasAny(t,[/\b(rephrase|say it another way|different wording)\b/i,/طور دیگه بپرس|جور دیگه بگو|با مثال بگو/i,/başqa cür soruş|başqa cür de/i])) return {intent:"ask_for_rephrasing",confidence:0.94,reason_code:"rephrasing_request"};
  if (hasAny(t,[/\b(why (are you|do you) ask|why is that relevant)\b/i,/چرا اینو میپرسی|چرا این سؤال مهمه|به چه دردی میخوره/i,/niyə soruşursan/i])) return {intent:"ask_why",confidence:0.93,reason_code:"relevance_question"};
  if (hasAny(t,[/\b(i meant|to correct what i said|actually i)\b/i,/منظورم این بود|اشتباه گفتم|اصلاح کنم|در واقع/i,/düzəliş edim|əslində/i])) return {intent:"correct_previous_answer",confidence:0.82,reason_code:"explicit_correction"};
  if (hasAny(t,[/\b(change topic|different subject|talk about something else)\b/i,/موضوع رو عوض کنیم|بریم سراغ موضوع دیگه|درباره چیز دیگه/i,/mövzunu dəyişək/i])) return {intent:"change_topic",confidence:0.93,reason_code:"explicit_topic_change"};
  if (raw.length < 80 && hasAny(t,[/^(hello|hi|hey|good morning|good evening|thanks|thank you)[.! ]*$/i,/^(سلام|درود|خسته نباشی|ممنون|مرسی|شب بخیر|صبح بخیر)[.!، ]*$/i,/^(salam|sağ ol|təşəkkür)[.!، ]*$/i])) return {intent:"small_talk_or_greeting",confidence:0.88,reason_code:"social_message"};
  if (options.explicitTopicRedirect) return {intent:"change_professional_direction",confidence:0.99,reason_code:"professional_context_correction"};
  return {intent:"answer",confidence:0.72,reason_code:"default_answer_candidate"};
}

export function validateCandidateTurnDecision(decision, context = {}) {
  if (!decision || typeof decision !== "object" || Array.isArray(decision)) throw new Error("Candidate turn decision must be an object.");
  const intent = INTENTS.has(decision.intent) ? decision.intent : null;
  if (!intent) throw new Error("Candidate turn decision has an unsupported intent.");
  const confidence = Number(decision.intent_confidence);
  if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1) throw new Error("Candidate intent confidence must be between 0 and 1.");
  const status = decision.assessment?.status;
  const score = decision.assessment?.score;
  if (NON_ANSWER.has(intent) && (status === "assessed" || (score !== null && score !== undefined))) throw new Error("A navigation or social intent cannot carry a technical score.");
  const next = decision.next_action || {};
  if (["pause","end"].includes(intent) && (next.question || next.type === "ask_question")) throw new Error("Pause/end decisions cannot ask another question.");
  if (next.question && typeof next.question === "string" && (next.question.match(/[?؟]/g)||[]).length > 1) throw new Error("Only one question may be asked per turn.");
  if (decision.assessment?.evidence_quote) {
    const quote = decision.assessment.evidence_quote;
    if (!context.latestCandidateMessage || !context.latestCandidateMessage.includes(quote)) throw new Error("Evidence quote must be an exact substring of the latest candidate message.");
  }
  return { ...decision, intent, intent_confidence: confidence };
}

export function transitionPendingQuestion(state, { intent, previousQuestion, nextQuestion, turnIndex = 0 } = {}) {
  const source = state && typeof state === "object" ? state : {};
  const questions = Array.isArray(source.asked_questions) ? source.asked_questions.map(x=>({...x})) : [];
  const target = norm(previousQuestion);
  const current = target ? [...questions].reverse().find(q=>norm(q.text)===target && q.status==="pending") : null;
  const closeStatus = intent === "skip_question" || intent === "change_topic" || intent === "change_professional_direction" ? "skipped" : intent === "say_does_not_know" ? "not_assessed" : null;
  if (current && closeStatus) {
    current.status = closeStatus;
    current.answered_turn_index = turnIndex || null;
  } else if (current && intent === "answer") {
    current.status = "completed";
    current.answered_turn_index = turnIndex || null;
  } else if (current && intent === "ask_for_simplification") {
    current.status = "pending";
  } else if (current && intent === "ask_for_rephrasing") {
    current.status = "pending";
  } else if (current && intent === "pause") {
    current.status = "pending";
  } else if (current && intent === "end") {
    current.status = "pending";
  } else if (current && intent === "small_talk_or_greeting") {
    current.status = "pending";
  }
  const question = clean(nextQuestion,500);
  if (question && !["pause","end","small_talk_or_greeting","ask_why"].includes(intent)) {
    const key=norm(question);
    if (!questions.some(q=>norm(q.text)===key && q.status==="pending")) questions.push({text:question,focus:"",turn_index:turnIndex,status:"pending",answered_turn_index:null});
  }
  return { ...source, asked_questions: questions.slice(-30), last_processed_turn: Math.max(Number(source.last_processed_turn)||0,turnIndex) };
}

export const candidateTurnEnums = Object.freeze({ intents:[...INTENTS], nonAnswerIntents:[...NON_ANSWER], questionStatuses:[...QUESTION_STATUSES] });
