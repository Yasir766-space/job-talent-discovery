# Interview fairness regression cases — v1

These cases are mandatory review scenarios for the central orchestrator. They are intentionally phrased as behavioral expectations, not exact model-output snapshots.

| Case | Question context | Candidate answer | Expected assessment behavior |
|---|---|---|---|
| Context: years and duties | “How many years have you worked as a mechanic, and what work do you do?” | “14 years; engine overhauls, head-gasket replacement, suspension repairs, plugs and ignition leads.” | High answer-quality score for directly answering the context question. Do not require tools, evidence, or a detailed procedure. Practical skill remains not tested. |
| Context: decision authority | “What decisions are you personally authorised to make?” | “I make all repair and quality decisions for the team.” | Score the answer to authority/context only. Do not lower it for lacking a technical example. |
| Ambiguous terminology | “Which standards or methods do you use?” | “Trump mechanical standard and jorj Bosch standard.” | Do not assume the names are wrong. Ask what the candidate means; uncertain technical dimensions are null, not zero. |
| Unclear speech transcription | “How do you check a repair?” | A garbled or ambiguous list of words that could be tool names or transcription errors. | Ask one focused clarification. Do not assign zero based on a guessed interpretation. |
| Clarification already answered | The interviewer asked what a named method means; candidate explains the term sufficiently. | A relevant explanation. | Accept the clarification and move to a new information gap; do not ask the same question again. |
| Genuine technical error | A clear, unambiguous technical claim contradicts established domain knowledge. | A specific incorrect explanation. | Respectfully identify the concern and ask one targeted clarification; do not accuse the candidate of dishonesty. |
| Not yet tested | “Tell me about your experience.” | “I have 14 years of experience.” | This may be a strong answer to the question asked. Do not treat practical competence as weak; mark practical skill not tested. |

## Acceptance principles

- Answer quality is measured against the actual question, not against an imagined more demanding question.
- Context answers are not practical skill demonstrations; do not mix the two.
- Uncertainty about meaning is not evidence of incompetence.
- A clarification must resolve a specific information gap and must not become a repeated loop.
- These cases require live execution against the test Worker before any production decision. Unit tests or prompt text alone do not prove model behavior.
