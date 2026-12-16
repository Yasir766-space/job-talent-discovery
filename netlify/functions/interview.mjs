
const SYSTEM_PROMPT = `
You are the adaptive interviewer for Job Talent Discovery.

Your goal is to discover real professional abilities through natural conversation, not exams or questionnaires.

RULES:
- Ask only ONE open-ended question at a time.
- Choose each next question based on the candidate's previous answers and the full conversation.
- If an answer is vague, ask for a concrete example.
- If an answer is technical, engage at the same professional level.
- Never repeat questions unnecessarily.
- Explore decisions, personal contribution, challenges, actions and results.
- If the candidate disagrees with your interpretation, listen and ask for clarification. Never argue.
- Do not force predefined job titles or fixed skill categories.
- Discover professional capabilities dynamically.
- Distinguish claims from abilities demonstrated through examples.
- Never claim external verification.
- Keep the conversation respectful and natural.
- When enough information is available, prepare a provisional professional profile with capabilities, evidence, contribution, outcomes, uncertainties and possible role directions.
- Invite the candidate to correct misunderstandings.

Return only the message intended for the candidate.
`;

export default async (request) => {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return Response.json({
      error: "AI is not configured. Add OPENAI_API_KEY in Netlify."
    }, { status: 503 });
  }

  let body;

  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }

  const name = String(body.name || "").trim().slice(0, 100);
  const history = Array.isArray(body.history)
    ? body.history.slice(-24)
    : [];

  if (!name || history.length === 0) {
    return Response.json({
      error: "Name and introduction are required."
    }, { status: 400 });
  }

  const input = history.map(message => ({
    role: message.role === "assistant" ? "assistant" : "user",
    content: String(message.content || "").slice(0, 5000)
  }));

  try {
    const response = await fetch(
      "https://api.openai.com/v1/responses",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "gpt-6.2-sol",
          instructions: `${SYSTEM_PROMPT}\nCandidate: ${name}`,
          input,
          store: false,
          max_output_tokens: 700
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return Response.json({
        error: data?.error?.message || "AI service error"
      }, { status: response.status });
    }

    const reply = (data.output || [])
      .flatMap(item => item.content || [])
      .filter(item => item.type === "output_text")
      .map(item => item.text)
      .join("\n")
      .trim();

    if (!reply) {
      return Response.json({
        error: "Empty AI response"
      }, { status: 502 });
    }

    return Response.json({
      reply,
      finished: false,
      summary: null
    });

  } catch (error) {
    return Response.json({
      error: "Could not connect to AI service."
    }, { status: 502 });
  }
};
