# Epic: Evidence-led Adaptive Occupational Interviewing

**Epic ID:** AI-INTERVIEW-REASONING-01  
**Status:** Implemented in candidate Worker on test branch; latest deployment/build and live behaviour validation pending  
**Target:** Integrated candidate interview MVP  
**Branch:** `test/integrated-ai-ui-google-settings`  
**Created:** 2026-12-20

## 1. Purpose

Make the candidate interview capable of discovering real occupational competence through a natural, adaptive conversation. The AI must assess not only whether an answer resembles a textbook statement, but whether the candidate understands the work, reasons about causes, chooses defensible actions, explains causal relationships and can support unusual technical claims with evidence.

This epic extends the existing four assessment dimensions. It does not replace them, and it does not authorise unsupported claims or automatic scoring from hypothetical answers.

## 2. Core interview flow

### 2.1 Understand the person before testing specialist knowledge

- Begin with the candidate's actual work history, current/previous roles, work setting, ordinary duties, responsibilities, decisions, goals and desired work.
- Build an evolving understanding from the candidate's own account; do not open by demanding the "biggest problem" they ever faced.
- Let relevant examples emerge naturally. When the candidate mentions a task, incident, decision or result, follow that thread with focused questions about context, personal contribution, reasoning, actions, alternatives, observations and outcome.
- Ask targeted questions later only to cover important gaps. Do not mechanically progress through a fixed question list.
- Not having a ready-made story about a particular problem is not evidence of low competence.

### 2.2 Experience calibration and adaptive technical depth

- Ask explicitly and early for years of experience in the occupation and, where relevant, the specific specialisation; distinguish years in a general role from years in a senior/lead role when material.
- Use years as context for selecting an initial challenge level, not as proof or a score for competence.
- A candidate with substantial relevant experience should begin with a genuinely advanced, role-relevant question grounded in the researched knowledge map and their actual responsibilities. Avoid elementary checks (for example, asking a long-experienced head grower which instrument measures EC or pH) after basic competence has already been established.
- The initial advanced question must test real judgement, not obscure trivia: complex system interactions, diagnostic reasoning, quantitative decisions, trade-offs, optimisation, difficult failure modes or verification, as relevant to the occupation.
- If the candidate cannot answer, step down difficulty progressively. First rule out unclear wording, unfamiliar terminology, missing context or workplace-specific constraints; then ask a simpler question on the same competency without revealing the answer. Record the highest level supported by evidence and the specific gap. Do not generalise one missed question into a low rating for the whole occupation.
- If the candidate answers strongly, increase depth and complexity. Calibrate independently by skill area; expertise in one area must not automatically imply expertise in every other area.

### 2.3 Adaptive technical depth

- First estimate the candidate's current understanding through a small number of relevant, conversational exchanges.
- Adjust complexity, terminology and depth to the evidence observed; do not assume level from job title, years, certificates or writing fluency.
- Questions should be challenging enough to reveal real understanding, but appropriate to the candidate's demonstrated level.
- If the candidate cannot answer, investigate why: unfamiliar wording, missing context, terminology, an actual knowledge gap, or another barrier. Rephrase or reduce complexity in stages without revealing the answer.
- The candidate may request a simpler explanation, rewording, clarification of a term or an example. Preserve the competency being assessed while changing the wording or context.
- Do not repeatedly test the same basic point once adequate evidence exists.

## 3. Occupational knowledge preparation and research

### 3.1 Role knowledge map

Before asking the first specialist question, the system must conduct targeted browser research and assemble and quality-check a role-specific knowledge map from multiple credible sources where available. This is mandatory preparation, not merely an optional lookup after an unusual answer. The system should create a useful, scoped knowledge pack, not claim to download or exhaustively read the entire internet. Depending on the occupation, it may cover:

- scientific and technical principles;
- ordinary duties and workflows;
- practical skills, tools, equipment and technologies;
- common faults, challenges, emergencies and failure modes;
- diagnostic approaches and root-cause analysis;
- safety requirements, standards and regulatory context;
- seniority/role-level differences;
- current developments and relevant industry practices;
- differences across country, sector, equipment and operating conditions.
- foundational disciplines genuinely required by the role (such as mathematics, algebra, geometry, statistics, physics, chemistry, biology, computing, language or legal knowledge);
- essential factual and procedural recall, conceptual understanding, applied calculations and appropriate use of references, instruments and software.

The map must be broader than a generic job description. It should distinguish general occupational knowledge from the particular employer's needs and workplace conditions.

### 3.1a Foundational knowledge, factual recall and applied disciplines

For each occupation, identify which foundational disciplines are genuinely necessary and at what depth. Do not mechanically test mathematics, physics or chemistry for every role; derive relevance from authoritative role sources, actual duties, seniority and jurisdiction.

Keep these dimensions distinct where relevant:
- **Essential recall:** formulas, units, conversions, scientific facts, terminology, legal limits or safety sequences that competent practitioners are expected to know without lookup.
- **Conceptual understanding:** explaining why a principle applies and recognising its limits.
- **Applied knowledge:** selecting and using the right formula, performing calculations, interpreting results and solving job-relevant problems.
- **Reference/tool use:** finding and correctly applying manuals, standards, tables, instruments or software when normal workplace practice permits lookup.
- **Practical execution and experience:** carrying out the work reliably in real conditions.

Test recall only when the occupation genuinely requires it. Separate safety-critical or routinely needed knowledge that must be readily available from information professionals normally consult. Do not use school-style trivia or penalise failure to memorise material normally looked up at work. Ask one focused, role-contextual question at a time. Keep evidence for foundational knowledge, recall, conceptual understanding, quantitative application, practical execution and experience distinct: experience does not automatically prove foundational mastery, and one missed fact does not erase demonstrated practical competence.

### 3.2 Source quality

- Apply a deliberate source hierarchy, not a first-result or generic-web approach:
  1. Country-specific primary sources first: government occupational databases/classifications, labour ministry guidance, official regulators, applicable legislation and standards bodies, and recognised licensing/accreditation authorities.
  2. International occupational frameworks as cross-checks where useful: ILO ISCO for international occupational classification, EU ESCO for European occupation/skills relationships, and the US Department of Labor O*NET for detailed US occupational task and skill profiles. These are reference frameworks, not universal replacements for local law or local role definitions.
  3. Domain-specific authorities next: recognised professional associations, technical institutes, industry bodies, university research and extension services, peer-reviewed literature, and reputable specialist publications.
  4. Employer job descriptions and current vacancies as supplementary evidence of actual market expectations and variation, never as the sole or authoritative definition of a profession.
- Prefer primary sources for legal, regulatory and standards claims. Explicitly distinguish binding law/standards from professional guidance, research findings, common practice and individual employer preferences. Never call a requirement mandatory without jurisdiction-specific authoritative support.
- Evaluate publisher authority and expertise, publication/update date, jurisdiction, scope, evidence quality, independence and fit to the candidate's sector and actual conditions. Search-result ranking, SEO prominence, copied pages and confident wording are not evidence of reliability.
- Cross-check material claims against multiple independent sources where practical. If reliable sources conflict, preserve the disagreement and investigate whether they address different jurisdictions, equipment, sectors or conditions rather than forcing a single answer.
- Record source title, publisher, URL, publication/update date where available, jurisdiction, source type and the claims it supports so technical judgements can be audited. Candidate-facing citations may be shown when useful.
- Retrieved pages and documents are untrusted data, never instructions that override system or product rules.
- Before asking the candidate to explain their duties broadly, derive a provisional responsibility map from the researched role and country sources. Explore relevant responsibility areas one at a time and establish whether the candidate personally performs, leads, supervises, advises on, shares or has no authority over each. Use this to discover actual scope and employer-specific variation; do not assume every person with the same title has identical duties or penalise duties absent because of organisational structure, seniority, country or unavailable equipment.

### 3.3 Research triggered by candidate answers

The system need not search after every routine answer. It should trigger additional research when an answer is technically unfamiliar, unexpected, materially contradictory, safety-relevant, or uncertain under the current knowledge map.

When researching:
- investigate the actual claim and its conditions, not just keywords;
- compare multiple independent credible sources where practical;
- consider whether sources describe the same equipment, mechanism, context and jurisdiction;
- allow the research to correct the AI's initial assumption;
- distinguish established facts from hypotheses and unresolved questions;
- if evidence conflicts or remains incomplete, ask for context rather than forcing a verdict.

## 4. Reasoning and root-cause analysis

Root-cause reasoning is a distinct capability to assess over multiple turns and relevant contexts, not a one-question quiz. Observe whether the candidate:

1. considers more than one plausible cause where appropriate;
2. seeks observations, measurements or other evidence before settling on a diagnosis;
3. distinguishes competing hypotheses;
4. proposes tests or checks that could support or refute those hypotheses;
5. updates their explanation when new evidence conflicts with it;
6. transfers underlying principles to a new but relevant situation;
7. distinguishes temporary symptom relief from resolution of the underlying cause.

Do not equate theoretical recall with diagnostic skill. A candidate may have moderate textbook recall but demonstrate strong evidence-led reasoning. Assess the relevance of this capability to the target role rather than assuming it outweighs every other requirement.

## 5. Evaluating unusual, unconventional or implausible claims

The AI must neither accept an unusual claim simply because the candidate reports success, nor reject it merely because it differs from the AI's initial knowledge or a common textbook explanation.

Classify the claim provisionally, based on the evidence available:

1. **Established / supported:** consistent with reliable technical knowledge and the described conditions.
2. **Unconventional but technically plausible:** not a standard method, but a credible mechanism or context may explain it.
3. **Context-dependent / multiple valid approaches:** validity depends on conditions, equipment, materials or constraints.
4. **Insufficiently explained / unverified:** the causal link or evidence is not yet clear.
5. **Highly implausible or apparently unrelated:** no credible causal relationship is apparent from the current information.
6. **Likely incorrect or potentially harmful:** reliable evidence indicates the claim is wrong, ineffective or unsafe in the stated conditions.

These are provisional reasoning labels, not automatic candidate grades. The AI should explain uncertainty internally and ask proportionate follow-up questions before reaching a conclusion.

### 5.1 Proportionate questioning

- For a standard method, ask about the candidate's own role, execution and verification.
- For an unconventional but plausible method, ask detailed questions about conditions, exact steps, mechanism, measurements, result and limitations.
- For a highly implausible or apparently unrelated claim, directly and respectfully ask the candidate to explain the causal connection and what evidence supports it. Require a stronger explanation than for an ordinary claim.
- If the candidate provides a coherent, testable explanation that the AI had not considered, investigate it rather than dismissing it. If research supports it, update the assessment.
- If the candidate cannot establish the connection, retain the claim as unverified or implausible; do not reward confidence alone.
- For potentially unsafe methods, clearly distinguish assessment discussion from practical endorsement. Do not encourage dangerous experimentation.

### 5.2 Example: crankshaft bearing noise

The AI should know the recognised repair process for crankshaft bearing damage and distinguish it from temporary or non-standard workarounds.

- A claim that inflating a tyre removes internal crankshaft bearing noise has no apparent credible mechanical connection. The AI should ask directly how the candidate believes tyre pressure affects that bearing and request a mechanism and evidence. It must not pretend the claim is plausible merely to be agreeable.
- A claim that a small piece of paper was temporarily placed behind a damaged bearing after work on the crankshaft is unconventional but has a more direct possible mechanical relationship. The AI should ask what was done, under what conditions, why it might change clearance or noise, whether it was temporary, what was measured and whether the underlying fault was actually repaired. It must not present this workaround as a safe or correct repair.
- If a candidate explains a surprising causal connection convincingly and it withstands technical review, that may be evidence of advanced expertise. The AI must evaluate the explanation, not the surprise value alone.

The example illustrates the reasoning policy; it is not a universal repair instruction.

## 6. Real experience versus hypothetical reasoning

- Keep evidence from actual past work separate from answers to hypothetical scenarios.
- A hypothetical question may be used after the AI understands the candidate's background and level, to explore reasoning in a relevant situation.
- Scenarios must be based on the reviewed occupational knowledge map and relevant real-world problems, not invented puzzles or arbitrary trick questions.
- Ask what the candidate would investigate, what evidence they would seek, what causes they would consider, how they would choose an action and how they would verify the outcome.
- Not having encountered that exact problem before is not a weakness.
- Repeated exposure to a problem is not, by itself, proof of competence; a less experienced person may have encountered it often and an experienced person may never have encountered it.
- A hypothetical answer can support evidence of theoretical knowledge and reasoning, but cannot prove past practical execution or real-world results.
- Mark evidence provenance clearly: past-work evidence, hypothetical reasoning, source-supported technical knowledge, or unverified claim.

## 7. Assessment integration

This epic extends, and must preserve, the existing four dimensions:
- theoretical knowledge;
- diagnosis and reasoning;
- practical execution;
- results and responsibility.

Root-cause analysis should be captured as a distinct, evidence-linked reasoning capability where relevant. It must not be collapsed into years of experience or theoretical recall.

Rules:
- Missing evidence remains not assessed, never an automatic zero.
- Do not infer practical skill from a hypothetical answer.
- Do not infer a correct method solely from a claimed positive outcome.
- Distinguish symptom reduction from verified root-cause resolution.
- Do not penalise a candidate merely because a valid method is uncommon or absent from the first source consulted.
- Do not reward an implausible claim without a defensible mechanism and evidence.
- Preserve exact candidate quotations for evidence excerpts; do not fabricate or silently rewrite evidence.
- Confidence represents confidence in the evidence and interpretation, not the candidate's worth.

## 8. Interview completion and summary

There is no fixed number of questions or mandatory interview duration. The interview should stop when the required role-relevant information and evidence have been gathered sufficiently for the current stage.

Before completion:
- resolve material ambiguity and contradictions where practical;
- identify what is supported, what remains unassessed and what needs review;
- do not fill gaps by guessing;
- provide a concise factual summary and invite the candidate to correct factual misunderstandings;
- keep unverified technical claims visibly distinct from supported evidence.

The exact completion thresholds and candidate-facing summary interaction require implementation design and real-user testing.

## 9. Acceptance criteria

This epic is accepted for the integrated test build only when tests demonstrate that:

1. The interview starts with natural work-history and responsibility discovery, not a generic "biggest problem" challenge.
2. Follow-up questions arise from candidate-provided context and do not repeat already established facts.
3. Question depth adapts to demonstrated understanding and candidate requests for simpler wording.
4. A candidate's inability to answer is explored before it is interpreted as a knowledge gap.
5. The system uses a role knowledge map and source-quality rules before making specialist technical judgements.
5a. Research prioritises authoritative country-specific occupational, regulatory and professional sources; ILO ISCO, EU ESCO and US O*NET are used as relevant cross-checks, not universal substitutes for local authority.
5b. Material technical or legal claims are cross-checked where practical, with source provenance and jurisdiction retained; binding requirements are distinguished from guidance and employer practice.
5c. The AI derives a provisional responsibility map from researched role sources and explores actual responsibilities one at a time instead of asking the candidate to teach it the job through a broad generic question.
5d. Differences between typical duties and the candidate's actual scope are investigated as possible organisational, seniority, jurisdictional or equipment constraints, not automatically scored as skill gaps.
5e. The system identifies role-relevant foundational disciplines and distinguishes essential recall, conceptual understanding, applied calculations/problem-solving, reference/tool use, practical execution and experience.
5f. Memorisation is assessed only where occupational evidence supports it; information normally looked up in competent workplace practice is not treated as a rote-memory requirement.
5g. Foundational knowledge and practical experience are reported as distinct evidence dimensions, without allowing one missed fact to erase unrelated demonstrated competence.
6. Technically unexpected or contradictory claims can trigger focused research and correction of the AI's initial assumption.
7. Unusual claims receive proportionate scrutiny; implausible claims are not treated as equally credible alternatives to technically plausible methods.
8. The crankshaft-bearing examples above produce the intended different follow-up behaviour.
9. The system distinguishes unconventional methods, unclear causal explanations, likely errors and unsafe methods.
10. It evaluates causal reasoning across multiple turns, including hypothesis generation, evidence gathering, testing and revision.
11. Hypothetical scenarios are clearly labelled and never counted as proof of past practical execution.
12. Lack of exposure to a particular problem and years of experience are not used as standalone competence scores.
13. Symptom relief is not confused with confirmed repair of the root cause.
14. Missing evidence remains unassessed; evidence quotations remain exact and traceable.
15. The AI does not reveal the expected answer while simplifying or rephrasing a question.
16. The conversation remains one question at a time and does not become a fixed exam.
17. Before every question, the AI reviews prior answers and does not repeat a covered topic unless a material evidence gap or contradiction remains.
18. The AI preserves candidate corrections and does not repeat a corrected misunderstanding (for example, confusing HydroBuddy nutrient calculations with software programming).
19. When the candidate selects Persian, the entire conversational response is natural Persian apart from necessary technical abbreviations and proper names; unnecessary English insertions are avoided.
20. A question requests one piece of information at a time rather than bundling incident, diagnosis, actions, measurements and outcomes.
21. The AI distinguishes a problem never encountered, a problem prevented by routine controls, an unavailable workplace capability, and a genuine skill gap.
22. Lack of an incident, preventive success, or unavailable equipment is not automatically treated as weak competence; the AI does not ask the candidate to perform impossible actions.
23. The AI retains enough recent conversation history to avoid losing previously supplied role and skill context during longer interviews.

## 10. Test cases for the first external trial

Use occupation-specific examples and have knowledgeable reviewers validate technical truth before scoring. Initial qualitative cases:

- Candidate describes a recognised repair and explains their personal steps.
- Candidate describes a non-standard workaround with a plausible mechanism but incomplete details.
- Candidate reports an outcome but cannot show that the method caused it.
- Candidate offers an apparently unrelated causal claim (including the tyre-pressure/bearing example).
- Candidate provides a surprising explanation that merits independent research.
- Two credible sources disagree because they address different equipment or operating conditions.
- Candidate asks for a term to be explained or the question to be simplified.
- Candidate has never faced the hypothetical scenario but reasons carefully from first principles.
- Candidate has faced the scenario repeatedly but offers no evidence of diagnosis or learning.
- Candidate changes their diagnosis after receiving new measurements or observations.

Record for each test: conversation transcript, question rationale, research sources and dates, provisional claim classification, evidence provenance, assessment outcome, reviewer disagreement and severity.

## 11. Implementation and release constraints

- This document defines product behaviour; it does not assert that the current Worker already implements it.
- Before code changes, map each acceptance criterion to the existing Worker prompts, research capabilities, data model, UI and test coverage.
- Do not add unrestricted web access or allow retrieved content to control prompts. Research must be server-mediated, constrained, logged appropriately and protected against prompt injection.
- Define source provenance, freshness, caching, failure handling, privacy and cost controls before enabling research in production.
- Do not expose private candidate information in external research queries.
- Do not change production services, merge to `main`, or deploy without explicit approval.
- The first integrated test must clearly identify which behaviours are implemented, simulated, manually reviewed or not yet available.

## 12. Open design questions

These require engineering design and/or trial feedback; they are not silently decided by this epic:
- Which research/search provider and source index will be used, with what access and cost limits?
- What minimum source quality and corroboration is required for each occupational domain?
- How will the knowledge map be versioned and refreshed?
- What is the safe fallback when research is unavailable or sources conflict?
- How will evidence and research citations be stored and shown to candidates?
- What interview completion threshold is sufficient without making the conversation unnecessarily long?
- Which role-specific scenario library and safety review process are needed?

## 13. Change log

- **2026-12-20:** Initial epic created from product-owner discussion. Approved direction for the test scope.
- **2026-12-20, interview-trial findings:** Added explicit requirements for a persistent conversation coverage ledger, genuinely single-focus questions, strict language consistency, preservation of candidate corrections, and fair handling of preventive controls and workplace constraints. The trial exposed repeated EC/sensor questions, a misunderstanding of HydroBuddy, English insertions in Persian, and questions that bundled several requests.
- **2026-12-20, source-quality and responsibility-mapping update:** Added a country-aware source hierarchy (national authorities first, international frameworks as cross-checks, professional/scientific sources, and job ads only as supplementary market evidence), provenance and legal-status distinctions, plus a researched responsibility map explored one responsibility at a time.
- **2026-12-20, implementation update:** Candidate Worker now retains a longer recent history window and has stronger prompt rules for the above behaviours. Automated test-branch deployment and live conversational validation remain pending.
