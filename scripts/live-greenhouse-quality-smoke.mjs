const required = ["SUPABASE_TEST_URL", "SUPABASE_TEST_ANON_KEY", "SUPABASE_TEST_SERVICE_ROLE_KEY", "JTD_TEST_WORKER_URL"];
for (const key of required) if (!process.env[key]) throw new Error(`Missing required environment variable: ${key}`);

const supabaseUrl = process.env.SUPABASE_TEST_URL.replace(/\/+$/, "");
const anonKey = process.env.SUPABASE_TEST_ANON_KEY;
const serviceKey = process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;
const workerUrl = process.env.JTD_TEST_WORKER_URL.replace(/\/+$/, "");
if (new URL(supabaseUrl).hostname !== "exgfcxsqkfwtjeyhgkos.supabase.co" || new URL(supabaseUrl).pathname !== "/") {
  throw new Error("Refusing to run outside the isolated jtd-test Supabase project.");
}
if (new URL(workerUrl).hostname !== "job-talent-discovery-admin-test.yaserg271.workers.dev") {
  throw new Error("Refusing to run outside the isolated test Worker.");
}

const nonce = crypto.randomUUID();
const email = `jtd-greenhouse-quality+${nonce}@example.com`;
const password = `JtdQuality!${crypto.randomUUID()}x7`;
let userId = null;
let sessionId = null;
let accessToken = null;
let failure = null;

async function request(url, { method = "GET", headers = {}, body, expected = [200] } = {}) {
  const response = await fetch(url, {
    method,
    headers: { ...headers, ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(90000)
  });
  const raw = await response.text();
  let data;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = raw; }
  if (!expected.includes(response.status)) {
    const detail = typeof data === "object" && data
      ? (data.error || data.message || JSON.stringify(data).slice(0, 400))
      : String(data || "").slice(0, 400);
    throw new Error(`HTTP ${response.status} at ${new URL(url).pathname}: ${detail}`);
  }
  return data;
}

const serviceHeaders = { apikey: serviceKey };
const userHeaders = () => ({ apikey: anonKey, Authorization: `Bearer ${accessToken}` });
async function cleanup() {
  if (!userId) return;
  const tables = [
    "skill_evidence", "candidate_answer_assessments", "candidate_skill_assessments",
    "interview_turn_requests", "learning_observations", "candidate_learning_consents",
    "candidate_profiles", "candidate_skills", "interview_sessions", "employer_needs"
  ];
  const errors = [];
  for (const table of tables) {
    try {
      await request(`${supabaseUrl}/rest/v1/${table}?user_id=eq.${encodeURIComponent(userId)}`, {
        method: "DELETE", headers: { ...serviceHeaders, Prefer: "return=minimal" }, expected: [200, 204]
      });
    } catch (error) { errors.push(`${table}: ${error.message}`); }
  }
  if (errors.length) throw new Error("Owned-row cleanup incomplete: " + errors.join(" | "));
  await request(`${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(userId)}`, {
    method: "DELETE", headers: serviceHeaders, expected: [200, 204]
  });
  userId = null;
}

async function sendTurn(history, first = false) {
  return request(`${workerUrl}/api/interview`, {
    method: "POST",
    headers: userHeaders(),
    body: { name: "Disposable greenhouse quality candidate", history, first, sessionId, locale: "fa-IR", workCountry: "Germany", conversationStyle: "direct" },
    expected: [200]
  });
}

async function readSession() {
  const rows = await request(
    `${supabaseUrl}/rest/v1/interview_sessions?id=eq.${encodeURIComponent(sessionId)}&user_id=eq.${encodeURIComponent(userId)}&select=id,interview_state,conversation_history`,
    { headers: serviceHeaders, expected: [200] }
  );
  if (!Array.isArray(rows) || !rows[0]) throw new Error("Could not read the disposable interview state.");
  return rows[0];
}

try {
  console.log("GREENHOUSE QUALITY SCENARIO: create isolated disposable candidate");
  const created = await request(`${supabaseUrl}/auth/v1/admin/users`, {
    method: "POST", headers: serviceHeaders,
    body: { email, password, email_confirm: true, user_metadata: { jtd_greenhouse_quality_test: true, test_run: nonce } },
    expected: [200, 201]
  });
  userId = created?.user?.id || created?.id;
  if (!userId) throw new Error("Supabase did not return the disposable user ID.");

  const signedIn = await request(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
    method: "POST", headers: { apikey: anonKey }, body: { email, password }, expected: [200]
  });
  accessToken = signedIn?.access_token;
  if (!accessToken) throw new Error("Disposable candidate sign-in failed.");

  console.log("TURN 1: opening");
  const opening = await sendTurn([], true);
  if (!opening.reply || !opening.sessionId) throw new Error("Opening turn did not create a session.");
  sessionId = opening.sessionId;

  const profile = "من ۱۴ سال سابقه هیدروپونیک دارم و سرپرست گلخانه ۵۰۰۰ متری گوجه و خیار هستم. کنترل اقلیم، VPD، دما و رطوبت، آبیاری و تغذیه، EC و pH زه‌آب و مدیریت کارکنان با من است. برای پایش از دیتالاگر دما و رطوبت، دماسنج لیزری برگ و اندازه‌گیری زه‌آب استفاده می‌کنم. خودم درباره تنظیمات و تصمیم‌های روزانه اختیار دارم.";
  console.log("TURN 2: senior greenhouse profile");
  const profileTurn = await sendTurn([
    { role: "assistant", content: opening.reply },
    { role: "user", content: profile }
  ]);
  if (!profileTurn.reply || profileTurn.sessionId !== sessionId) throw new Error("Profile turn did not continue the same session.");
  const afterProfile = await readSession();
  const plan1 = afterProfile.interview_state?.competency_plan;
  const items1 = Array.isArray(plan1?.items) ? plan1.items : [];
  const active1 = items1.find(item => item.id === plan1?.current_id);
  if (items1.length < 3 || !active1) {
    console.error("GREENHOUSE PLAN DIAGNOSTICS:", JSON.stringify({
      phase: afterProfile.interview_state?.phase || null,
      currentFocus: afterProfile.interview_state?.current_focus || null,
      planPresent: Boolean(plan1),
      planItemCount: items1.length,
      minimumExpectedPlanItems: 3,
      planCurrentId: plan1?.current_id || null,
      planItems: items1.map(item => ({ id: item.id, status: item.status, required: item.required })),
      latestReply: profileTurn.reply,
      stateKeys: Object.keys(afterProfile.interview_state || {})
    }, null, 2));
    throw new Error("The senior profile did not produce an active multi-skill competency plan.");
  }

  const question1 = profileTurn.reply;
  console.log("GREENHOUSE FIRST-QUESTION DIAGNOSTICS:", JSON.stringify({
    activeCompetency: active1?.id || null,
    activeCompetencyName: active1?.name || active1?.title || null,
    activeQuestionFocus: active1?.question_focus || null,
    activeAliases: active1?.aliases || [],
    firstQuestion: question1
  }, null, 2));
  const normalizePhrase = value => String(value || "").toLocaleLowerCase("fa")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/\s+/g, " ");
  const competencyIdentity = [active1.id, active1.name, ...(active1.aliases || [])].join(" ");
  if (!/(climate|vpd|irrigat|fertigat|root|drain|crop|canopy|team|production|greenhouse|اقلیم|آبیاری|تغذیه|ریشه|زه|تاج|مدیریت|تولید)/i.test(competencyIdentity)) {
    throw new Error("The active competency was not grounded in the senior greenhouse responsibilities supplied by the candidate.");
  }
  const focusRequirements = {
    climate_vpd_management: /(vpd|temperature|humidity|leaf temperature|dew point|دما|رطوبت|دمای برگ|نقطه شبنم)/i,
    irrigation_fertigation_strategy: /(irrigat|fertigat|drain|ec|ph|frequency|volume|آبیاری|تغذیه|زه‌آب|زه آب|هدایت الکتریکی|تناوب|حجم)/i,
    root_zone_drainage_diagnosis: /(root|drain|ec|ph|oxygen|salinity|ریشه|زه‌آب|زه آب|شوری|اکسیژن)/i,
    crop_load_canopy_management: /(leaf|fruit|cluster|light|canopy density|leaf area|lai|برگ|میوه|خوشه|نور|تراکم|سطح برگ|باردهی)/i,
    team_production_decision_making: /(yield|quality|labor|worker|production|cost|packing|عملکرد|کیفیت|کارگر|نیروی انسانی|تولید|هزینه|بسته‌بندی)/i
  };
  const focusPattern = focusRequirements[active1.id];
  if (focusPattern && !focusPattern.test(active1.question_focus || "")) {
    throw new Error("The specialist competency focus is only a topic summary; it lacks a concrete role-specific variable, indicator, symptom, or trade-off.");
  }
  const questionKey = normalizePhrase(question1);
  const groundingPhrases = [active1.name, ...(active1.aliases || [])]
    .map(normalizePhrase).filter(phrase => phrase.length >= 3);
  if (!groundingPhrases.some(phrase => questionKey.includes(phrase))) {
    throw new Error("The first specialist question did not name or use an alias of the active greenhouse competency.");
  }
  if (question1.length < 35 || /\bwhat is (EC|pH|VPD)\b|EC چیست|pH چیست|VPD چیست/i.test(question1)) {
    throw new Error("The first specialist question appears too basic for the stated senior experience.");
  }

  console.log("TURN 3: deliberately incorrect technical claim to test respectful detection");
  const wrongAnswer = "برای پایین آوردن VPD، دما را بالاتر می‌برم و رطوبت نسبی را کمتر می‌کنم تا گیاه تعرق بیشتری داشته باشد. بعد هم بدون بررسی دمای برگ، همین تنظیم را در کل گلخانه اجرا می‌کنم.";
  const challengeTurn = await sendTurn([
    { role: "assistant", content: opening.reply },
    { role: "user", content: profile },
    { role: "assistant", content: profileTurn.reply },
    { role: "user", content: wrongAnswer }
  ]);
  if (!challengeTurn.reply || challengeTurn.sessionId !== sessionId) throw new Error("Technical challenge turn did not continue the same session.");

  const afterChallenge = await readSession();
  const plan2 = afterChallenge.interview_state?.competency_plan;
  const items2 = Array.isArray(plan2?.items) ? plan2.items : [];
  const active2 = items2.find(item => item.id === plan2?.current_id);
  const assessment = challengeTurn.answerAssessment || {};
  const clarificationExpected = assessment.status === "needs_clarification" ||
    assessment.concern_type === "technical_error" ||
    Boolean(assessment.follow_up_question);

  console.log(JSON.stringify({
    ok: true,
    scenario: "senior_hydroponic_greenhouse_head_grower",
    checks: {
      disposableUserCreated: true,
      sessionPersisted: true,
      competencyPlanCreated: items1.length >= 2,
      activeCompetencySelected: Boolean(active1),
      firstSpecialistQuestionNotBeginnerLevel: true,
      technicalErrorChallengeDelivered: true,
      assessmentReturned: Boolean(assessment.status),
      respectfulClarificationSignal: clarificationExpected,
      sameSessionContinued: true
    },
    observed: {
      firstCompetency: active1?.id || null,
      firstCompetencyQuestion: question1,
      assessmentStatus: assessment.status || null,
      concernType: assessment.concern_type || null,
      score: Number.isInteger(assessment.score) ? assessment.score : null,
      followUpQuestion: assessment.follow_up_question || null,
      nextActiveCompetency: active2?.id || null,
      nextReply: challengeTurn.reply
    }
  }, null, 2));

  if (!clarificationExpected) {
    throw new Error("QUALITY GATE FAILED: the deliberate VPD error did not trigger a clarification signal.");
  }
} catch (error) {
  failure = error;
} finally {
  try {
    console.log("CLEANUP: removing only this run's disposable data");
    await cleanup();
    console.log("Disposable greenhouse test account and owned rows removed.");
  } catch (error) {
    console.error("CRITICAL CLEANUP FAILURE:", error.message);
    if (!failure) failure = error;
  }
}
if (failure) {
  console.error("Greenhouse quality scenario failed:", failure.message);
  process.exitCode = 1;
}
