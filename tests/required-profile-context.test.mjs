import test from "node:test";
import assert from "node:assert/strict";
import {
  getMissingRequiredProfileField,
  getRequiredProfileQuestion
} from "../src/required-profile-context.mjs";

test("requires country before relevant experience, one field at a time", () => {
  assert.equal(getMissingRequiredProfileField({}), "work_country");
  assert.equal(getMissingRequiredProfileField({ workCountry: "Germany" }), "experience_years");
  assert.equal(getMissingRequiredProfileField({ workCountry: "Germany", experienceYears: "12 years" }), null);
});

test("does not ask again for context already supplied", () => {
  assert.equal(getMissingRequiredProfileField({
    workCountry: "Iran",
    experienceYears: "14 years"
  }), null);
});

test("allows an explicit candidate decision not to disclose either field", () => {
  assert.equal(getMissingRequiredProfileField({ countryDeclined: true }), "experience_years");
  assert.equal(getMissingRequiredProfileField({
    countryDeclined: true,
    experienceDeclined: true
  }), null);
});

test("asks each required question in the candidate language", () => {
  assert.match(getRequiredProfileQuestion("work_country", "fa"), /کدام کشور/);
  assert.match(getRequiredProfileQuestion("experience_years", "tr"), /kaç yıllık/);
  assert.match(getRequiredProfileQuestion("work_country", "ar"), /أي بلد/);
  assert.match(getRequiredProfileQuestion("experience_years", "unknown"), /How many years/);
});
