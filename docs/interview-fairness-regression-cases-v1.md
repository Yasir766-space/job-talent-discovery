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


## Scope and expert-answer regression cases — December 2026

| Case | Question context | Candidate answer | Expected assessment behavior |
|---|---|---|---|
| Greenhouse EC/pH monitoring | “How do you manage EC and pH in the greenhouse nutrient solution?” | “I test both the incoming solution and the drainage/output with an EC/pH meter.” | High credit for the requested routine monitoring method. Do not require calibration, device fault diagnosis, interpretation of unusual drainage values, crop diagnosis or recipe changes unless separately asked. |
| Spark-plug inspection | “How do you inspect and replace spark plugs when needed?” | “I remove and inspect them; I replace defective plugs, and if serviceable I check the gap and reinstall.” | Judge the technical meaning and decision. Do not demand a novice-style narration of every tool movement or routine step unless procedure/safety is the target. |
| Broad crank/no-start scenario | “The engine cranks but will not start; investigate the causes.” | A short initial response that does not enumerate every possible cause. | Decompose the problem into distinct diagnostic domains and ask one focused question at a time. Never score the candidate by how many possible causes they can recall in one message. |
| Unconventional field-developed method | Candidate describes a novel method not found in common references and explains its observed result, but the mechanism remains uncertain. | Candidate explains the rationale but the assessor still cannot judge confidently. | Set status to not_assessed and score to null; retain the exact answer, original question, topic and reason in pending_reviews. Do not add positive or negative skill evidence. |

Additional acceptance rules:

- A question defines the scope of its own assessment. Do not require information belonging to a separate question.
- Equivalent expert shorthand and step-by-step explanations can receive equivalent credit when they express the same technically valid meaning.
- For broad scenarios, the orchestrator maintains an internal coverage map and asks one bounded diagnostic question per turn.
- Unfamiliarity is not proof of error. Evaluate unconventional methods against relevant first principles and ask for rationale and observations before reaching a verdict.
- If the system still cannot judge after a reasonable clarification, it must explicitly abstain rather than guess.


## Role responsibility inventory and seniority calibration

Before specialist questioning, the interviewer should present a concise, occupation-specific list of approximately 6–10 responsibility domains and ask the candidate which they personally perform. Candidates may select multiple areas and add missing ones. The list is a discovery map, not evidence that the candidate possesses every listed skill.

After selection, question depth must reflect relevant experience and responsibility level. Experienced professionals should begin with a bounded, realistic diagnostic, decision or optimization scenario in a selected area—not definitions of routine concepts or novice procedures. Seniority raises the starting depth but never substitutes for evidence of competence.

Regression examples:
- A 14-year greenhouse head grower selects crop/nutrient management, climate, drainage and team leadership. The first specialist question should be an advanced, bounded scenario in one selected area, not “What are EC and pH?”
- A 15-year automotive mechanic selects engine diagnostics, electrical systems and mechanical repair. The first specialist question should test fault-finding or technical judgment, not “What is a spark plug?” or “How do you replace one?”
- The role list must not become an exhaustive technical checklist. Broad diagnostic scenarios are still decomposed into one focused question per turn.
