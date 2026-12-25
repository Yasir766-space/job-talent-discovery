function cleanHistory(items) {
  return (Array.isArray(items) ? items : [])
    .filter(item => item && ["user", "assistant"].includes(item.role) &&
      typeof item.content === "string" && item.content.trim())
    .slice(-30)
    .map(item => ({
      role: item.role,
      content: item.content.slice(0, 4000),
      ...(item.role === "user" && ["none", "translation", "editing", "generation"].includes(item.ai_assistance)
        ? { ai_assistance: item.ai_assistance }
        : {})
    }));
}

/**
 * The server-stored transcript is authoritative for an existing interview.
 * The client may append exactly one new candidate message after the latest
 * stored assistant turn; client-supplied historical assistant messages are ignored.
 */
export function reconcileInterviewHistory({ storedHistory = [], clientHistory = [] } = {}) {
  const stored = cleanHistory(storedHistory);
  const client = cleanHistory(clientHistory);

  if (!stored.length) {
    return { ok: true, status: "new_session", history: client };
  }

  const storedTail = stored[stored.length - 1];
  if (storedTail.role !== "assistant") {
    return { ok: false, reason: "stored_history_tail_invalid" };
  }

  const anchorIndex = client.findLastIndex(item =>
    item.role === storedTail.role && item.content === storedTail.content
  );

  if (anchorIndex >= 0) {
    const suffix = client.slice(anchorIndex + 1);
    if (!suffix.length) {
      return { ok: true, status: "already_processed", history: stored };
    }
    if (suffix.length !== 1 || suffix[0].role !== "user") {
      return { ok: false, reason: "unexpected_client_history_suffix" };
    }
    return {
      ok: true,
      status: "new_turn",
      history: [...stored, suffix[0]].slice(-30)
    };
  }

  const lastStoredUser = stored.findLast(item => item.role === "user");
  const latestClientUser = client.findLast(item => item.role === "user");
  if (lastStoredUser && latestClientUser?.content === lastStoredUser.content) {
    return { ok: true, status: "already_processed", history: stored };
  }

  return { ok: false, reason: "client_history_out_of_sync" };
}
