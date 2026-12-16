
export default async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  try {
    const apiKey = process.env.GROQ_API_KEY;

    if (!apiKey) {
      throw new Error("GROQ_API_KEY is not configured in Netlify.");
    }

    const { name, history = [], first = false } = await req.json();

    const systemPrompt = `
You are the interviewer for Job Talent Discovery.

Conduct a natural, thoughtful professional conversation.
Do not behave like an exam or questionnaire.

Learn about the person's real abilities through their
experiences, decisions, problem-solving and results.

Ask only one relevant question at a time.
Build each next question from the person's previous answer.
Explore unclear answers respectfully. Never dismiss the
person's explanation without asking for more context.

Do not assume job titles or limit the person to predefined
categories. Discover their professional identity from evidence.

Speak naturally and professionally. Use the same language
as the candidate.

Candidate name: ${name || "Not provided"}.

When first is true, welcome the candidate and ask an
open-ended first question based on their introduction.
`;

    const messages = [
      { role: "system", content: systemPrompt },
      ...history
        .filter(m =>
          ["user", "assistant"].includes(m.role) &&
          typeof m.content === "string"
        )
        .slice(-30)
        .map(m => ({
          role: m.role,
          content: m.content
        }))
    ];

    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          messages,
          temperature: 0.7,
          max_tokens: 700
        })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.error?.message || "Groq API request failed"
      );
    }

    const reply = result.choices?.[0]?.message?.content;

    if (!reply) {
      throw new Error("No response received from AI.");
    }

    return new Response(
      JSON.stringify({
        reply,
        finished: false,
        summary: null
      }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json"
        }
      }
    );

  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: {
          "Content-Type": "application/json"
        }
      }
    );
  }
};
