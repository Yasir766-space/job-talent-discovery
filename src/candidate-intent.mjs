// Detect explicit first-person corrections to the professional direction of the interview.
// This handles clear Persian and English "my main work is X" statements, not arbitrary
// instructions embedded in candidate text.
export function detectCandidateTopicRedirect(value) {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) return null;

  const patterns = [
    /(?:کار|شغل|حرفه)\s*(?:اصلی|اصلیم|اصلی\s+من)\s+([\p{L}\u200c\s-]{2,80}?)\s+(?:هست|است)/u,
    /my\s+(?:main|primary|real)\s+(?:job|work|profession)\s+is\s+(?:in\s+)?([a-z][a-z\s-]{1,60})/i,
    /i\s+(?:mainly|primarily)\s+work\s+in\s+([a-z][a-z\s-]{1,60})/i
  ];

  for (const regex of patterns) {
    const match = text.match(regex);
    if (!match) continue;
    const statedField = match[1].trim().replace(/[.!?،؛]+$/g, "").trim();
    if (!statedField || statedField.length > 80) continue;
    const isGreenhouse = /گلخانه|greenhouse/i.test(statedField);
    const currentWork = isGreenhouse ? "Greenhouse work" : statedField;
    return {
      kind: "explicit_work_context_correction",
      focus: isGreenhouse ? "greenhouse work" : currentWork,
      current_work: currentWork,
      evidence_quote: match[0].trim()
    };
  }
  return null;
}


// Recognise explicit conversational controls separately from interview answers.
export function detectCandidateConversationCommand(value) {
  const text = typeof value === "string" ? value.trim().replace(/[.!؟]+$/g, "").trim() : "";
  if (!text) return null;
  const patterns = [
    /^(?:لطفا\s*)?(?:سوال|پرسش)\s*(?:بعدی|جدید)\s*(?:(?:رو|را)\s*)?(?:بپرس|بپرسید|بپرسین|مطرح\s*کن|مطرح\s*کنید)$/u,
    /^(?:سوال|پرسش)\s*(?:بعدی|جدید)$/u,
    /^(?:ask\s+the\s+)?next\s+question(?:\s+please)?$/i,
    /^(?:please\s+)?move\s+on$/i,
    /^continue\s+(?:the\s+)?interview$/i
  ];
  return patterns.some(pattern => pattern.test(text)) ? { kind: "request_next_question" } : null;
}

// Recognise concise first-person profession statements, including "من مکانیک هستم".
export function detectCandidateTopicRedirect(value) {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) return null;
  const professions = [
    [/^(?:من\s+)?مکانیک\s+(?:هستم|ام)$/u, "مکانیکی", "automotive mechanics"],
    [/^(?:من\s+)?تعمیرکار\s+(?:خودرو|ماشین)\s+(?:هستم|ام)$/u, "تعمیرات خودرو", "automotive repair"],
    [/^(?:من\s+)?برقکار\s+(?:هستم|ام)$/u, "برق‌کاری", "electrical work"],
    [/^(?:من\s+)?جوشکار\s+(?:هستم|ام)$/u, "جوشکاری", "welding"],
    [/^(?:من\s+)?لوله\s*کش\s+(?:هستم|ام)$/u, "لوله‌کشی", "plumbing"],
    [/^(?:من\s+)?نجار\s+(?:هستم|ام)$/u, "نجاری", "carpentry"]
  ];
  for (const [pattern, label, focus] of professions) {
    if (pattern.test(text)) return {
      kind: "explicit_work_context_correction",
      focus,
      current_work: label,
      evidence_quote: text
    };
  }
  const english = text.match(/^I\s+am\s+(?:a\s+)?(mechanic|automotive technician|electrician|welder|plumber|carpenter)\.?$/i);
  if (english) {
    const field = english[1].toLowerCase();
    return {
      kind: "explicit_work_context_correction",
      focus: field === "mechanic" || field === "automotive technician" ? "automotive mechanics" : field,
      current_work: field,
      evidence_quote: text
    };
  }
  const patterns = [
    /(?:کار|شغل|حرفه)\s*(?:اصلی|اصلیم|اصلی\s+من)\s+([\p{L}\u200c\s-]{2,80}?)\s+(?:هست|است)/u,
    /my\s+(?:main|primary|real)\s+(?:job|work|profession)\s+is\s+(?:in\s+)?([a-z][a-z\s-]{1,60})/i,
    /i\s+(?:mainly|primarily)\s+work\s+in\s+([a-z][a-z\s-]{1,60})/i
  ];
  for (const regex of patterns) {
    const match = text.match(regex);
    if (!match) continue;
    const field = match[1].trim().replace(/[.!?،؛]+$/g, "").trim();
    if (!field || field.length > 80) continue;
    const greenhouse = /گلخانه|greenhouse/i.test(field);
    return {
      kind: "explicit_work_context_correction",
      focus: greenhouse ? "greenhouse work" : field,
      current_work: greenhouse ? "Greenhouse work" : field,
      evidence_quote: match[0].trim()
    };
  }
  return null;
}
