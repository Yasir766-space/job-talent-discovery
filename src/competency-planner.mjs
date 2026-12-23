const clean = (value, max = 500) => typeof value === "string" ? value.trim().slice(0, max) : "";
const normalizeQuote = value => clean(value).toLocaleLowerCase().replace(/[\p{P}\p{S}]+/gu, " ").replace(/\s+/g, " ").trim();
const tokens = value => new Set(normalizeQuote(value).split(" ").filter(token => token.length > 2));
const overlap = (left, right) => {
  const a = tokens(left), b = tokens(right);
  if (!a.size || !b.size) return 0;
  const intersection = [...a].filter(token => b.has(token)).length;
  return intersection / Math.min(a.size, b.size);
};

export function collectResponsibilityEvidence(state, history = []) {
  const evidence = [];
  const add = (quote, value = "", turnIndex = 0) => {
    const exact = clean(quote);
    if (!exact) return;
    const fromHistory = history.some(message =>
      message?.role === "user" && typeof message.content === "string" && message.content.includes(exact)
    );
    if (!fromHistory && !(Number.isInteger(turnIndex) && turnIndex > 0)) return;
    if (!evidence.some(item => normalizeQuote(item.quote) === normalizeQuote(exact))) {
      evidence.push({ quote: exact, responsibility: clean(value, 300) });
    }
  };
  const responsibilities = state?.candidate_context?.responsibilities;
  if (Array.isArray(responsibilities)) {
    for (const item of responsibilities) add(item?.evidence_quote, item?.value, item?.turn_index);
  }
  return evidence.slice(0, 10);
}

export function validateCompetencyPlanProposal(items, evidence) {
  const sources = Array.isArray(evidence) ? evidence : [];
  const proposed = Array.isArray(items) ? items : [];
  const errors = [];
  const accepted = [];
  const usedSources = [];
  const seenIds = new Set();
  const distinctSources = [];
  for (const source of sources) {
    const descriptor = source.responsibility || source.quote;
    if (!distinctSources.some(prior => overlap(prior, descriptor) >= 0.75)) distinctSources.push(descriptor);
  }
  const minItems = Math.min(3, distinctSources.length);

  if (!sources.length) errors.push("no_grounded_responsibility_evidence");
  if (proposed.length < minItems) errors.push("insufficient_competency_coverage");

  for (const raw of proposed.slice(0, 10)) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      errors.push("invalid_competency_item");
      continue;
    }
    const id = clean(raw.id, 60).toLowerCase().replace(/[\s-]+/g, "_");
    const name = clean(raw.name, 120);
    const sourceQuote = clean(raw.source_quote);
    const source = sources.find(item => item.quote === sourceQuote);
    if (!/^[a-z0-9_]{2,60}$/.test(id) || !name || seenIds.has(id)) {
      errors.push("invalid_or_duplicate_competency_identity");
      continue;
    }
    if (!source) {
      errors.push("competency_source_quote_not_grounded");
      continue;
    }
    const normalizedSource = normalizeQuote(source.responsibility || source.quote);
    if (usedSources.some(prior => prior.quote === normalizeQuote(source.quote) ||
      (prior.responsibility && source.responsibility && overlap(prior.responsibility, source.responsibility) >= 0.75))) {
      errors.push("duplicate_responsibility_coverage");
      continue;
    }
    seenIds.add(id);
    usedSources.push({ quote: normalizeQuote(source.quote), responsibility: normalizedSource });
    accepted.push({ ...raw, id, name, source_quote: source.quote });
  }

  if (accepted.length < minItems && !errors.includes("insufficient_competency_coverage")) {
    errors.push("insufficient_distinct_grounded_competencies");
  }
  return {
    valid: errors.every(error => error === "duplicate_responsibility_coverage") && accepted.length >= minItems,
    items: accepted,
    errors: [...new Set(errors)],
    required_count: minItems,
    grounded_responsibility_count: distinctSources.length
  };
}
