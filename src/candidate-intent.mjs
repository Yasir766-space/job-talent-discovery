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
