import test from "node:test";
import assert from "node:assert/strict";
import {detectCandidateTurnIntent,transitionPendingQuestion,validateCandidateTurnDecision} from "../src/candidate-turn.mjs";
import {normalizeKnowledgeItem,isKnowledgeUsable,composeRoleKnowledge,validateKnowledgeProposal} from "../src/role-knowledge.mjs";
import {createLearningObservation,deduplicateLearningObservations,approveLearningObservation} from "../src/learning-governance.mjs";
import {assessRareExpertise} from "../src/rare-expertise.mjs";
import {resolveCommunicationStyle} from "../src/communication-style.mjs";
import {buildCapabilityProfile} from "../src/capability-profile.mjs";

test("detects explicit skip in Persian, Azerbaijani Turkish and English",()=>{
 for(const phrase of ["سوال بعدی را بپرس","növbəti sualı ver","Ask the next question"]) assert.equal(detectCandidateTurnIntent(phrase).intent,"skip_question");
});
test("recognizes greetings without swallowing a short technical answer",()=>{
 assert.equal(detectCandidateTurnIntent("سلام").intent,"small_talk_or_greeting");
 assert.equal(detectCandidateTurnIntent("Thanks, I replaced the sensor after testing.").intent,"answer");
});
test("distinguishes not knowing from asking for a simpler question",()=>{
 assert.equal(detectCandidateTurnIntent("نمی‌دونم").intent,"say_does_not_know");
 assert.equal(detectCandidateTurnIntent("ساده‌تر توضیح بده").intent,"ask_for_simplification");
});
test("substantive explanation is not misclassified by an uncertainty phrase",()=>{
 assert.equal(detectCandidateTurnIntent("I don't know the exact term because the issue happened only after the engine warmed up and I then checked the pressure with a gauge.").intent,"answer");
});
test("short work-scope explanation is not treated as a generic knowledge failure",()=>{
 assert.equal(detectCandidateTurnIntent("I don't know because I only work on petrol engines.").intent,"answer");
});
test("mixed uncertainty and a substantive capability statement remain answer content",()=>{
 assert.equal(detectCandidateTurnIntent("I don't know that exact term, but I can isolate the fault by comparing sensor readings under load.").intent,"answer");
});
test("an explicit skip takes priority over uncertainty wording",()=>{
 assert.equal(detectCandidateTurnIntent("I don't know, but ask the next question.").intent,"skip_question");
});
test("skip closes the pending question without creating a negative score",()=>{
 const state={asked_questions:[{text:"What test did you run?",status:"pending"}]};
 const next=transitionPendingQuestion(state,{intent:"skip_question",previousQuestion:"What test did you run?",turnIndex:3});
 assert.equal(next.asked_questions[0].status,"skipped");
});
test("simplification keeps the current question pending",()=>{
 const state={asked_questions:[{text:"Explain the diagnostic strategy.",status:"pending"}]};
 const next=transitionPendingQuestion(state,{intent:"ask_for_simplification",previousQuestion:"Explain the diagnostic strategy.",turnIndex:3});
 assert.equal(next.asked_questions[0].status,"pending");
});
test("greeting does not duplicate or close the pending question",()=>{
 const state={asked_questions:[{text:"What work did you personally do?",status:"pending"}]};
 const next=transitionPendingQuestion(state,{intent:"small_talk_or_greeting",previousQuestion:"What work did you personally do?",nextQuestion:"",turnIndex:3});
 assert.equal(next.asked_questions.length,1);
 assert.equal(next.asked_questions[0].status,"pending");
});
test("validator rejects scores on a skip",()=>{
 assert.throws(()=>validateCandidateTurnDecision({intent:"skip_question",intent_confidence:.99,assessment:{status:"assessed",score:80},next_action:{type:"change_focus"} }),/cannot carry a technical score/);
});
test("validator rejects evidence not found in the candidate message",()=>{
 assert.throws(()=>validateCandidateTurnDecision({intent:"answer",intent_confidence:.9,assessment:{status:"assessed",score:70,evidence_quote:"made-up"},next_action:{}},{latestCandidateMessage:"real answer"}),/exact substring/);
});
test("knowledge is only retrievable after approval and before expiry",()=>{
 const item=normalizeKnowledgeItem({title:"Fuel pressure diagnosis",summary:"Check pressure under specified operating conditions.",role_family:"automotive mechanic",knowledge_type:"verified_knowledge",review_status:"approved",source_type:"manufacturer",source_url:"https://example.com/manual",source_publisher:"Manufacturer",reviewed_at:"2026-01-01T00:00:00Z",confidence:.95});
 assert.equal(isKnowledgeUsable(item,Date.parse("2026-02-01T00:00:00Z")),true);
 assert.equal(isKnowledgeUsable({...item,expires_at:"2026-01-15T00:00:00Z"},Date.parse("2026-02-01T00:00:00Z")),false);
});
test("role knowledge retrieval is scoped and relevance ranked",()=>{
 const items=[{title:"Engine",summary:"Petrol engine diagnosis",role_family:"automotive mechanic",specialty:"petrol engine",country:"Germany",review_status:"approved",knowledge_type:"verified_knowledge",source_type:"manufacturer",source_url:"https://example.com",source_publisher:"OEM",reviewed_at:"2026-01-01",confidence:.9},{title:"Crop climate",summary:"Greenhouse VPD",role_family:"greenhouse grower",review_status:"approved",knowledge_type:"validated_practical_experience",source_type:"field_experience",reviewed_at:"2026-01-01",confidence:.9}];
 const result=composeRoleKnowledge(items,{role_family:"automotive mechanic",specialty:"petrol engine",country:"Germany"});
 assert.equal(result.items.length,1);
 assert.equal(result.items[0].title,"Engine");
});
test("verified knowledge proposal requires source provenance",()=>{
 assert.equal(validateKnowledgeProposal({title:"Fact",summary:"Claim",role_family:"Mechanic",knowledge_type:"verified_knowledge",review_status:"draft"}).valid,false);
});
test("shared learning is opt-in and de-identifies contact information",()=>{
 const denied=createLearningObservation({observation:"Email test@example.com",evidence_quote:"Call +1 202 555 0188",role_family:"Mechanic"});
 assert.equal(denied.accepted,false);
 const accepted=createLearningObservation({observation:"Observed intermittent sensor fault",evidence_quote:"I found it after testing.",role_family:"Mechanic"},{sharedLearningConsent:true});
 assert.equal(accepted.accepted,true);
 assert.ok(!accepted.observation.observation.includes("test@example.com"));
});
test("learning observations are deduplicated and require explicit validation before publication",()=>{
 const item=createLearningObservation({observation:"Rare intermittent fault diagnosis",evidence_quote:"I isolated the fault.",role_family:"Mechanic"},{sharedLearningConsent:true}).observation;
 assert.equal(item.published,false);
 assert.equal(deduplicateLearningObservations([item,item])[0].corroboration_count,2);
 const pending=approveLearningObservation(item,{approved:true});
 assert.equal(pending.published,false);
 assert.equal(pending.review_status,"pending_review");
 const validated=approveLearningObservation(item,{approved:true,reviewer:"reviewer-1",reviewed_at:"2026-12-22T00:00:00Z",validation_status:"validated_practical_experience"});
 assert.equal(validated.published,true);
 assert.equal(validated.validation_status,"validated_practical_experience");
 const unverified=approveLearningObservation(item,{approved:true,reviewer:"reviewer-1",reviewed_at:"2026-12-22T00:00:00Z",validation_status:"unverified_observation"});
 assert.equal(unverified.published,false);
});
test("rare expertise separates prevalence, solver scarcity and criticality",()=>{
 const result=assessRareExpertise([{problem_key:"intermittent_ecu",person_key:"p1",credible_solver:true,evidence_strength:"strong"}],{denominator:100,criticality:5,role_family:"Mechanic",period:"2026"});
 assert.equal(result.problems[0].problem_prevalence,.01);
 assert.equal(result.distinct_credible_solvers,1);
 assert.equal(result.problems[0].solver_scarcity,.99);
 assert.equal(result.problems[0].criticality,1);
});
test("rare expertise requires a defined denominator",()=>{
 assert.throws(()=>assessRareExpertise([],{denominator:0}),/denominator/);
});
test("candidate communication preference overrides locale default and never changes assessment",()=>{
 const style=resolveCommunicationStyle({locale:"de-DE",preferredStyle:"casual"});
 assert.equal(style.style,"casual");
 assert.equal(style.assessment_impact,"none");
});
test("capability profile keeps unassessed skill dimensions separate",()=>{
 const result=buildCapabilityProfile({skills:[{skill_key:"engine_diagnosis",skill_name:"Engine diagnosis",dimensions:{reasoning:{level:3,evidence:[{source_type:"past_work"}]},practical:{level:null,evidence:[]}}}]});
 assert.equal(result[0].dimensions.reasoning.coverage,"evidenced");
 assert.equal(result[0].dimensions.practical.coverage,"unassessed");
});
