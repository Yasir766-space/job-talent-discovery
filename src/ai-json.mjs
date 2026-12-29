/**
 * Normalize OpenAI-compatible model content and parse its JSON object.
 * Supports plain text, fenced JSON, bounded JSON surrounded by prose,
 * and arrays of text blocks. Never invent missing fields.
 */
export function parseAiJsonContent(content) {
  if (content && typeof content === "object" && !Array.isArray(content)) {
    if (typeof content.text === "string") return parseAiJsonContent(content.text);
    return content;
  }
  let raw = "";
  if (typeof content === "string") raw = content;
  else if (Array.isArray(content)) {
    raw = content.map((part) => {
      if (typeof part === "string") return part;
      if (part && typeof part.text === "string") return part.text;
      return "";
    }).filter(Boolean).join("\n");
  } else throw new Error("AI model returned an unsupported content format.");

  const withoutReasoning = raw.replace(/<think\\b[^>]*>[\\s\\S]*?<\\/think\\s*>/gi, " ").trim();\n  const cleaned = withoutReasoning.replace(/^\\uFEFF/, "").trim()
    .replace(/^\x60{3}(?:json)?\s*/i, "")
    .replace(/\s*\x60{3}$/i, "").trim();
  const candidates = [cleaned];
  const start = cleaned.indexOf("{");
  if (start >= 0) {
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let index = start; index < cleaned.length; index += 1) {
      const character = cleaned[index];
      if (inString) {
        if (escaped) escaped = false;
        else if (character === "\\") escaped = true;
        else if (character === '"') inString = false;
        continue;
      }
      if (character === '"') inString = true;
      else if (character === "{") depth += 1;
      else if (character === "}") {
        depth -= 1;
        if (depth === 0) {
          candidates.push(cleaned.slice(start, index + 1));
          break;
        }
      }
    }
  }
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
    } catch {
      // Try the next bounded candidate; do not silently repair malformed JSON.
    }
  }
  throw new Error("AI model returned invalid JSON content.");
}
