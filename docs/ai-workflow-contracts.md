# AI Workflow Contracts — Technical Design Before Implementation

Status: design proposal for review on the experimental branch
Date: 2026-12-19
Parent: docs/ai-behavior-specification.md
Scope: candidate interview state, employer challenge discovery, role context, simulation, evidence, privacy and matching contracts.
No database migration, runtime code, deployment, or production change is performed by this document.

## 1. Design principles

1. The server is authoritative for conversation state, user identity, assessment writes, consent events, and workflow transitions.
2. Model output is an untrusted proposal. Validate every structured object against a strict schema and business invariants before persistence.
3. Conversation history supplied by a browser is never authoritative. Load it from server-owned persistence.
4. Ask one main question per turn. Persist what is known so the next request does not repeat completed discovery.
5. Keep facts, user claims, observed evidence, model inferences, and unresolved questions distinct.
6. Never turn missing information into a negative assessment.
7. Do not activate matching until privacy, consent, employer brief quality, and candidate evidence gates pass.
8. Add capabilities additively. Preserve the existing legacy workflow until migrations, tests, and an isolated end-to-end rollout pass.

## 2. Workflow state machines

### 2.1 Candidate

States:
- profile_context: establish current situation and target.
- role_context: clarify role family, target role, seniority, and work country when relevant.
- experience_discovery: understand actual work, personal contribution, environment, responsibilities, and outcomes.
- skill_evidence: explore role-relevant skills and the four evidence dimensions.
- simulation_ready: sufficient context exists to select an approved simulation.
- simulation_active: conduct staged scenario and record scenario evidence separately.
- assessment_review: explain supported evidence, uncertainty, and unassessed areas.
- completed: candidate can review privacy/discovery preferences and decide whether to become discoverable.
- paused: candidate can resume without losing the authoritative transcript/state.

Transitions must be server-validated. The model may suggest a transition but cannot set it directly. The server checks required fields and evidence thresholds. Candidate can pause at any state. A greeting, short reply, or app reopen does not reset the state.

Required transition gates:
- profile_context to role_context: current situation and a target/current work direction are known well enough to ask the next clarifying question.
- role_context to experience_discovery: role family and seniority are sufficiently clear; work country is resolved if it changes task standards or constraints.
- experience_discovery to skill_evidence: actual tasks and candidate's personal role have been explored.
- skill_evidence to simulation_ready: enough role context exists and the simulation would add meaningful evidence; simulations are not mandatory for every role.
- simulation_ready to simulation_active: a reviewed, versioned scenario is available and appropriate.
- simulation_active to assessment_review: scenario rubric is complete or candidate exits.
- assessment_review to completed: assessment limitations are disclosed and candidate has been offered privacy choices.

### 2.2 Employer

States:
- need_context: identify why hiring is being considered.
- challenge_discovery: recurring problems, frequency, impact, previous attempts.
- role_outcomes: role purpose, ordinary responsibilities, and measurable/observable outcomes.
- capability_requirements: essential and learnable skills, level, and evidence expected.
- authority_resources: decisions owned, autonomy, manager, team, tools, equipment, budget, support, constraints.
- work_conditions: location/country, schedule, compensation, contract, language, relocation/sponsorship where relevant.
- brief_review: summarise confirmed facts and unresolved questions.
- ready: required fields are complete and employer confirms the brief.
- archived: employer closes the need.

The model cannot mark a brief ready by assertion. The server checks the readiness predicate and employer confirmation. Unknown fields remain unknown. The system must not invent salary, authority, tools, or working conditions.

## 3. Shared conversation-turn contract

Every turn request contains:
- authenticated session identity from the verified access token;
- sessionId;
- a client-generated idempotency key;
- exactly one new user message;
- optional user-selected assistance metadata, if supported by the current UI.

It must not accept client-supplied authoritative history, user ID, assessment levels, state, role blueprint, employer readiness, consent status, or model version.

Server turn processing:
1. Authenticate and verify session ownership.
2. Load persisted session, state, transcript, and applicable workflow version.
3. Check idempotency and concurrency.
4. Append the new user message as untrusted content.
5. Build model context from server-owned state and policy.
6. Ask the model for a constrained response object.
7. Validate schema, one-question rule, state transition proposal, extracted facts, and output safety.
8. Persist assistant reply, validated state/fact updates, model/prompt/blueprint versions, and turn completion atomically where possible.
9. Return the assistant text and non-sensitive UI state.

Retrying the same idempotency key must return the original completed turn, not append a duplicate. A second pending turn for one session must be rejected or safely queued. Model failure must leave a recoverable pending/failed state without losing the user's message.

### 3.1 Model response envelope

Proposed internal JSON shape (not yet a live API contract):

~~~json
{
  "assistant_message": "One natural conversational response and at most one main question.",
  "workflow": {
    "current_state": "experience_discovery",
    "proposed_next_state": "skill_evidence",
    "transition_reason": "Actual tasks and personal contribution are sufficiently clear."
  },
  "fact_updates": [
    {
      "key": "candidate.personal_contribution",
      "value": "Personally adjusted irrigation timing",
      "status": "user_claim",
      "source_message_ids": ["uuid"],
      "confidence": 0.82
    }
  ],
  "evidence_updates": [],
  "open_questions": ["Clarify whether the candidate designed or only operated the system."],
  "next_question_intent": "Distinguish design ownership from routine operation."
}
~~~

Validation:
- assistant_message required, bounded length, plain text.
- one main question maximum; avoid compound multi-part questions.
- current_state must equal the server's persisted state.
- proposed_next_state must be a permitted transition; server evaluates its gate.
- every source message ID must belong to this session and point to a user message.
- confidence is model confidence in extraction, not proof of truth.
- reject unknown keys, invalid enums, oversized arrays, malformed IDs, and unsupported source references.
- if validation fails, use a safe clarification response and record a validation error; do not persist unvalidated state changes.

## 4. Canonical fact and evidence model

### 4.1 Fact record

Each extracted fact should carry:
- key: stable namespaced key;
- value: typed JSON value;
- status: user_claim, document_observed, system_verified, model_inference, or unknown;
- source_message_ids: exact user/assistant message IDs, with user claims sourced from user messages;
- confidence: 0..1 extraction confidence;
- created_at, updated_at, schema_version.

A model inference must never be displayed as a verified fact. Unknown is not false.

### 4.2 Evidence record

Each evidence item should carry:
- skill_key;
- dimension: theory, reasoning, practical, or responsibility;
- source_type: past_work, scenario, or document;
- source_message_ids;
- quote: exact candidate excerpt where the source is conversation;
- context_summary: short neutral explanation, not a substitute for the quote;
- evidence_strength: limited, moderate, or strong;
- review_status: model_proposed, validated, needs_review, or rejected;
- blueprint_version and assessment_prompt_version.

Rules:
- Scenario evidence can support reasoning and simulated judgment; it does not prove historical practical execution or responsibility.
- Document evidence requires a separate document review/verification workflow and cannot be fabricated from a filename.
- A quote must match a user message. The server validates message ownership and exact excerpt matching.
- The model cannot mark its own evidence system_verified.
- Store all four dimensions independently. A score in one dimension cannot populate another.

## 5. Role and market blueprint contract

A role blueprint is a curated, versioned data object. It is not generated as an unreviewed truth by the model.

Required fields:
- blueprint_id, version, status (draft, reviewed, retired);
- role_family, role_name, seniority_level;
- work_country and optionally region, or explicit global_baseline;
- tasks, outcomes, skills, tools;
- common_challenges;
- independence_expectations and decision boundaries;
- safety_and_legal_context references where relevant;
- simulation_ids;
- sources with publisher/title/URL/accessed date/review date;
- reviewer and approval metadata.

Selection:
1. Resolve role family, target role, seniority, and work country.
2. Prefer an approved country-specific blueprint.
3. If unavailable, use an approved global baseline and clearly mark local uncertainty.
4. Never invent country-specific law, licensing, salary norms, or shortage claims.
5. Ask a single clarifying question if the missing role/country detail would materially change the assessment.

Market demand/supply research is a separate, sourced research process. It must not be inferred from a single candidate interview.

## 6. Simulation contract

A reviewed simulation package includes:
- scenario_id, version, role/seniority/country scope;
- learning-free work objective and realistic constraints;
- role played by the AI;
- facts disclosed initially;
- question-triggered information map (what facts are revealed in response to which candidate inquiry);
- staged event sequence and permitted branching;
- critical safety facts that must never be hidden;
- acceptable solution families and trade-offs;
- rubric for information gathering, diagnosis, prioritisation, safety, decisions, adaptation, and verification;
- scoring anchors and reviewer approval.

Simulation engine states:
not_started to active to awaiting_candidate_question or awaiting_candidate_decision to completed or abandoned.

Candidate may ask for information at any point. AI reveals only the scenario's configured facts, not arbitrary invented facts. The model may phrase facts naturally but cannot change their underlying values. Multiple valid approaches must be accepted. Scenario output is labelled scenario evidence.

## 7. Expert-error detection contract

A separate reviewed registry item includes:
- test_id, version, role/seniority/country scope;
- incorrect_claim and the context in which it is presented;
- verified_correction, explanation, and authoritative sources;
- expected valid challenge patterns and acceptable alternative explanations;
- severity and safety classification;
- one-time-use key per candidate assessment;
- reviewer and approval date.

The model must not improvise a false claim. A candidate challenge triggers an evaluation against the reviewed correction. A valid challenge is positive evidence. If the candidate does not challenge, do not automatically infer incompetence; the result is only evidence from this specific opportunity. Never repeat the same test in one assessment.

## 8. Employer challenge and hiring brief schema

Proposed structured hiring brief:

~~~json
{
  "problem": {
    "description": null,
    "frequency": null,
    "impact": null,
    "previous_attempts": [],
    "evidence_or_examples": []
  },
  "role": {
    "purpose": null,
    "responsibilities": [],
    "success_outcomes": [],
    "essential_capabilities": [],
    "learnable_capabilities": [],
    "seniority": null
  },
  "authority_and_resources": {
    "decisions_owned": [],
    "autonomy_level": null,
    "manager_relationship": null,
    "team": [],
    "tools_and_equipment": [],
    "budget_and_support": null,
    "constraints": []
  },
  "environment": {
    "work_country": null,
    "location": null,
    "schedule": null,
    "work_conditions": [],
    "language_requirements": []
  },
  "terms": {
    "compensation": null,
    "contract_type": null,
    "relocation": null,
    "sponsorship": null
  },
  "open_questions": [],
  "schema_version": 1
}
~~~

Null means not yet known. Empty arrays mean no items have been supplied, not necessarily that none exist. Do not silently fill missing values. Sensitive commercial details should be minimised.

Readiness predicate (server-side):
- problem or opportunity is sufficiently described;
- role purpose and ordinary responsibilities are clear;
- success outcomes are stated;
- essential capabilities are distinguishable from preferences;
- seniority/authority and available resources are sufficiently clear for the role;
- work location and material conditions are known or explicitly marked negotiable;
- employer has reviewed and confirmed the summary.
A brief can be saved as draft even if incomplete. Matching must not use a draft as a live vacancy.

## 9. Two-sided match contract

Matching is disabled until both sides meet readiness and privacy gates.

Candidate side:
- completed or sufficiently evidenced assessment;
- current, consented discoverability preference;
- target role/market preferences;
- evidence freshness and uncertainty labels;
- work rights/relocation details only where voluntarily provided and lawfully handled.

Employer side:
- employer-owned, confirmed ready brief;
- employer account/permissions verified;
- real challenge and outcome data;
- essential capabilities and conditions.

Match result (internal proposal):
- match_id, candidate reference, employer need reference;
- fit_dimensions: challenge capability, ordinary duties, seniority, autonomy/authority, environment, terms/location;
- evidence references and missing evidence;
- hard constraints and unresolved checks;
- fit_category: strong_evidence_of_fit, plausible_with_gaps, insufficient_evidence_review;
- concise explanation and model/rubric versions;
- created timestamp and expiry/re-evaluation trigger.

No single aggregate score should hide a critical mismatch. Safety/legal hard constraints cannot be overridden by a high general score. Do not show candidate identity/contact until explicit consent for that employer and invitation purpose.

## 10. Consent and invitation events

Required auditable events:
- discoverability_preference_set;
- employer_invitation_created;
- candidate_invitation_viewed;
- candidate_invitation_accepted or candidate_invitation_declined;
- identity_disclosure_consented;
- identity_disclosed;
- consent_withdrawn.

Each event records actor, subject, purpose, scope, timestamp, policy version, and related employer/need/invitation. Consent is specific, informed, and revocable for future sharing. A preference flag alone is not proof of a completed disclosure consent. Employers receive only the minimum candidate summary needed before consent.

## 11. Feedback and quality event contract

A report includes:
- report ID and exact session/message reference;
- reporter role and user ID internally (not exposed to other users);
- category (incorrect_fact, unfair_assessment, unsafe_advice, privacy_concern, technical_failure, other);
- user explanation and optional explicitly submitted attachment reference;
- role/country/seniority, model ID, prompt version, blueprint/scenario version;
- status (received, triage, under_review, resolved, rejected);
- reviewer decision, resolution, regression test reference.

Reports never modify prompts or scoring automatically. Reviewed findings can create a regression test and a versioned prompt change through normal review.

## 12. Proposed persistence boundaries (not migration SQL)

Existing tables observed in the branch include candidate_profiles, candidate_skills, candidate_skill_assessments, interview_sessions, and employer_needs.

Before adding tables or columns, perform a fresh read-only schema inventory. Likely logical entities (physical design to be decided after inventory):
- session workflow state and schema version;
- structured fact ledger;
- evidence provenance references;
- role blueprint registry and versioned sources;
- simulation registry, session state, and result;
- expert-error registry and one-time-use records;
- employer structured challenge/brief schema version;
- consent and invitation events;
- match proposals and audit trail;
- feedback reports and review events.

Avoid storing duplicate transcript copies if existing session persistence can be safely extended. Prefer append-only audit events for consent and workflow transitions. Enforce user/session ownership in database constraints where feasible and in server code regardless. Do not grant browser clients write access to authoritative assessments, matching, consent events, or review decisions.

## 13. Migration and rollout gates

No implementation or migration until:
1. Read-only preflight results are complete, including orphan assessment rows, owner mismatches, evidence JSON shape, status distributions, and relevant row counts.
2. Exact current schema, indexes, policies, grants, triggers, and RPC names have been inspected on the target test project.
3. Candidate/employer schema changes are additive, versioned, and include rollback/backup strategy.
4. Unit/contract tests cover valid and invalid state transitions, forged model output, prompt injection, idempotency, retries, concurrent turns, ownership, evidence provenance, and null-vs-zero.
5. Integration tests run against an isolated test database and test Worker.
6. Candidate and employer end-to-end journeys pass in web and Android.
7. Privacy/consent tests demonstrate no identity or raw transcript leakage.
8. User explicitly approves any production deployment, merge, or paid service.

Never execute migrations against production as part of this design stage. Never deploy a Worker that expects RPCs not yet present in its target database.

## 14. Immediate implementation order

A. Complete read-only preflight and schema inventory.
B. Freeze the response envelope, workflow states, fact/evidence schemas, and employer brief version.
C. Implement server-side state persistence and validation on the experimental branch.
D. Implement role/country resolution and candidate interview transitions.
E. Implement employer challenge discovery and structured brief validation.
F. Add reviewed blueprint/simulation/expert-error registries and tests.
G. Implement consent/invitation lifecycle and verify access boundaries.
H. Implement matching only after all prerequisites pass.
I. Test complete journeys; only then propose release steps.

The first production-visible change must not be a prompt-only edit. It must include state persistence, schema validation, tests, and rollback.
