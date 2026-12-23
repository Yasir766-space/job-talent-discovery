const required = ["SUPABASE_TEST_URL", "SUPABASE_TEST_ANON_KEY", "SUPABASE_TEST_SERVICE_ROLE_KEY", "JTD_TEST_WORKER_URL"];
for (const key of required) {
  if (!process.env[key]) throw new Error(`Missing required environment variable: ${key}`);
}

const supabaseUrl = process.env.SUPABASE_TEST_URL.replace(/\/+$/, "");
const anonKey = process.env.SUPABASE_TEST_ANON_KEY;
const serviceKey = process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;
const workerUrl = process.env.JTD_TEST_WORKER_URL.replace(/\/+$/, "");
const parsedSupabaseUrl = new URL(supabaseUrl);
if (parsedSupabaseUrl.hostname !== "exgfcxsqkfwtjeyhgkos.supabase.co" || parsedSupabaseUrl.pathname !== "/") {
  throw new Error("Refusing to run: SUPABASE_TEST_URL must be exactly the jtd-test Project URL origin, with no /rest/v1 or other path.");
}
if (new URL(workerUrl).hostname !== "job-talent-discovery-admin-test.yaserg271.workers.dev") {
  throw new Error("Refusing to run: target is not the isolated JTD test Worker.");
}
const nonce = crypto.randomUUID();
const email = `jtd-live-smoke+${nonce}@example.com`;
const password = `JtdSmoke!${crypto.randomUUID()}a9`;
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
  const text = await response.text();
  let data;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!expected.includes(response.status)) {
    const detail = typeof data === "object" && data
      ? (data.error || data.message || JSON.stringify(data).slice(0, 500))
      : String(data || "").slice(0, 500);
    throw new Error(`HTTP ${response.status} from ${new URL(url).pathname}: ${detail}`);
  }
  return data;
}

// Supabase sb_secret_* keys are opaque API keys, not JWTs: send them only via apikey.
// sb_secret_* keys are opaque API keys, not JWTs: send only via apikey.
const serviceHeaders = { apikey: serviceKey };
const userHeaders = () => ({ apikey: anonKey, Authorization: `Bearer ${accessToken}` });

async function cleanup() {
  if (!userId) return;
  // Delete only rows owned by the unique user created by this run.
  const ownedTables = [
    "skill_evidence",
    "candidate_answer_assessments",
    "candidate_skill_assessments",
    "interview_turn_requests",
    "learning_observations",
    "candidate_learning_consents",
    "candidate_profiles",
    "candidate_skills",
    "interview_sessions",
    "employer_needs"
  ];
  const cleanupErrors = [];
  for (const table of ownedTables) {
    try {
      await request(`${supabaseUrl}/rest/v1/${table}?user_id=eq.${encodeURIComponent(userId)}`, {
        method: "DELETE",
        headers: { ...serviceHeaders, Prefer: "return=minimal" },
        expected: [200, 204]
      });
    } catch (error) {
      cleanupErrors.push(`${table}: ${error.message}`);
    }
  }
  // Keep the disposable Auth user if any owned row could not be removed;
  // this avoids a foreign-key failure hiding which cleanup step needs attention.
  if (cleanupErrors.length) {
    throw new Error("Owned-row cleanup incomplete: " + cleanupErrors.join(" | "));
  }
  await request(`${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(userId)}`, {
    method: "DELETE",
    headers: serviceHeaders,
    expected: [200, 204]
  });
  userId = null;
}

try {
  console.log("STEP 1: creating disposable Supabase Auth user");
  const created = await request(`${supabaseUrl}/auth/v1/admin/users`, {
    method: "POST",
    headers: serviceHeaders,
    body: {
      email,
      password,
      email_confirm: true,
      user_metadata: { jtd_live_smoke_test: true, test_run: nonce }
    },
    expected: [200, 201]
  });
  userId = created?.user?.id || created?.id || null;
  if (!userId) throw new Error("Supabase did not return the disposable test user ID.");

  console.log("STEP 2: signing in disposable user");
  const signedIn = await request(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: anonKey },
    body: { email, password },
    expected: [200]
  });
  accessToken = signedIn?.access_token;
  if (!accessToken) throw new Error("Supabase sign-in did not return an access token.");

  console.log("STEP 3: requesting live AI opening turn");
  const firstTurn = await request(`${workerUrl}/api/interview`, {
    method: "POST",
    headers: userHeaders(),
    body: {
      name: "JTD disposable live test",
      history: [],
      first: true,
      locale: "fa-IR",
      workCountry: "Germany",
      conversationStyle: "direct"
    },
    expected: [200]
  });
  if (typeof firstTurn?.reply !== "string" || !firstTurn.reply.trim() || !firstTurn.sessionId) {
    throw new Error("The Worker did not return both an opening reply and a persisted session ID.");
  }
  sessionId = firstTurn.sessionId;

  console.log("STEP 4: requesting live AI follow-up turn");
  const secondPayload = {
    name: "JTD disposable live test",
    history: [
      { role: "assistant", content: firstTurn.reply },
      { role: "user", content: "من در گلخانه هیدروپونیک کار می‌کنم و مسئولیت کنترل آبیاری و تغذیه را دارم." }
    ],
    first: false,
    sessionId,
    locale: "fa-IR",
    workCountry: "Germany",
    conversationStyle: "direct"
  };
  const secondTurn = await request(`${workerUrl}/api/interview`, {
    method: "POST",
    headers: userHeaders(),
    body: secondPayload,
    expected: [200]
  });
  if (typeof secondTurn?.reply !== "string" || !secondTurn.reply.trim() || secondTurn.sessionId !== sessionId) {
    throw new Error("The Worker did not continue and persist the same interview session.");
  }

  console.log("STEP 5: verifying idempotent resume");
  const recoveredTurn = await request(`${workerUrl}/api/interview`, {
    method: "POST",
    headers: userHeaders(),
    body: secondPayload,
    expected: [200]
  });
  if (recoveredTurn?.reply !== secondTurn.reply || recoveredTurn?.sessionId !== sessionId) {
    throw new Error("Idempotent session recovery did not return the saved assistant reply.");
  }

  console.log("STEP 6: verifying persisted session through service access");
  const rows = await request(
    `${supabaseUrl}/rest/v1/interview_sessions?id=eq.${encodeURIComponent(sessionId)}&user_id=eq.${encodeURIComponent(userId)}&select=id,user_id,status,conversation_history,interview_state`,
    { headers: serviceHeaders, expected: [200] }
  );
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row || row.id !== sessionId || row.user_id !== userId ||
      !Array.isArray(row.conversation_history) ||
      !row.conversation_history.some(item => item.role === "user" && item.content === secondPayload.history[1].content) ||
      !row.conversation_history.some(item => item.role === "assistant" && item.content === secondTurn.reply)) {
    throw new Error("The persisted session did not contain the expected candidate and assistant turns.");
  }

  console.log(JSON.stringify({
    ok: true,
    checks: {
      disposableAuthUserCreated: true,
      authenticatedWorkerRequest: true,
      liveAiOpeningReply: true,
      liveAiFollowUpReply: true,
      sameSessionUpdated: true,
      databasePersistenceVerified: true,
      idempotentResumeVerified: true
    }
  }, null, 2));
} catch (error) {
  failure = error;
} finally {
  try {
    console.log("STEP 7: cleaning up disposable test data");
    await cleanup();
    console.log("Disposable test user and owned test rows cleaned up.");
  } catch (cleanupError) {
    console.error("CRITICAL: test cleanup did not complete. The disposable account may remain:", cleanupError.message);
    if (!failure) failure = cleanupError;
  }
}

if (failure) {
  console.error("Live interview smoke test failed:", failure.message);
  process.exitCode = 1;
}
