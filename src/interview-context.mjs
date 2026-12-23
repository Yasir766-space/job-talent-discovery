const MAX_MODEL_HISTORY_MESSAGES = 100;
const MAX_MODEL_HISTORY_CHARACTERS = 75000;
const MAX_CANDIDATE_MESSAGE_LENGTH = 850;
const MAX_INTERVIEWER_MESSAGE_LENGTH = 500;

function boundContent(content, maxLength) {
  if (content.length <= maxLength) return content;
  const marker = "\n[Earlier text omitted]\n";
  const remaining = Math.max(0, maxLength - marker.length);
  const startLength = Math.ceil(remaining / 2);
  const endLength = Math.floor(remaining / 2);
  return content.slice(0, startLength) + marker + content.slice(-endLength);
}

export function buildInterviewModelHistory(history, assistanceLabels = {}) {
  const modelHistory = (Array.isArray(history) ? history : [])
    .slice(-MAX_MODEL_HISTORY_MESSAGES)
    .map(item => {
      const maxLength = item.role === "user"
        ? MAX_CANDIDATE_MESSAGE_LENGTH
        : MAX_INTERVIEWER_MESSAGE_LENGTH;
      let content = boundContent(String(item.content || ""), maxLength);
      if (item.role === "user" && item.ai_assistance && assistanceLabels[item.ai_assistance]) {
        content += "\n[Candidate self-report about AI assistance: " +
          assistanceLabels[item.ai_assistance] +
          ". This is self-reported context, not proof of authorship or ability.]";
      }
      return { role: item.role, content };
    });
  const totalCharacters = modelHistory.reduce((total, item) => total + item.content.length, 0);
  if (totalCharacters <= MAX_MODEL_HISTORY_CHARACTERS) return modelHistory;
  const perMessageBudget = Math.floor(MAX_MODEL_HISTORY_CHARACTERS / modelHistory.length);
  return modelHistory.map(item => ({ ...item, content: boundContent(item.content, perMessageBudget) }));
}
