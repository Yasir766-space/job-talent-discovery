const LANGUAGE_ALIASES = new Map([
  ["fa", "fa"], ["persian", "fa"], ["farsi", "fa"], ["فارسی", "fa"],
  ["en", "en"], ["english", "en"], ["انگلیسی", "en"],
  ["tr", "tr"], ["turkish", "tr"], ["ترکی", "tr"],
  ["ar", "ar"], ["arabic", "ar"], ["عربی", "ar"], ["العربية", "ar"]
]);

export function normalizeInterviewLanguage(value) {
  if (typeof value !== "string") return null;
  return LANGUAGE_ALIASES.get(value.trim().toLocaleLowerCase()) || null;
}

/**
 * Best-effort language detection for the initial turn only.
 * Once selected, the normalized language is persisted in interview state and
 * must take precedence over this heuristic on every subsequent turn.
 */
export function detectInterviewLanguage(input) {
  if (typeof input !== "string" || !input.trim()) return null;
  const text = input.normalize("NFKC").toLocaleLowerCase();

  if (/[پچژگکی]/u.test(text)) return "fa";
  if (/[ğüşöçıİĞÜŞÖÇ]/u.test(input)) return "tr";

  if (/[\u0600-\u06FF]/u.test(text)) {
    const persianLexicon = /(?:همه|موارد|هیچ|میتون|می\s*تون|میشه|می‌شود|مسئولیت|هستم|دارم|کارم|گلخانه|سرپرست|بپرسی|بپرس|فارسی|مکانیک|موتور|خودرو|تعمیر|سابقه|سال|می‌کنم|می کنم|شما|من)/u;
    const arabicLexicon = /(?:كل|جميع|هذه|هذا|أنا|أعمل|لدي|خبرة|العربية|يرجى|توضيح|مسؤولياتك|ماذا|هل|المرشح)/u;
    const persianHits = (text.match(new RegExp(persianLexicon.source, "gu")) || []).length;
    const arabicHits = (text.match(new RegExp(arabicLexicon.source, "gu")) || []).length;
    if (persianHits > arabicHits) return "fa";
    if (arabicHits > persianHits) return "ar";
    return "fa";
  }
  return "en";
}

export function interviewLanguageName(code) {
  return ({ fa: "فارسی", en: "English", tr: "Türkçe", ar: "العربية" })[normalizeInterviewLanguage(code)] || "English";
}


/** Explicit in-turn language requests must override persisted preferences. */
export function resolveInterviewLanguage({ requestedLanguage = null, preferredLanguage = null, fallbackText = "" } = {}) {
  return normalizeInterviewLanguage(requestedLanguage) ||
    normalizeInterviewLanguage(preferredLanguage) ||
    detectInterviewLanguage(fallbackText) ||
    "en";
}
