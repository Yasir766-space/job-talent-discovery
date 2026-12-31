import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
const setupStart = html.indexOf('<div id="setupFields">');
const setupEnd = html.indexOf('<div id="chatArea"', setupStart);
const setup = html.slice(setupStart, setupEnd);

test("pre-interview professional profile contains the agreed fields", () => {
  for (const id of [
    "personName", "jobTitle", "workCountries", "totalExperienceYears",
    "currentRoleYears", "careerContinuity", "lastActivePeriod",
    "educationField", "educationRelevance", "workEnvironment",
    "workType", "decisionAuthority", "intro"
  ]) assert.match(setup, new RegExp('id="' + id + '"'));
});

test("work environment offers only the four approved choices", () => {
  const start = setup.indexOf('id="workEnvironment"');
  const end = setup.indexOf("</select>", start);
  const select = setup.slice(start, end);
  assert.deepEqual(
    [...select.matchAll(/<option value="([^"]*)">/g)].map(match => match[1]),
    ["", "شرکت", "کارخانه", "بخش خصوصی", "اداره دولتی"]
  );
});

test("removed profile questions are not present in the pre-interview form", () => {
  for (const removed of ["مدت و علت وقفه", "آخرین مدرک تحصیلی", "مسیر پیشرفت شغلی", "نحوه ورود به حرفه", "میزان علاقه به حرفه"]) {
    assert.equal(setup.includes(removed), false, removed);
  }
});

test("profile context is sent in one opening message and is explicitly not skill evidence", () => {
  assert.match(html, /Candidate professional profile \(context only; not assessed skill evidence\)/);
  assert.match(html, /content: profileContext/);
  assert.match(html, /if \(!person \|\| !jobTitle\)/);
});
