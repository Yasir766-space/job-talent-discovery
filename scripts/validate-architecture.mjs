import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const html = await readFile("public/index.html", "utf8");
const inlineScripts = [...html.matchAll(/<script\\b[^>]*>([\\s\\S]*?)<\\/script>/gi)]
  .map(match => match[1])
  .filter(source => source.trim());

assert.ok(inlineScripts.length > 0, "Expected inline application scripts");
for (const [index, source] of inlineScripts.entries()) {
  new vm.Script(source, { filename: `public/index.inline-${index}.js` });
}

const config = JSON.parse(await readFile("capacitor.config.json", "utf8"));
assert.equal(config.server, undefined, "Android must load its bundled UI, not a remote server.url");
assert.ok(html.includes("API_BASE_URL"), "UI must use the explicit API origin");

const workerSource = await readFile("worker.js", "utf8");
const moduleUrl = "data:text/javascript;base64," + Buffer.from(workerSource).toString("base64");
const { default: worker } = await import(moduleUrl);

const allowed = await worker.fetch(new Request("https://api.example/api/interview", {
  method: "OPTIONS",
  headers: {
    Origin: "http://localhost",
    "Access-Control-Request-Method": "POST",
    "Access-Control-Request-Headers": "authorization,content-type"
  }
}), {});
assert.equal(allowed.status, 204);
assert.equal(allowed.headers.get("Access-Control-Allow-Origin"), "http://localhost");

const blocked = await worker.fetch(new Request("https://api.example/api/interview", {
  method: "OPTIONS",
  headers: { Origin: "https://untrusted.example" }
}), {});
assert.equal(blocked.status, 204);
assert.equal(blocked.headers.get("Access-Control-Allow-Origin"), null);

console.log("Validation passed: UI syntax, local Android assets, explicit API origin, and restricted CORS preflight.");
