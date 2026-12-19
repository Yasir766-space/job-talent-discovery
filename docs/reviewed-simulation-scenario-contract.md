# Reviewed Simulation Scenario Contract

Status: framework only; no scenarios are currently approved or enabled.
This contract applies to the isolated architecture branch. It does not deploy services or activate simulations.

## Purpose

A simulation tests how a candidate investigates, requests information, prioritises, makes decisions, checks outcomes, and observes safety boundaries in a realistic role- and country-specific situation. It is not a trivia quiz or a hidden test with one memorised answer.

## Required scenario record

- Identity and version: `scenario_id`, immutable `version`.
- Lifecycle: `status: approved` and `enabled: true` are both required.
- Context: `role_family`, `seniority`, `work_country`, `language`, and a clear `objective`.
- Candidate-visible start: non-empty `candidate_context`.
- Progressive information: at least two `reveal_stages`; each has a stable `stage_id` and non-empty `information`.
- Valid solution space: at least two `acceptable_approaches`. The rubric assesses reasoning and safety, not one preferred sequence when multiple approaches are valid.
- Safety: explicit `safety_constraints` and escalation boundaries.
- Assessment: at least three rubric dimensions; each has criteria and five explicit level descriptors (0–4). A missing or untested dimension is not a zero.
- Review: reviewer identifier, review timestamp, and future expiry timestamp. Expired reviews block execution until re-review.

## Controlled expert-error tests

A planted error is prohibited unless a separate `controlled_error_test` record is present and reviewed. It must document the exact planted error, expected detection, safe correct response, reviewer identity, and review timestamp. A candidate who correctly challenges the system must receive credit. Never generate a hidden error ad hoc at runtime.

## Evidence and scoring

- Label all simulation evidence as `scenario`; never treat it as proof of past practical execution or historical responsibility.
- Record scenario ID/version and rubric version with each result.
- Score a dimension only when the scenario elicited sufficient evidence; otherwise leave it unassessed.
- Accept any approach that meets documented criteria and safety constraints.
- Record uncertainty and the evidence supporting each judgement.
- Candidate requests for missing information are part of the assessment, not a reason to penalise them.

## Release gate

The current Worker validator enforces required fields, approval status, review expiry, multiple valid approaches, rubric completeness, and the separate expert-error review. This is a validation foundation only. Runtime scenario selection, secure scenario storage, delivery, result persistence, and human scenario authoring/review remain unimplemented. Until those components exist and curated scenarios pass review, simulations remain disabled.
