const NORMALIZE = value => String(value || "")
  .normalize("NFKC")
  .replace(/[ي]/g, "ی")
  .replace(/[ك]/g, "ک")
  .replace(/[\u064B-\u065F]/g, "")
  .replace(/[\u200c\u200d]/g, "")
  .toLocaleLowerCase()
  .replace(/[،؛,:;.!؟?()[\]{}]/g, " ")
  .replace(/\s+/g, " ")
  .trim();

const ALL_PATTERNS = [
  /^(?:همه(?: ی)?\s*(?:موارد|موردها|موارد بالا|موارد شما|شماره(?: ها|ها)?|گزینه(?: ها|ها)?)|تمام\s*(?:موارد|موردها|شماره(?: ها|ها)?|گزینه(?: ها|ها)?)|همگی|همه شون)$/u,
  /^(?:yes )?(?:all(?: of)? (?:the )?(?:above|these|them|items|options|numbers|responsibilities)|all items|all numbers|all responsibilities|everything|every item|every number)$/i,
  /^(?:hepsi|tümü|bütün seçenekler|tüm numaralar)$/u
];
const NONE_PATTERNS = [
  /^(?:هیچ\s*(?:کدام|کدوم|موردی|یک)|هیچکدام|هیچکدوم|انتخاب\s*نکردم)$/u,
  /^(?:none|none of these|none of them|neither|not applicable|no items)$/i,
  /^(?:hiçbiri|hicbiri|hiçbiri değil)$/u
];

function extractInventory(question) {
  const source = String(question || "");
  // Match numbered items regardless of whether they start a line or follow
  // punctuation in a single paragraph (common in generated responsibility lists).
  const markers = [...source.matchAll(/([0-9۰-۹]{1,2})\s*[.)、-]\s*/gu)];
  const items = [];
  if (markers.length) {
    for (let index = 0; index < markers.length; index += 1) {
      const marker = markers[index];
      const start = marker.index + marker[0].length;
      const end = index + 1 < markers.length ? markers[index + 1].index : source.length;
      const label = source.slice(start, end)
        .replace(/[،,;؛]+\s*$/u, "")
        .replace(/\s*(?:کدام(?:یک| یک)?|which of these|which ones|which items|which do you own).{0,180}$/iu, "")
        .replace(/[.؟?]+\s*$/u, "")
        .trim();
      if (label && label.length < 180) items.push(label);
    }
  } else {
    for (const line of source.split(/\r?\n/)) {
      const match = line.trim().match(/^(?:[-•])\s*(.+?)\s*$/u);
      if (match?.[1]) items.push(match[1].trim().slice(0, 180));
    }
  }
  return [...new Set(items)];
}

export function interpretResponsibilitySelection({ answer, question }) {
  const raw = typeof answer === "string" ? answer.trim() : "";
  const normalized = NORMALIZE(raw);
  if (!normalized) return { status: "unclear", responsibilities: [], mode: "unclear" };

  if (NONE_PATTERNS.some(pattern => pattern.test(normalized))) {
    return { status: "none", responsibilities: [], mode: "none" };
  }

  const inventory = extractInventory(question);
  const allSelected = ALL_PATTERNS.some(pattern => pattern.test(normalized)) ||
    normalized.startsWith("همه موارد") ||
    normalized.startsWith("تمام موارد") ||
    /^(?:all(?: of)? (?:the )?(?:above|these|them|items|options)|all items|everything|every item)(?:\s|$)/i.test(normalized);
  if (allSelected && inventory.length) {
    return { status: "selected", responsibilities: inventory, mode: "all" };
  }

  const numberMatches = [...raw.matchAll(/(?:^|[^0-9])([0-9۰-۹]{1,2})(?=$|[^0-9])/gu)]
    .map(match => Number(match[1].replace(/[۰-۹]/g, digit => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))))
    .filter(number => Number.isInteger(number) && number > 0 && number <= inventory.length);
  const selectedByNumber = [...new Set(numberMatches)].map(number => inventory[number - 1]);
  if (selectedByNumber.length) {
    return { status: "selected", responsibilities: selectedByNumber, mode: "numbered" };
  }

  const selectedByText = inventory.filter(item => {
    const itemKey = NORMALIZE(item);
    return itemKey.length >= 3 && normalized.includes(itemKey);
  });
  if (selectedByText.length) {
    return { status: "selected", responsibilities: selectedByText, mode: "named" };
  }

  // The prompt already asks the candidate to identify work they personally own
  // and explicitly permits free-form descriptions. Treat a substantive text answer
  // as context even when it is a concise noun phrase (for example, "فروش محصولات گلخانه‌ای").
  // Do not force candidates to repeat ownership verbs or choose numbered items.
  const nonAnswers = /^(?:متوجه شدم|ممنون|مرسی|باشه|اوکی|نمی.?دانم|نمی.?دونم|اطلاعی ندارم|بله|آره|اره|خیر|نه|شاید|توضیحی ندارم|نظری ندارم|understood|thanks|thank you|okay|ok|i don.?t know|not sure|yes|no|maybe)$/iu;
  const hasWords = /[\p{L}]{3,}/u.test(normalized);
  // Questions during role intake are information requests, not failed selections.
  // The Worker answers them without scoring or storing them as responsibilities.
  const looksLikeQuestion = /[؟?]|^(?:چرا|چطور|چگونه|کجا|چیست|چی|چه|آیا|what|why|where|how|who|when|which|can you|could you|is there|does|do)\\b/iu.test(raw.trim());
  if (looksLikeQuestion && hasWords) {
    return { status: "question", responsibilities: [], mode: "candidate_question" };
  }
  const ownership = /(?:مسئولیت|وظیفه|انجام می.?دم|بر عهده|کار منه|my responsibility|i handle|i do|i own|sorumluluğum|ben yapıyorum)/iu.test(raw);
  const substantiveFreeText = raw.length >= 3 && hasWords && !nonAnswers.test(normalized);
  if ((ownership && raw.length >= 5) || substantiveFreeText) {
    return { status: "selected", responsibilities: [raw.slice(0, 180)], mode: "free_text" };
  }

  return { status: "unclear", responsibilities: [], mode: "unclear" };
}

export function interpretRoleTitleConfirmation(answer) {
  const text = NORMALIZE(answer);
  if (!text) return "unclear";
  if (/^(?:نه|خیر|نیست|اشتباهه|درست نیست|تایید نمی کنم|تأیید نمی‌کنم|no|nope|incorrect|not correct|i disagree|hayır|yanlış)(?:\s|$)/iu.test(text)) return "rejected";
  if (/^(?:(?:بله|آره|اره|درسته|تایید|تأیید|موافقم|همینه|همین است|yes|yeah|correct|confirmed|i agree|that is right|doğru|evet|onaylıyorum)(?:\s|$))+/iu.test(text)) return "confirmed";
  return "unclear";
}
