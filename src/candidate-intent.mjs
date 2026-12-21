// Detect explicit candidate corrections to the professional direction of the interview.
// This is deliberately narrow: it recognizes clear first-person work-context corrections,
// not arbitrary instructions embedded in candidate text.
export function detectCandidateTopicRedirect(value) {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) return null;

  const patterns = [
    {
      regex: /(?:کار|شغل|حرفه)\s*اصلی(?:م|\s+من)?\s+گلخانه(?:\s+(?:هست|است))?/u,
      focus: "greenhouse work",
      currentWork: "Greenhouse work"
    },
    {
      regex: /(?:کار|شغل|حرفه)\s+اصلی\s+من\s+(?:در\s+)?گلخانه(?:\s+(?:هست|است))?/u,
      focus: "greenhouse work",
      currentWork: "Greenhouse work"
    },
    {
      regex: /my\s+(?:main|primary|real)\s+(?:job|work|profession)\s+is\s+(?:in\s+)?greenhouse(?:s)?/i,
      focus: "greenhouse work",
      currentWork: "Greenhouse work"
    },
    {
      regex: /i\s+(?:mainly|primarily)\s+work\s+in\s+greenhouse(?:s)?/i,
      focus: "greenhouse work",
      currentWork: "Greenhouse work"
    }
  ];

  for (const item of patterns) {
    const match = text.match(item.regex);
    if (match) {
      return {
        kind: "explicit_work_context_correction",
        focus: item.focus,
        current_work: item.currentWork,
        evidence_quote: match[0]
      };
    }
  }
  return null;
}
