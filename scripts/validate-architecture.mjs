import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile("public/index.html", "utf8");
const config = JSON.parse(await readFile("capacitor.config.json", "utf8"));
const worker = await readFile("worker.js", "utf8");

assert.equal(config.server, undefined, "Android must load its bundled UI, not a remote server.url");
assert.ok(html.includes("API_BASE_URL"), "UI must use the explicit API origin");
assert.ok(html.includes("https://job-talent-discovery.yasirg271.workers.dev"), "UI must target the configured Worker API");
assert.ok(html.includes('fetch(API_BASE_URL + "/api/interview")'), "UI must load configuration from the Worker");
assert.ok(html.includes('fetch(API_BASE_URL + "/api/employer"'), "Employer chat must use the Worker API");
assert.ok(worker.includes("Access-Control-Allow-Origin"), "Worker must respond with CORS headers");
assert.ok(worker.includes('"http://localhost"'), "Worker must allow Android localhost origin");
assert.ok(worker.includes('"https://localhost"'), "Worker must allow secure Android localhost origin");
assert.ok(worker.includes('request.method === "OPTIONS"'), "Worker must handle CORS preflight");
assert.ok(!worker.includes('Access-Control-Allow-Origin", "*"'), "Worker must not use wildcard CORS");

console.log("Static architecture checks passed: bundled Android UI, explicit Worker API origin, and restricted CORS configuration.");
