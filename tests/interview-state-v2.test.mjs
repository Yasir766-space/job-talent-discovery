import test from "node:test";
import assert from "node:assert/strict";
import {createEmptyInterviewState,mergeInterviewState,normalizeInterviewState} from "../src/interview-state.mjs";

test("records candidate intent and a skipped question without erasing skill evidence",()=>{
 const initial=createEmptyInterviewState();
 initial.skills=[{skill_key:"engine_diagnostics",skill_name:"Engine diagnostics",involvement:"direct_execution",dimensions:{theory:{level:null,evidence:[]},reasoning:{level:3,evidence:[{quote:"I traced the intermittent fault.",source_type:"past_work",turn_index:1}]},practical:{level:2,evidence:[{quote:"I replaced the sensor.",source_type:"past_work",turn_index:1}]},responsibility:{level:null,evidence:[]}},confidence:.7,assessment_status:"early_evidence"}];
 initial.asked_questions=[{question_id:"q_1",text:"Which test confirmed the fault?",focus:"diagnosis",turn_index:1,status:"pending",answered_turn_index:null}];
 const next=mergeInterviewState(initial,{},{
  history:[{role:"user",content:"I traced the intermittent fault."},{role:"assistant",content:"Which test confirmed the fault?"},{role:"user",content:"سوال بعدی را بپرس"}],
  answerStatus:"skipped",turnIndex:2,previousQuestion:"Which test confirmed the fault?",
  assistantReply:"What other diagnostic work do you handle?",intent:"skip_question",intentConfidence:.98,intentReason:"explicit_skip_request"
 });
 assert.equal(next.asked_questions[0].status,"skipped");
 assert.equal(next.skills[0].dimensions.reasoning.level,3);
 assert.equal(next.conversation_control.turn_intents.at(-1).intent,"skip_question");
 assert.equal(next.conversation_control.question_events.at(-1).status,"skipped");
});

test("normalizes older v1 sessions and keeps the new control state",()=>{
 const legacy=normalizeInterviewState({schema_version:1,asked_questions:[{text:"Old question",status:"not_assessed"}]});
 assert.equal(legacy.schema_version,1);
 assert.equal(legacy.asked_questions[0].status,"not_assessed");
 assert.deepEqual(legacy.conversation_control,{turn_intents:[],question_events:[]});
 const v2=normalizeInterviewState({...legacy,conversation_control:{turn_intents:[{intent:"pause",confidence:.9,turn_index:4}],question_events:[{question_id:"q_1",status:"parked",turn_index:4}]}});
 assert.equal(v2.conversation_control.turn_intents[0].intent,"pause");
 assert.equal(v2.conversation_control.question_events[0].status,"parked");
});

test("simplification and social messages do not close the pending technical question",()=>{
 for(const intent of ["ask_for_simplification","ask_for_rephrasing","ask_why","small_talk_or_greeting","pause","end"]){
  const state=createEmptyInterviewState();
  const question="Which measurement confirmed the diagnosis?";
  state.asked_questions=[{question_id:"q_1",text:question,focus:"diagnosis",turn_index:1,status:"pending",answered_turn_index:null}];
  const next=mergeInterviewState(state,{},{
   history:[{role:"user",content:"I inspected the engine."},{role:"assistant",content:question},{role:"user",content:"Please explain that simply."}],
   answerStatus:"not_assessed",turnIndex:2,previousQuestion:question,assistantReply:"",intent,intentConfidence:.9
  });
  assert.equal(next.asked_questions[0].status,"pending",intent);
 }
});

test("persists work-country context across interview state normalization",()=>{
 const state=normalizeInterviewState({...createEmptyInterviewState(),work_country:"Germany"});
 assert.equal(state.work_country,"Germany");
});
