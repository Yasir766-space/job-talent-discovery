import test from "node:test";
import assert from "node:assert/strict";
import { interpretResponsibilitySelection, interpretRoleTitleConfirmation } from "../src/role-intake.mjs";

const question = "Which do you own?\n1. Engine diagnostics\n2. Electrical systems\n3. Brake service\n4. Suspension repair";

test("recognizes Persian all-items answers without requiring distinctive Persian letters", () => {
  const result = interpretResponsibilitySelection({ answer: "همه موارد", question });
  assert.equal(result.status, "selected");
  assert.equal(result.mode, "all");
  assert.deepEqual(result.responsibilities, ["Engine diagnostics", "Electrical systems", "Brake service", "Suspension repair"]);
});

test("recognizes a natural first-person Persian all-items answer", () => {
  const result = interpretResponsibilitySelection({ answer: "همه موارد شما مسئولیتهای منه", question });
  assert.equal(result.status, "selected");
  assert.equal(result.responsibilities.length, 4);
});

test("recognizes numbered and named selections", () => {
  assert.deepEqual(interpretResponsibilitySelection({ answer: "1 و 3", question }).responsibilities, ["Engine diagnostics", "Brake service"]);
  assert.deepEqual(interpretResponsibilitySelection({ answer: "Electrical systems", question }).responsibilities, ["Electrical systems"]);
});

test("recognizes explicit none and does not infer a selection from arbitrary text", () => {
  assert.equal(interpretResponsibilitySelection({ answer: "هیچکدام", question }).status, "none");
  assert.equal(interpretResponsibilitySelection({ answer: "نمی‌دانم", question }).status, "unclear");
});

test("classifies explicit role-title confirmation", () => {
  assert.equal(interpretRoleTitleConfirmation("بله، درسته"), "confirmed");
  assert.equal(interpretRoleTitleConfirmation("نه، عنوان درست نیست"), "rejected");
  assert.equal(interpretRoleTitleConfirmation("شاید"), "unclear");
});


test("parses a numbered inventory written inline in one paragraph", () => {
  const inline = "مسئولیت‌ها: 1) Engine diagnostics، 2) Electrical systems، 3) Brake service، 4) Suspension repair. Which of these do you own?";
  const result = interpretResponsibilitySelection({ answer: "همه موارد شما مسئولیتهای منه", question: inline });
  assert.equal(result.status, "selected");
  assert.deepEqual(result.responsibilities, ["Engine diagnostics", "Electrical systems", "Brake service", "Suspension repair"]);
});

test("accepts concise free-text responsibility descriptions without ownership verbs or numbers", () => {
  const result = interpretResponsibilitySelection({
    answer: "فروش محصولات گلخانه‌ای",
    question: "کدام مسئولیت‌ها را شخصاً انجام می‌دهید؟ می‌توانید آزادانه توضیح دهید."
  });
  assert.equal(result.status, "selected");
  assert.equal(result.mode, "free_text");
  assert.deepEqual(result.responsibilities, ["فروش محصولات گلخانه‌ای"]);
});

test("accepts concise responsibility descriptions and routes independent questions separately", () => {
  assert.equal(interpretResponsibilitySelection({ answer: "مدیریت فروش", question }).status, "selected");
  assert.equal(interpretResponsibilitySelection({ answer: "متوجه شدم", question }).status, "unclear");
  assert.equal(interpretResponsibilitySelection({ answer: "نمی‌دانم", question }).status, "unclear");
  for (const answer of ["خاورمیانه کجاست؟", "چرا ایران چنین وضعی دارد؟", "What is the Middle East?", "Why is this required?"]) {
    const result = interpretResponsibilitySelection({ answer, question });
    assert.equal(result.status, "question", answer);
    assert.equal(result.mode, "candidate_question", answer);
    assert.deepEqual(result.responsibilities, [], answer);
  }
});


test("recognizes English all-number acknowledgements as selecting the full inventory", () => {
  for (const answer of ["Yes all numbers", "all numbers", "all of them", "all responsibilities"]) {
    const result = interpretResponsibilitySelection({ answer, question });
    assert.equal(result.status, "selected", answer);
    assert.equal(result.mode, "all", answer);
    assert.deepEqual(result.responsibilities, ["Engine diagnostics", "Electrical systems", "Brake service", "Suspension repair"]);
  }
});
