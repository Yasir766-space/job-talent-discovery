const MAX_RESULTS = 5;
const MAX_DESCRIPTION = 1400;

function clean(value, max = 500) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function sourceQuality(domain) {
  const host = String(domain || "").toLowerCase().replace(/^www\./, "");
  if (/\.gov(?:\.[a-z]{2,3})?$/.test(host) || /(^|\.)gov\.(uk|au|ca|nz|de|fr|ie|in)$/.test(host) || host.endsWith(".europa.eu")) {
    return "government";
  }
  if (host.endsWith(".edu") || host.endsWith(".ac.uk") || host === "pubmed.ncbi.nlm.nih.gov" || host === "doi.org") {
    return "academic";
  }
  if (["iso.org", "iec.ch", "ieee.org", "asme.org", "astm.org", "ansi.org", "osha.gov"].includes(host)) {
    return "standards_or_professional_body";
  }
  return "unclassified";
}

export function roleResearchProfileKey(profile) {
  return [
    profile?.research_role || profile?.primary_role,
    profile?.specialty,
    profile?.industry,
    profile?.target_country || profile?.work_country
  ].map(value => clean(value, 120).toLowerCase()).join("|");
}

export function buildRoleResearchQuery(profile) {
  const role = clean(profile?.research_role || profile?.primary_role, 160);
  if (!role) return "";
  const parts = [
    role,
    clean(profile?.specialty, 120),
    clean(profile?.industry, 100),
    clean(profile?.target_country || profile?.work_country, 100),
    "official occupational profile responsibilities competencies skills professional standards common real-world work problems"
  ].filter(Boolean);
  return parts.join(" ").slice(0, 1024);
}

export function shouldResearchRole(profile, existingResearch) {
  const key = roleResearchProfileKey(profile);
  if (!key || !clean(profile?.research_role || profile?.primary_role)) return false;
  return !existingResearch || existingResearch.profile_key !== key ||
    !["completed", "no_results", "unavailable"].includes(existingResearch.status);
}

export function normalizeRoleResearchResults(payload, profile, query, now = () => new Date().toISOString()) {
  const rawItems = Array.isArray(payload?.items) ? payload.items : [];
  const sources = rawItems.slice(0, MAX_RESULTS).flatMap(item => {
    if (!item || typeof item !== "object") return [];
    const title = clean(item.title, 220);
    const description = clean(item.description, MAX_DESCRIPTION);
    let parsed;
    try {
      parsed = new URL(String(item.url || ""));
    } catch {
      return [];
    }
    if (parsed.protocol !== "https:" || !title) return [];
    parsed.search = "";
    parsed.hash = "";
    const domain = parsed.hostname.toLowerCase();
    return [{
      title,
      url: parsed.toString().slice(0, 1000),
      domain,
      description,
      source_quality: sourceQuality(domain)
    }];
  });
  return {
    status: sources.length ? "completed" : "no_results",
    profile_key: roleResearchProfileKey(profile),
    query: clean(query, 1024),
    researched_at: now(),
    sources
  };
}

export async function researchRole(env, profile, options = {}) {
  const query = buildRoleResearchQuery(profile);
  const profileKey = roleResearchProfileKey(profile);
  if (!query || !profileKey) {
    return { status: "skipped", profile_key: "", query: "", researched_at: null, sources: [], error_code: "role_not_identified" };
  }
  if (typeof env?.AI?.websearch !== "function") {
    return { status: "unavailable", profile_key: profileKey, query, researched_at: new Date().toISOString(), sources: [], error_code: "web_search_binding_unavailable" };
  }
  try {
    const response = await env.AI.websearch({
      gatewayId: clean(options.gatewayId || env.AI_GATEWAY_ID, 80) || "default",
      query,
      provider: "exa",
      limit: MAX_RESULTS
    });
    if (!response?.ok) {
      return { status: "unavailable", profile_key: profileKey, query, researched_at: new Date().toISOString(), sources: [], error_code: "web_search_http_error_" + String(response?.status || "unknown") };
    }
    const payload = await response.json();
    return normalizeRoleResearchResults(payload, profile, query, options.now);
  } catch {
    return { status: "unavailable", profile_key: profileKey, query, researched_at: new Date().toISOString(), sources: [], error_code: "web_search_request_failed" };
  }
}

function sanitizeClaimForSearch(value) {
  return clean(value, 360)
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, " ")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/\+?\d[\d\s().-]{7,}\d/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 260);
}

export function normalizeClaimResearchKey(value) {
  return sanitizeClaimForSearch(value).toLowerCase();
}

export function buildClaimResearchQuery(profile, claim) {
  const statement = sanitizeClaimForSearch(claim);
  if (!statement) return "";
  return [
    statement,
    clean(profile?.research_role || profile?.primary_role, 140),
    clean(profile?.specialty, 100),
    clean(profile?.target_country || profile?.work_country, 80),
    "independent technical evidence scientific research practical method operating conditions limitations"
  ].filter(Boolean).join(" ").slice(0, 1024);
}

export async function researchCandidateClaim(env, profile, claim, options = {}) {
  const query = buildClaimResearchQuery(profile, claim);
  const claimQuote = sanitizeClaimForSearch(claim);
  const profileKey = roleResearchProfileKey(profile);
  const claimKey = normalizeClaimResearchKey(claim);
  const unavailable = errorCode => ({
    status: "unavailable",
    profile_key: profileKey,
    claim_key: claimKey,
    claim_quote: claimQuote,
    query,
    researched_at: new Date().toISOString(),
    sources: [],
    error_code: errorCode
  });
  if (!query || !claimKey) return { ...unavailable("claim_not_searchable"), status: "skipped" };
  if (typeof env?.AI?.websearch !== "function") return unavailable("web_search_binding_unavailable");
  try {
    const response = await env.AI.websearch({
      gatewayId: clean(options.gatewayId || env.AI_GATEWAY_ID, 80) || "default",
      query,
      provider: "exa",
      limit: MAX_RESULTS
    });
    if (!response?.ok) return unavailable("web_search_http_error_" + String(response?.status || "unknown"));
    const payload = await response.json();
    return {
      ...normalizeRoleResearchResults(payload, profile, query, options.now),
      claim_key: claimKey,
      claim_quote: claimQuote
    };
  } catch {
    return unavailable("web_search_request_failed");
  }
}
