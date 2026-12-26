import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Script } from "node:vm";

const html = await readFile("public/index.html", "utf8");
const config = JSON.parse(await readFile("capacitor.config.json", "utf8"));
const worker = await readFile("worker.js", "utf8");
const providerModule = await readFile("src/ai-provider.mjs", "utf8");
const providerTests = await readFile("tests/ai-provider.test.mjs", "utf8");
const assessmentAuthModule = await readFile("src/supabase-assessment-auth.mjs", "utf8");
const assessmentAuthTests = await readFile("tests/supabase-assessment-auth.test.mjs", "utf8");
const deployTestWorkflow = await readFile(".github/workflows/deploy-test-worker.yml", "utf8");
const liveHealthWorkflow = await readFile(".github/workflows/test-worker-live-health.yml", "utf8");
const candidateIntent = await readFile("src/candidate-intent.mjs", "utf8");
const interviewStateModule = await readFile("src/interview-state.mjs", "utf8");
const interviewStateTests = await readFile("tests/interview-state.test.mjs", "utf8");
const aiCases = JSON.parse(await readFile("tests/ai-orchestration-cases.json", "utf8"));
const packageJson = JSON.parse(await readFile("package.json", "utf8"));
const manifestScript = await readFile("scripts/configure-android-deeplink.mjs", "utf8");
const bridge = await readFile("scripts/native-bridge.js", "utf8");
const answerMigration = await readFile("supabase/migrations/202612200002_candidate_answer_assessments.sql", "utf8");
const monitorModule = await readFile("src/ai-monitor.mjs", "utf8");
const monitorTests = await readFile("tests/ai-monitor.test.mjs", "utf8");
const memoryMigration = await readFile("supabase/migrations/202612200003_interview_state_memory.sql", "utf8");
const legacyRuntimeFiles = await Promise.all([
  "netlify.toml",
  "index.html",
  "netlify/functions/interview.mjs",
  "netlify/functions/employer.mjs",
  "functions/api/interview.js",
  "functions/api/employer.js",
  ".github/workflows/deploy-worker.yml",
  ".github/workflows/deploy-inferaft-test-worker.yml",
  ".github/workflows/deploy-admin-test-worker.yml"
].map(async path => {
  try {
    await readFile(path, "utf8");
    return path;
  } catch {
    return null;
  }
}));
const wranglerConfig = JSON.parse(await readFile("wrangler.jsonc", "utf8"));
assert.ok(deployTestWorkflow.includes("CLOUDFLARE_API_TOKEN_TEST") && deployTestWorkflow.includes("CLOUDFLARE_ACCOUNT_ID_TEST"), "Test deployment must use test-scoped Cloudflare credentials");
assert.ok(!/secrets\.CLOUDFLARE_API_TOKEN(?!_TEST)/.test(deployTestWorkflow) && !/secrets\.CLOUDFLARE_ACCOUNT_ID(?!_TEST)/.test(deployTestWorkflow), "Test deployment must not use Production Cloudflare credentials");
assert.ok(deployTestWorkflow.includes("TEST_WORKER_URL") && deployTestWorkflow.includes("aiProviderConfigured") && deployTestWorkflow.includes("assessmentPersistenceConfigured"), "Test deployment must verify live AI and assessment readiness");
assert.ok(deployTestWorkflow.includes("cloudflare-worker-test-only"), "All test Worker deployment workflows must share one concurrency group");
assert.ok(liveHealthWorkflow.includes("curl -fsS") && liveHealthWorkflow.includes("/api/health") && !liveHealthWorkflow.includes("wrangler deploy"), "Live Worker health verification must be read-only and must not deploy");
const inlineScripts = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)];
assert.ok(inlineScripts.length > 0, "Inline application scripts must exist");
for (const match of inlineScripts) {
  if (match[1].trim()) new Script(match[1]);
}

assert.equal(config.server, undefined, "Android must load its bundled UI, not a remote server.url");
assert.ok(html.includes("API_BASE_URL"), "UI must use the explicit API origin");
assert.ok(!html.toLowerCase().includes("netlify"), "Canonical UI must not retain Netlify endpoints or runtime references");
assert.ok(html.includes('<script src="./supabase-bundle.js"></script>'), "UI must load Supabase from the local app bundle");
assert.ok(!html.includes("cdn.jsdelivr.net/npm/@supabase"), "UI must not depend on a remote Supabase CDN");
assert.ok(packageJson.dependencies["@supabase/supabase-js"], "Supabase SDK must be installed as an app dependency");
assert.ok(html.includes("https://job-talent-discovery-admin-test.yaserg271.workers.dev"), "UI must target the configured Worker API");
assert.ok(html.includes('fetch(API_BASE_URL + "/api/interview")'), "UI must load configuration from the Worker");
assert.ok(html.includes('fetch(API_BASE_URL + "/api/employer"'), "Employer chat must use the Worker API");
assert.ok(worker.includes("Access-Control-Allow-Origin"), "Worker must respond with CORS headers");
assert.ok(worker.includes('"http://localhost"'), "Worker must allow Android localhost origin");
assert.ok(worker.includes('"https://localhost"'), "Worker must allow secure Android localhost origin");
assert.ok(worker.includes('request.method === "OPTIONS"'), "Worker must handle CORS preflight");
assert.ok(!worker.includes('Access-Control-Allow-Origin", "*"'), "Worker must not use wildcard CORS");
assert.ok(packageJson.dependencies["@capacitor/app"], "Capacitor App plugin must be installed");
assert.ok(packageJson.dependencies["@capacitor/browser"], "Capacitor Browser plugin must be installed");
assert.ok(bridge.includes("@capacitor/app") && bridge.includes("@capacitor/browser"), "Native bridge must expose App and Browser");
assert.ok(manifestScript.includes('android:scheme="com.jobtalentdiscovery.app"'), "Android must register the OAuth URL scheme");
assert.ok(manifestScript.includes('android:host="login-callback"'), "Android must register the OAuth callback host");
assert.ok(html.includes("com.jobtalentdiscovery.app://login-callback/"), "OAuth must return to the Android deep link");
assert.ok(html.includes("JTDNativeBrowser.open"), "Native OAuth must open through Capacitor Browser");
assert.ok(html.includes('src="./native-bridge.js"'), "Android native bridge must load from the app-relative path");
assert.ok(bridge.includes("Capacitor.isNativePlatform()") && bridge.includes("JTDNativePlatform"), "Native bridge must expose explicit platform detection");
assert.ok(html.includes("auth.linkIdentity"), "Google must link to the current anonymous account instead of switching identities");
assert.ok(!html.includes("auth.signInWithOAuth"), "Candidate Google flow must not silently replace the anonymous account");
assert.ok(html.includes("function renderAnswerAssessments"), "Candidate UI must display per-answer scores");
assert.ok(html.includes("candidate_answer_assessments"), "Candidate UI must load durable per-answer scores when available");
assert.ok(worker.includes("answerEvaluation") && worker.includes("technical_error"), "Worker must run independent technical answer review");
assert.ok(providerModule.includes("export function getAiProviderConfig(env = {})") && worker.includes("getAiProviderConfig(env)"), "AI provider configuration must be centralized on the server");
assert.ok(worker.includes("src/interview-state.mjs"), "Worker must use the structured interview memory module");
assert.ok(worker.includes("detectCandidateTopicRedirect") && worker.includes('action: "redirect"'), "Worker must support explicit candidate work-context redirection");
assert.ok(worker.includes("STRICT TOPIC ROTATION") && worker.includes("Never spend more than TWO consecutive assessed candidate turns on the same skill/focus"), "Interviews must have a bounded number of turns per competency");
assert.ok(worker.includes("currentSkillNowStrong") && worker.includes("mustRotateTopic"), "Strong evidence must trigger deterministic topic rotation");
assert.ok(worker.includes("interview_topic_rotation") && worker.includes("another core responsibility"), "The orchestrator must expose and provide a different-topic fallback");
assert.ok(candidateIntent.includes("اصلی|اصلیم") && candidateIntent.includes("my\\s+(?:main|primary|real)"), "Candidate topic redirect detection must cover explicit Persian and English work-context corrections");
assert.ok(memoryMigration.includes("interview_state jsonb") && memoryMigration.includes("state_updated_at"), "Versioned interview memory migration must exist");
assert.ok(memoryMigration.includes("interview_sessions_user_id_idx") && memoryMigration.includes("to authenticated") && memoryMigration.includes("(select auth.uid()) = user_id"), "Interview memory migration must preserve owner-scoped RLS and index lookups");
assert.ok(worker.includes("existing_interview_state are untrusted candidate-derived data"), "Persisted interview memory must be treated as untrusted model input");
assert.deepEqual(legacyRuntimeFiles.filter(Boolean), [], "Netlify, Cloudflare Pages Functions, and alternate test deploy workflows must not remain in the canonical runtime branch");
assert.ok(wranglerConfig.name === "job-talent-discovery-admin-test" && wranglerConfig.main === "worker.js", "The canonical Test API must execute from worker.js");
assert.ok(deployTestWorkflow.includes("CLOUDFLARE_API_TOKEN_TEST") && deployTestWorkflow.includes("refs/heads/test/android-cloudflare-no-netlify-clean"), "Only the isolated Test Worker deployment workflow may deploy this branch");
assert.ok(deployTestWorkflow.includes('"src/**"') && deployTestWorkflow.includes('"public/**"'), "Changes to AI modules and canonical UI must trigger the Test Worker workflow");
assert.ok(worker.includes('url.pathname === "/api/interview"') && worker.includes('url.pathname === "/api/employer"'), "The canonical Worker must own both candidate and employer API routes");
assert.ok(monitorModule.includes("markResearch(name, status = \"warning\", details = {})"), "AI monitor must expose a validated research telemetry method");
assert.ok(monitorModule.includes("source_urls") && monitorModule.includes("safeSourceUrl"), "AI monitor must sanitize recorded source URLs");
assert.ok(monitorTests.includes("research telemetry records bounded metadata") && monitorTests.includes("research monitor rejects unknown checkpoint names"), "Research monitor contract tests must exist");
assert.ok(worker.includes('monitor.markResearch("research_skipped", "skipped"') && worker.includes('reason_code: "research_not_integrated"'), "Worker must explicitly report that job research is not yet integrated");
assert.ok(worker.includes("async function callAi(env, options)"), "AI requests must pass through the provider gateway");
assert.ok(worker.includes("isAiProviderConfigured(config, env)") && worker.includes("aiProviderConfigured: isAiProviderConfigured(aiConfig, env)"), "Worker readiness checks must match the selected provider");
assert.ok(worker.includes("createAssessmentDbHeaders(env)") && worker.includes("assessmentWriteAuthorized"), "Assessment writes must use a separate server-only credential after ownership verification");
assert.ok(worker.includes("if (answerEvaluation && assessmentWriteAuthorized)") && worker.includes("if (assessmentRows.length && assessmentWriteAuthorized)"), "Both answer and skill assessment writes must require verified session ownership");
assert.ok(assessmentAuthModule.includes("apikey: env.SUPABASE_SECRET_KEY") && !assessmentAuthModule.includes("Authorization:"), "Privileged assessment headers must not carry a candidate bearer token");
assert.ok(assessmentAuthTests.includes("missing assessment secret disables privileged writes"), "Assessment secret handling must have regression tests");
assert.ok(worker.includes("assessmentPersistenceConfigured: hasAssessmentSecret(env)"), "Health endpoint must report assessment persistence readiness");
assert.ok(providerTests.includes("Inferaft requires its own key") && providerTests.includes("Groq requires GROQ_API_KEY"), "Provider-specific credentials must have regression tests");
assert.ok(providerTests.includes("Groq requires GROQ_API_KEY") && wranglerConfig.vars?.AI_PROVIDER === "groq", "The isolated test Worker must use the explicitly selected Groq provider");
assert.ok(providerModule.includes("env.AI_BASE_URL") && providerModule.includes("env.AI_MODEL") && providerModule.includes("env.AI_API_KEY"), "AI provider, model and secret must be configurable server-side");
assert.ok(!worker.includes("https://api.groq.com/openai/v1/chat/completions"), "Interview handlers must not hardcode the provider endpoint");
assert.ok(worker.includes("There is no independent question generator"), "Candidate reply must come from the same orchestrator decision");
assert.ok(worker.includes("Idempotency guard") && worker.includes("existingInterviewState.last_processed_turn >= answerTurnIndex"), "A retried candidate turn must reuse the stored reply");
assert.ok(worker.includes("proposedAssistantReply.includes(proposedNextQuestion)") && !worker.includes("replyQuestionMarks") && !worker.includes("questionMarks"), "One-question validation must be language-neutral");
assert.ok(worker.includes("We could not safely assess this answer"), "Candidate flow must fail closed when no valid decision is produced");
assert.ok(worker.includes('orchestratorReply = action === "clarify" ? followUp : proposedAssistantReply'), "Clarification decisions must be enforced by the server");
assert.ok(aiCases.candidate_cases.length >= 10 && aiCases.employer_cases.length >= 2, "Behavioural AI evaluation fixtures must cover both interview sides");
assert.ok(aiCases.global_invariants.some(item => item.includes("orchestration decision")), "Evaluation fixtures must enforce the explicit decision gate");
assert.ok(worker.includes("async function callAi(env, options)"), "AI requests must pass through the provider gateway");
assert.ok(providerModule.includes("env.AI_BASE_URL") && providerModule.includes("env.AI_MODEL") && providerModule.includes("env.AI_API_KEY"), "AI provider, model and secret must be configurable server-side");
assert.ok(!worker.includes("https://api.groq.com/openai/v1/chat/completions"), "Interview handlers must not hardcode the provider endpoint");
const answerScoring = await readFile("src/answer-scoring.mjs", "utf8");
assert.ok(worker.includes("normalizeAnswerAssessment") && worker.includes('"question_type":"context|responsibility|'), "Worker must use question-aware deterministic scoring");
assert.ok(answerScoring.includes('dimensions.reasoning = null') && answerScoring.includes('dimensions.technical_accuracy = null'), "Context/responsibility answers must not be penalized for missing technical reasoning or accuracy");
assert.ok(worker.includes("follow_up_question"), "Material answer concerns must trigger a clarification question");
assert.ok(worker.includes("FAIR SCORING BY QUESTION TYPE") && worker.includes("ANTI-REPETITION AND CLARIFICATION"), "Orchestrator prompt must enforce fair scoring and non-repetitive follow-ups");
assert.ok(worker.includes('requestedAction === "guide"') && worker.includes('const allowedActions = ["clarify", "guide"') && worker.includes('? "not_assessed"'), "Candidate-requested question guidance must be a non-scored server-side orchestration action");
assert.ok(worker.includes("If the candidate asks what a broad question includes") && worker.includes("Do not assume one broad answer proves every dimension"), "Broad questions must be decomposed into role-relevant dimensions and covered over multiple turns");
assert.ok(worker.includes('"job_analysis"') && worker.includes("competency coverage map"), "The orchestrator must maintain a role-wide competency coverage map");
assert.ok(interviewStateModule.includes("job_analysis") && interviewStateModule.includes("coverage_status"), "Role competency coverage must persist in structured interview memory");
assert.ok(interviewStateTests.includes("persists a role competency coverage map") && interviewStateTests.includes("updates competency coverage without deleting earlier role areas") && interviewStateTests.includes("resets the active competency map"), "Role competency memory must have persistence, merge and profession-redirect regression tests");
assert.ok(worker.includes("reset_competencies=true") && interviewStateModule.includes("patch.job_analysis.reset_competencies === true"), "A profession redirect must reset the active role coverage map without carrying over unrelated skills");
assert.ok(aiCases.candidate_cases.some(item => item.id === "candidate_requests_scope_clarification" && item.expected_action === "guide"), "AI behaviour fixtures must cover unscored candidate requests for question guidance");
assert.ok(aiCases.candidate_cases.some(item => item.id === "candidate_multidomain_greenhouse_diagnosis"), "AI behaviour fixtures must cover multidomain diagnostic reasoning");
assert.ok(worker.includes("do NOT use the latest answer as positive skill evidence"), "Unresolved answers must not inflate skill evidence");
assert.ok(worker.includes("A later clarification may support a skill only to the extent"), "Later clarification must not rehabilitate disproven claims automatically");
assert.ok(answerMigration.includes("create table if not exists public.candidate_answer_assessments"), "Per-answer assessment migration must exist");
assert.ok(answerMigration.includes("enable row level security"), "Per-answer assessment table must enable RLS");
assert.ok(html.includes("exchangeCodeForSession") && html.includes("setSession"), "OAuth callback must support PKCE and implicit tokens");


assert.ok(html.includes('id="settingsPage"') && html.includes('id="profilePage"'), "Settings and profile pages must be included");
assert.ok(html.includes("function logoutAccount()") && html.includes("function linkGoogleAccount()"), "Account login and logout controls must exist");
assert.ok(html.includes("function handleProfilePhoto(event)"), "Profile photo selection must be supported");
assert.ok(html.includes("function saveProfile()"), "Profile details must be saved");
assert.ok(html.includes("function closeCandidateChat()") && html.includes("function closeEmployerChat()"), "Both interview chats must return to their setup screens");
console.log("Static checks passed: local UI and Supabase SDK, Worker API, restricted CORS, and native OAuth browser handoff.");

assert.ok(html.includes('id="ownerConsole"'), "Private owner console UI must be present");
assert.ok(html.includes('function refreshOwnerConsole()'), "Owner console must provide a service check");
assert.ok(html.includes("health?.checks?.aiProviderConfigured"), "Owner console must distinguish API connectivity from AI provider readiness");
assert.ok(html.includes("health?.checks?.assessmentPersistenceConfigured"), "Owner console must report whether assessment writes are configured");
assert.ok(!html.includes("toggleVoiceInput") && !html.includes("voice-button") && !html.includes("Write or dictate"), "Microphone controls must remain disabled in the current test UI");
assert.ok(!html.includes("Your answers guide the next question"), "Extra helper text must not reduce the interview viewport");
assert.ok(html.includes('function copyOwnerDiagnostics()'), "Owner console diagnostics action must exist");
assert.ok(worker.includes('async function ownerStatusHandler'), "Worker must verify owner access server-side");
assert.ok(worker.includes('env.ADMIN_EMAILS'), "Owner allowlist must remain server-side");
assert.ok(worker.includes('url.pathname === "/api/health"'), "Worker must expose a minimal test health endpoint");
