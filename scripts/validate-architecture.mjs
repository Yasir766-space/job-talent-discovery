import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Script } from "node:vm";

const html = await readFile("public/index.html", "utf8");
const config = JSON.parse(await readFile("capacitor.config.json", "utf8"));
const worker = await readFile("worker.js", "utf8");
const packageJson = JSON.parse(await readFile("package.json", "utf8"));
const manifestScript = await readFile("scripts/configure-android-deeplink.mjs", "utf8");
const bridge = await readFile("scripts/native-bridge.js", "utf8");
const inlineScript = html.includes("<script>") ? [null, html.split("<script>")[1].split("</script>")[0]] : null;
assert.ok(inlineScript, "Main application script must exist");
new Script(inlineScript[1]);

assert.equal(config.server, undefined, "Android must load its bundled UI, not a remote server.url");
assert.ok(html.includes("API_BASE_URL"), "UI must use the explicit API origin");
assert.ok(html.includes('<script src="./supabase-bundle.js"></script>'), "UI must load Supabase from the local app bundle");
assert.ok(!html.includes("cdn.jsdelivr.net/npm/@supabase"), "UI must not depend on a remote Supabase CDN");
assert.ok(packageJson.dependencies["@supabase/supabase-js"], "Supabase SDK must be installed as an app dependency");
assert.ok(html.includes("https://job-talent-discovery-admin-test.yaserg271.workers.dev"), "UI must target the configured Worker API");
assert.ok(html.includes('fetch(API_BASE_URL + "/api/interview")'), "UI must load configuration from the Worker");
assert.ok(html.includes('fetch(API_BASE_URL + "/api/employer"'), "Employer chat must use the Worker API");
assert.ok(worker.includes("Access-Control-Allow-Origin"), "Worker must respond with CORS headers");
assert.ok(worker.includes("OCCUPATIONAL KNOWLEDGE RESEARCH"), "Candidate interview must research the occupation before specialist assessment");
assert.ok(worker.includes("TECHNICAL CLAIM EVALUATION"), "Candidate interview must distinguish plausible, unverified and implausible claims");
assert.ok(worker.includes("ROOT-CAUSE REASONING"), "Candidate interview must assess causal reasoning across turns");
assert.ok(worker.includes('tools: [{ type: "browser_search" }]'), "Candidate interviewer must have browser research available");
assert.ok(worker.includes("tyre inflation removed internal crankshaft-bearing noise"), "Bearing example calibration must be present");
assert.ok(!worker.includes("Do NOT invent or initiate a hypothetical work simulation in this legacy interview flow"), "Role-grounded scenarios must not be globally prohibited");
assert.ok(worker.includes('"https://localhost"') || worker.includes('"capacitor://localhost"'), "Worker must allow the Android WebView origin");
assert.ok(worker.includes('"https://localhost"'), "Worker must allow secure Android localhost origin");
assert.ok(worker.includes('request.method === "OPTIONS"'), "Worker must handle CORS preflight");
assert.ok(!worker.includes('Access-Control-Allow-Origin", "*"'), "Worker must not use wildcard CORS");
assert.ok(packageJson.dependencies["@capacitor/app"], "Capacitor App plugin must be installed");
assert.ok(packageJson.dependencies["@capacitor/browser"], "Capacitor Browser plugin must be installed");
assert.ok(bridge.includes("@capacitor/app") && bridge.includes("@capacitor/browser"), "Native bridge must expose App and Browser");
assert.ok(manifestScript.includes('android:scheme="com.jobtalentdiscovery.test"'), "Android must register the OAuth URL scheme");
assert.ok(manifestScript.includes('android:host="login-callback"'), "Android must register the OAuth callback host");
assert.ok(html.includes("com.jobtalentdiscovery.test://login-callback/"), "OAuth must return to the Android deep link");
assert.ok(html.includes("JTDNativeBrowser.open"), "Native OAuth must open through Capacitor Browser");
assert.ok(html.includes("exchangeCodeForSession") && html.includes("setSession"), "OAuth callback must support PKCE and implicit tokens");


assert.ok(html.includes('id="settingsPage"') && html.includes('id="profilePage"'), "Settings and profile pages must be included");
assert.ok(html.includes("function logoutAccount()") && html.includes("function linkGoogleAccount()"), "Account login and logout controls must exist");
assert.ok(html.includes("function handleProfilePhoto(event)"), "Profile photo selection must be supported");
assert.ok(html.includes("function saveProfile()"), "Profile details must be saved");
assert.ok(html.includes("function closeCandidateChat()") && html.includes("function closeEmployerChat()"), "Both interview chats must return to their setup screens");
console.log("Static checks passed: local UI and Supabase SDK, Worker API, restricted CORS, and native OAuth browser handoff.");
