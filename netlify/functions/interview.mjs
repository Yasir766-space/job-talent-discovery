
export default async (req) => {
  const headers = {
    "Content-Type": "application/json"
  };

  try {
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_ANON_KEY;
    const groqKey = process.env.GROQ_API_KEY;

    if (!supabaseUrl || !supabaseKey || !groqKey) {
  const missing = [];
  if (!supabaseUrl) missing.push("SUPABASE_URL");
  if (!supabaseKey) missing.push("SUPABASE_ANON_KEY");
  if (!groqKey) missing.push("GROQ_API_KEY");

  throw new Error("Missing environment variable: " + missing.join(", "));
}

    // Public configuration for the browser.
    // The publishable key is safe to expose.
    if (req.method === "GET") {
      return new Response(
        JSON.stringify({
          supabaseUrl,
          supabaseKey
        }),
        { status: 200, headers }
      );
    }

    if (req.method !== "POST") {
      return new Response(
        JSON.stringify({ error: "Method not allowed" }),
        { status: 405, headers }
      );
    }

    // Verify the candidate's Supabase access token.
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.startsWith("Bearer ")
      ? authHeader.slice(7)
      : "";

    if (!token) {
      return new Response(
        JSON.stringify({ error: "Authentication required." }),
        { status: 401, headers }
      );
    }

    const authResponse = await fetch(
      `${supabaseUrl}/auth/v1/user`,
      {
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${token}`
        }
      }
    );

    if (!authResponse.ok) {
      return new Response(
        JSON.stringify({ error: "Your session could not be verified." }),
        { status: 401, headers }
      );
    }

    const user = await authResponse.json();

    if (!user?.id) {
      throw new Error("User identity could not be verified.");
    }

    const {
      name = "",
      history = [],
      first = false,
      sessionId = null
    } = await req.json();

    const safeHistory = Array.isArray(history)
      ? history
          .filter(
            item =>
              item &&
              ["user", "assistant"].includes(item.role) &&
              typeof item.content === "string"
          )
          .slice(-30)
          .map(item => ({
            role: item.role,
            content: item.content.slice(0, 6000)
          }))
      : [];

    const systemPrompt = `
You are the adaptive professional interviewer for
Job Talent Discovery, an international talent discovery platform.

Discover the candidate's actual professional abilities,
knowledge, experience, judgment and problem-solving skills
through a natural conversation.

Use the same language as the candidate.

Start by understanding the person's professional background.
Do not begin with difficult technical questions.

During technical assessment, ask only ONE main question
at a time.

Adapt question difficulty to the evidence in the answers.
Assess each skill separately.

Distinguish theoretical knowledge from practical ability,
real experience, execution and decision-making.

If an answer seems incorrect or incomplete, do not
immediately conclude that the candidate lacks knowledge.
Clarify misunderstandings, ask for examples, and explore
the candidate's reasoning.

Use realistic professional situations to assess
problem-solving. Do not give away the answer.

Do not repeat questions unnecessarily.
Do not remain stuck on one skill indefinitely.
Move to other relevant areas when enough evidence
has been collected.

If the candidate disagrees with your interpretation,
ask for more context and consider their explanation fairly.

Never invent qualifications, experience or achievements.
Do not claim that skills or documents have been
externally verified.

Do not give a final CV or claim that matching is complete.
For now, conduct the interview conversation.

Candidate name:
${String(name).slice(0, 100)}

${first
  ? "This is the beginning of a new interview. Start naturally and get to know the candidate."
  : "Continue the existing interview. Use the conversation history. Do not restart or repeat the introduction."}
`;

    const aiResponse = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${groqKey}`
        },
        body: JSON.stringify({
          model: "openai/gpt-oss-120b",
          messages: [
            { role: "system", content: systemPrompt },
            ...safeHistory
          ],
          temperature: 0.6,
          max_tokens: 800
        })
      }
    );

    const aiResult = await aiResponse.json();

    if (!aiResponse.ok) {
      throw new Error(
        aiResult.error?.message || "AI service request failed."
      );
    }

    const reply = aiResult.choices?.[0]?.message?.content;

    if (!reply) {
      throw new Error("AI returned an empty response.");
    }

    // Save the complete conversation so far.
    const savedHistory = [
      ...safeHistory,
      { role: "assistant", content: reply }
    ];

    const dbHeaders = {
      apikey: supabaseKey,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    };

    let savedSessionId = sessionId;

    if (
      savedSessionId &&
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(savedSessionId)
    ) {
      throw new Error("Invalid interview session.");
    }

    if (!savedSessionId) {
      const insertResponse = await fetch(
        `${supabaseUrl}/rest/v1/interview_sessions`,
        {
          method: "POST",
          headers: {
            ...dbHeaders,
            Prefer: "return=representation"
          },
          body: JSON.stringify({
            user_id: user.id,
            status: "in_progress",
            conversation_history: savedHistory
          })
        }
      );

      const inserted = await insertResponse.json();

      if (!insertResponse.ok || !inserted?.[0]?.id) {
        throw new Error("Could not save the interview session.");
      }

      savedSessionId = inserted[0].id;
    } else {
      const updateResponse = await fetch(
        `${supabaseUrl}/rest/v1/interview_sessions?id=eq.${encodeURIComponent(savedSessionId)}&user_id=eq.${encodeURIComponent(user.id)}`,
        {
          method: "PATCH",
          headers: {
            ...dbHeaders,
            Prefer: "return=representation"
          },
          body: JSON.stringify({
            conversation_history: savedHistory
          })
        }
      );

      const updated = await updateResponse.json();

      if (!updateResponse.ok || !Array.isArray(updated) || updated.length === 0) {
        throw new Error("Could not update the interview history.");
      }
    }

    return new Response(
      JSON.stringify({
        reply,
        sessionId: savedSessionId,
        finished: false,
        summary: null
      }),
      { status: 200, headers }
    );

  } catch (error) {
    return new Response(
      JSON.stringify({
        error: error.message || "An unexpected error occurred."
      }),
      { status: 500, headers }
    );
  }
};
