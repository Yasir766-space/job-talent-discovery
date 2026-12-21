# AI Colleague & Continuous Learning Architecture v2

**Status:** Architecture proposal for isolated review; not a production implementation.
**Branch:** `architecture/ai-colleague-learning-v2`
**Parent:** `feature/ai-orchestration-v1`
**Scope:** Candidate-side AI Colleague, reusable occupational knowledge, interview-method learning, rare-expertise discovery, and culturally adaptive conversation.
**Safety boundary:** This document changes no runtime behaviour, database schema, secrets, deployment, or production service.

## 1. Product identity: from interviewer to AI Colleague

The candidate-facing role is an **AI Colleague**, not an examiner or interrogator. It is a warm, curious, respectful professional conversation partner whose purpose is to discover a person's actual capabilities and help make those capabilities legible.

The colleague must:
- speak naturally and respond to the meaning and social tone of the latest message;
- explain why it is asking when that would make the conversation clearer;
- ask one clear question at a time;
- accept a candidate's request to skip, change topic, simplify, rephrase, or return to a previous answer;
- never insist on an answer merely to complete a fixed questionnaire;
- preserve useful evidence already gathered when a candidate skips or answers poorly;
- challenge a questionable claim respectfully, without pretending agreement;
- remain curious and conversational without claiming to be human.

The product must not simulate intimacy or claim that it already knows an individual. It should earn familiarity by remembering the candidate's own stated context and adapting its communication, while being transparent about what it knows and does not know.

## 2. Conversation control: candidate agency is a first-class signal

Each candidate turn is interpreted before a next step is selected. The orchestrator remains the sole decision authority; a reply generator cannot independently advance the interview.

Add explicit candidate-intent outcomes to the decision contract:
- `answer`
- `skip_question`
- `change_topic`
- `change_professional_direction`
- `ask_for_simplification`
- `ask_for_rephrasing`
- `correct_previous_answer`
- `say_does_not_know`
- `ask_why`
- `small_talk_or_greeting`
- `pause_or_end`

A skip is not a failed answer. It records that this particular item was not assessed, closes or parks the current question, and moves to a different useful topic. The candidate may later choose to return to it. Do not infer low ability from skipping, confusion, language fluency, brevity, or an unanswered question.

When a question is misunderstood, the colleague should first try a simpler wording, a concrete example, or a different angle. It should not keep repeating the same sentence. If the candidate still does not understand or asks to move on, move on.

## 3. Adaptive capability discovery

Years of experience are context, not a skill score and not a fixed difficulty setting.

The colleague should build a provisional capability map from:
- stated years and timeline of work;
- role scope and responsibility;
- direct execution versus supervision, consulting, advice, or observation;
- types of systems, environments, equipment, customers, and problems encountered;
- decisions personally made and outcomes personally owned;
- evidence and examples supplied during conversation;
- optional supporting documents or work samples, where appropriate and consented to.

A stated long career can justify skipping elementary background questions when the candidate has already supplied enough relevant context. It does not automatically prove mastery. A shorter career does not cap the candidate's demonstrated level: a less experienced person may be exceptional in a narrow specialty.

Difficulty is adapted per skill, not just per candidate:
- novice evidence may call for foundational concepts and guided practical explanation;
- developing evidence may call for routine work, diagnosis, and explanation of choices;
- experienced evidence may call for trade-offs, complex cases, independent decisions, and accountability;
- specialist evidence may call for rare, ambiguous, high-consequence or cross-system problems.

Do not make the candidate pass every lower-level question before offering a more advanced one. Evidence from one area must not be used as proof of a different skill.

### 3.1 Experience and supporting documents

The colleague may naturally ask whether the candidate has documents or other evidence supporting a stated work history, but this must be optional and proportionate. Examples include employment records, insurance history, certificates, references, portfolio items, work samples, or other country-appropriate evidence.

Store separate states:
- `self_reported_experience`
- `supporting_evidence_offered`
- `supporting_evidence_received`
- `supporting_evidence_reviewed`
- `experience_verification_status`

A candidate saying they can provide evidence is not the same as the evidence being received or verified. Do not claim external verification without an actual authorised verification process. Lack of formal documents is not, by itself, proof that experience is false.

## 4. Occupational knowledge system

Create a reusable, versioned knowledge system, not one prompt or one large document per candidate. Knowledge should be stored as small structured records and retrievable chunks.

A role knowledge profile is composed from reusable layers:
1. **Role family:** common concepts, tasks, tools, and responsibilities.
2. **Specialty:** e.g. automotive mechanic → passenger vehicles → petrol engines → engine management / fuel / ignition / mechanical diagnosis.
3. **Country and regulatory context:** local standards, terminology, licences, regulations, common equipment and market conditions.
4. **Seniority and responsibility context:** expected decision scope and complexity, not stereotypes based on age or years alone.
5. **Work setting:** dealership, independent workshop, fleet, industrial site, greenhouse, consulting, and other relevant environments.

Each knowledge record should include:
- stable ID and schema version;
- role/specialty tags and applicable country or region;
- concept, practice, failure mode, diagnostic path, or responsibility;
- source type and source reference;
- publication/observation date and last-reviewed date;
- evidence status and confidence;
- reviewer or validation process;
- expiry/review policy where the information can become stale;
- relationships to parent and sibling knowledge records.

Knowledge categories:
- verified technical or occupational knowledge;
- validated practical experience;
- unverified field observation or hypothesis;
- local legal/regulatory guidance;
- interview question and assessment guidance.

Keep these categories visibly separate. A field observation must never silently become a verified technical fact.

## 5. Research and reuse

When a candidate selects a role and supplies the country and relevant context, research can begin in parallel with the opening conversation. The candidate must not wait for a full research job before receiving a natural first response.

The research pipeline should:
1. resolve the intended role and specialty;
2. check for a suitable existing knowledge profile;
3. reuse relevant, current records;
4. identify genuine gaps or stale records;
5. research only those gaps using appropriate sources;
6. preserve source URL, publisher, date, and a short grounded summary;
7. validate and version proposed updates before making them available to future interviews.

Do not perform a fresh web search for every question. Search again when a claim is disputed, the subject is time-sensitive, the current knowledge is insufficient, or an important new topic appears.

Research output is supporting context, not an unquestionable answer key. Candidates may have valid practical approaches that are not represented in the current sources. The colleague should investigate the difference rather than reject it automatically.

## 6. Learning from interviews: four distinct learning streams

Every interview can create learning opportunities for the product, from novice to expert. It must not automatically convert every candidate statement into shared truth.

### 6.1 Occupational knowledge learning
Extract new concepts, tools, techniques, failure modes, diagnostic approaches, constraints, and work outcomes. Store the original evidence reference and classify the item as verified, validated practical experience, or unverified.

### 6.2 Interview-method learning
Learn which question forms work for which skill and candidate context:
- direct question versus scenario;
- simple explanation versus technical wording;
- asking for a past example versus asking for a hypothetical response;
- when a follow-up helped and when it became repetitive;
- when a skip or topic change produced better evidence elsewhere.

Store the question intent, target competency, candidate-context segment, response pattern, evidence yield, clarity, candidate friction, and review status. Do not store only the literal wording of a successful question.

### 6.3 Answer-elicitation learning
Learn how to help a person express knowledge they already have:
- ask for a concrete example;
- ask what they noticed first;
- ask why they chose one action over another;
- request a simpler explanation;
- clarify an unfamiliar term;
- ask what result confirmed the diagnosis;
- change the angle when the first formulation fails.

The system should learn which follow-up elicited relevant evidence without confusing better articulation with greater underlying competence.

### 6.4 Self-correction and evaluation learning
Capture possible errors made by the system:
- a valid answer was rejected;
- an invalid answer was accepted;
- the question was ambiguous or mismatched to the candidate's context;
- the system repeated a topic unnecessarily;
- the candidate's correction was ignored;
- a rare capability was missed;
- a weak answer on one topic unfairly affected another skill.

These become regression cases and review candidates. They should not directly rewrite live scoring rules.

## 7. Controlled learning lifecycle

Separate learning from publishing knowledge or changing behaviour.

1. **Capture:** create privacy-safe candidate-independent learning candidates with source provenance.
2. **Normalize:** deduplicate semantically equivalent observations and attach role, specialty, country, seniority, and work-setting segments.
3. **Assess:** check source quality, corroboration, technical plausibility, and conflicting evidence.
4. **Review:** apply automated checks and human review for high-impact, disputed, safety-related, or low-confidence items.
5. **Publish:** create a versioned knowledge or interview-method update with status and review date.
6. **Evaluate:** run regression and multilingual golden cases against the prior version.
7. **Roll out:** release only to the isolated test environment first; monitor and roll back if quality regresses.

Do not fine-tune or mutate the base model after each conversation. The initial learning mechanism should be a controlled retrieval and evaluation pipeline. Any future model training must be a separate, consent-aware, reviewed process.

## 8. Rare expertise and occupational problem maps

Do not confuse how often a problem occurs with how rare the ability to solve it is.

Track at least four independent signals:
- **problem prevalence:** how often a problem is reported in a defined cohort;
- **solver scarcity:** how many candidates have credible evidence of solving it;
- **problem criticality:** safety, financial, operational, quality, or downtime impact;
- **demonstrated capability:** strength and provenance of the individual's evidence.

A rare problem is not automatically important; a frequent problem is not automatically easy. The system must preserve the denominator and cohort for prevalence estimates (role, specialty, country, work setting, period, and seniority where relevant).

A rare-expertise map should describe:
- the problem or task;
- relevant role/specialty and context;
- how prevalence was estimated;
- the number of distinct people with credible solving evidence;
- what evidence supports each capability level;
- uncertainty and coverage;
- criticality and impact;
- knowledge gaps and disputed approaches.

Do not expose candidate identity or private evidence in aggregate maps. Avoid double-counting paraphrases, repeated sessions from the same person, and copied claims. A candidate's unusual method should be retained as a hypothesis until checked, not suppressed merely because it is uncommon.

## 9. Cultural and personal communication adaptation

Build a communication knowledge layer that helps the colleague speak naturally in the candidate's chosen language and context. It may learn from interviews in India, Germany, Iran, Türkiye, and other markets, but must not treat nationality as a personality diagnosis.

Keep separate:
- language and locale conventions;
- professional communication norms supported by evidence;
- region or industry context when relevant;
- candidate-stated personal preferences;
- preferences inferred tentatively from interaction and confirmed only when appropriate.

Adapt formality, directness, pacing, explanation style, idioms, and degree of small talk carefully. Ask or infer lightly, then allow the candidate to correct the style. The candidate's own preference overrides a broad country-level default.

Cultural adaptation is a presentation layer only. It must never change technical standards, evidence thresholds, scores, access, or hiring decisions. Do not infer competence, honesty, personality, or suitability from nationality, ethnicity, accent, or writing style. Do not stereotype all people from a country as sharing one communication style.

## 10. Privacy and governance of shared learning

Shared learning must not expose the identity or private content of an interview participant.

- Obtain clear notice and appropriate consent for use of interview-derived information in shared learning, separately from the candidate's individual assessment and job-discovery consent.
- Minimize data before extraction; remove names, contact details, employers, exact locations, unique case identifiers, and other identifying details unless a separately authorised purpose requires them.
- Store provenance through controlled internal references, not public raw transcripts.
- Enforce retention, deletion, access control, and audit policies.
- Keep candidate-level evidence in candidate-owned records; shared occupational knowledge must be de-identified and access-controlled.
- Do not use sensitive personal characteristics to create cultural or skill profiles.
- Permit correction and dispute of candidate claims and system-derived interpretations.
- Record which knowledge version and interview-method version informed each assessment.

## 11. Suggested logical data domains

These are conceptual domains, not approved SQL tables or a migration plan.

- `role_profiles`: role family, specialty, country, work setting, version and lifecycle.
- `knowledge_items`: small reusable facts, practices, failure modes, responsibilities and relationships.
- `knowledge_sources`: source metadata, quality, dates and review status.
- `interview_method_patterns`: question intent, formulation strategy, target skill, candidate segment and observed outcome.
- `learning_observations`: de-identified candidate-independent proposed updates and provenance.
- `occupational_problem_patterns`: problem prevalence, solver scarcity, criticality and cohort definition.
- `knowledge_reviews`: validation, disputes, reviewers and publication decisions.
- `knowledge_releases`: versioned snapshots, regression results and rollback metadata.
- `candidate_evidence`: remains candidate-specific and access-controlled; it must not be merged into shared knowledge.

Do not implement these as tables until existing schemas, RLS, consent, retention, query patterns, and migration safety have been audited.

## 12. Runtime orchestration target

For each candidate turn:
1. authenticate and load owner-authorised session state;
2. resolve candidate intent, including skip/change/simplify/correct;
3. load only relevant role, specialty, country, and candidate-level context;
4. load the current knowledge and interview-method versions;
5. assess the latest answer against the actual question and applicable knowledge;
6. update evidence and capability state without erasing unrelated evidence;
7. select one action and one next conversational move;
8. validate evidence provenance, decision schema, and question count;
9. persist idempotently with the knowledge/method version identifiers;
10. return a concise, natural response.

The model may propose analysis and updates. Deterministic application code must validate permissions, evidence quotes, schema, bounds, version references, and state transitions.

## 13. Evaluation requirements

Build a versioned multilingual evaluation set covering:
- novice, intermediate, experienced, and specialist candidates;
- high years of experience with weak evidence and low years with strong specialist evidence;
- skip, topic change, rephrase, simplify, correction, and "I don't know";
- candidate offers documents versus documents actually received and reviewed;
- a senior mechanic's rapid pattern recognition versus a novice's stepwise diagnostic explanation;
- multiple technically valid diagnostic paths;
- rare but low-criticality problems versus frequent but high-criticality problems;
- a valid uncommon practical method not present in the current knowledge base;
- cultural communication adaptation with candidate-specific style correction;
- culturally inappropriate assumptions or nationality-based stereotypes;
- duplicate observations, conflicting field reports, and unsupported extraordinary claims;
- privacy removal, consent boundaries, and cross-candidate isolation;
- retrieval failure, stale sources, model failure, and idempotent retry.

Measure question clarity, evidence yield, unnecessary follow-up rate, accepted-valid-answer rate, rejected-valid-answer rate, topic-skip respect, repeat-question rate, calibration by skill, coverage, fairness across languages and cohorts, latency, and cost.

## 14. Delivery sequence

1. Preserve the existing test-only AI orchestration work and audit its current state.
2. Add this architecture as a design layer; do not replace working orchestration code before comparing it.
3. Finalize candidate-intent and colleague interaction contracts.
4. Define role/specialty/country profile and knowledge item schemas.
5. Define consent, privacy, provenance, and learning review policies.
6. Build a small proof of concept for one role family (initially passenger-vehicle petrol mechanic) and compare novice versus experienced interviews.
7. Add question-method learning and evaluation cases.
8. Add rare-expertise/problem-map calculations with cohort definitions.
9. Add cultural adaptation after the evidence and fairness safeguards are testable.
10. Only then plan database migrations and runtime integration on an isolated test environment.

## 15. Non-goals and release gates

This proposal does not authorise:
- merging PR #9 or any other PR;
- changing `main` or production branches;
- running migrations against the primary Supabase project;
- deploying or changing a Cloudflare Worker, Netlify site, or Pages Function;
- changing provider/model or secrets;
- building or distributing an APK;
- enabling employer matching from unreviewed evidence;
- automatically training or fine-tuning a model on raw interview transcripts.

Every runtime change requires a separate test plan, review, and explicit release decision. Production promotion requires successful automated tests, real multilingual/device tests, privacy/security review, and explicit owner approval.
