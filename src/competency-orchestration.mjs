import {
  deriveVerifiedEvidenceDimensions,
  progressCompetencyPlan,
  resetCompetencyPlanForRoleCorrection,
  bindCompetencyQuestion
} from "./competency-runtime.mjs";

const ADVANCING_INTENTS = new Set([
  "answer", "skip_question", "change_topic", "change_professional_direction", "say_does_not_know"
]);

export function applyCompetencyTurn({
  state,
  existingState,
  intent,
  answerStatus,
  decision,
  turnIndex,
  reason,
  proposedCompetencyId,
  question,
  questionExpected = true,
  locale = "en"
} = {}) {
  const updatedState = state && typeof state === "object" ? state : {};
  if (intent === "change_professional_direction") {
    resetCompetencyPlanForRoleCorrection(updatedState);
    return {
      state: updatedState,
      reset: true,
      completed: false,
      incomplete: false,
      completionStatus: "reset_for_new_role",
      reply: null,
      selectedCompetency: null
    };
  }

  const plan = updatedState.competency_plan || { schema_version: 1, items: [], current_id: null };
  const existingPlan = existingState?.competency_plan || {};
  const candidateActiveId = existingPlan.current_id || plan.current_id || null;
  const activeItem = (plan.items || []).find(item => item.id === candidateActiveId);
  const activeId = activeItem && ["in_progress", "needs_clarification"].includes(activeItem.status)
    ? candidateActiveId
    : null;
  let progression = null;

  if (Array.isArray(plan.items) && plan.items.length &&
      ADVANCING_INTENTS.has(intent) && activeId &&
      Number.isInteger(turnIndex) && turnIndex > (Number(existingState?.last_processed_turn) || 0)) {
    const activeSkill = (updatedState.skills || []).find(skill => skill.skill_key === activeId);
    progression = progressCompetencyPlan({ ...plan, current_id: activeId }, {
      intent,
      answer_status: answerStatus,
      decision,
      turn_index: turnIndex,
      verified_evidence_dimensions: deriveVerifiedEvidenceDimensions(activeSkill ? [activeSkill] : []),
      parked_reason: reason
    });
  } else if (Array.isArray(plan.items) && plan.items.length && !activeId) {
    progression = progressCompetencyPlan({ ...plan, current_id: null }, {
      intent: "small_talk_or_greeting",
      answer_status: "not_assessed",
      turn_index: Number.isInteger(turnIndex) ? turnIndex : 0
    });
  }

  if (!progression) {
    return {
      state: updatedState,
      reset: false,
      completed: false,
      incomplete: false,
      completionStatus: "unchanged",
      reply: null,
      selectedCompetency: null
    };
  }

  updatedState.competency_plan = progression.plan;
  const pendingQuestion = [...(updatedState.asked_questions || [])].reverse()
    .find(item => item.status === "pending");
  const selectedCompetency = progression.plan.items.find(item => item.id === progression.plan.current_id) || null;

  if (progression.completed || progression.incomplete) {
    if (pendingQuestion) {
      updatedState.asked_questions = updatedState.asked_questions.filter(item => item !== pendingQuestion);
      if (updatedState.conversation_control) updatedState.conversation_control.current_question_id = null;
    }
    return {
      state: updatedState,
      reset: false,
      completed: progression.completed,
      incomplete: progression.incomplete,
      completionStatus: progression.completion_status,
      reply: null,
      selectedCompetency: null
    };
  }

  let reply = null;
  if (questionExpected && pendingQuestion && selectedCompetency) {
    const binding = bindCompetencyQuestion({
      question: question || pendingQuestion.text,
      proposedCompetencyId,
      selectedCompetency,
      locale
    });
    if (!binding.matched) {
      reply = binding.question;
      pendingQuestion.text = binding.question;
      pendingQuestion.focus = selectedCompetency.name;
    }
    pendingQuestion.competency_id = selectedCompetency.id;
  }
  return {
    state: updatedState,
    reset: false,
    completed: false,
    incomplete: false,
    completionStatus: "in_progress",
    reply,
    selectedCompetency
  };
}
