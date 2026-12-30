import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../worker.js", import.meta.url), "utf8");

test("role discovery establishes material work environment before specialist assessment", () => {
  assert.match(worker, /WORK-ENVIRONMENT DISCOVERY — REQUIRED WHEN MATERIAL/);
  assert.match(worker, /soil-grown, hydroponic\/substrate-grown, or another system/);
  assert.match(worker, /identify the growing medium/);
  assert.match(worker, /Store the candidate's actual work-setting description in candidate_context\.work_setting/);
  assert.match(worker, /Tailor all later scenarios to the confirmed work setting/);
  assert.match(worker, /Do not apply a fixed two-question context limit/);
});

test("greenhouse head-grower inventory separates nutrient formulation from irrigation and crop steering", () => {
  assert.match(worker, /crop steering and plant\/canopy balance/);
  assert.match(worker, /fertigation and nutrient-formula design\/adjustment/);
  assert.match(worker, /irrigation scheduling and drainage\/root-zone management/);
  assert.match(worker, /climate and VPD/);
  assert.match(worker, /Do not treat irrigation evidence as proof of nutrient-formulation skill/);
});

test("every selected responsibility remains independently covered or explicitly unassessed", () => {
  assert.match(worker, /Keep every selected responsibility as a separate coverage area/);
  assert.match(worker, /Ensure every selected area is either assessed or explicitly left not_assessed/);
  assert.match(worker, /Evidence in one area must not mark another area as covered/);
});

test("environment discovery stays concise and does not infer unreported greenhouse details", () => {
  assert.match(worker, /Ask one concise question at a time/);
  assert.match(worker, /Do not infer a system, substrate, crop, equipment or scale from the job title/);
  assert.match(worker, /never treat missing exposure as weak skill/);
});
