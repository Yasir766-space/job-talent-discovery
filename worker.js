import { createEmptyInterviewState, mergeInterviewState, normalizeInterviewState } from "./src/interview-state.mjs";
import { createAiMonitor } from "./src/ai-monitor.mjs";
import { normalizeAnswerAssessment } from "./src/answer-scoring.mjs";

// AI orchestration v1.1: central decisions, question-aware fair scoring, and evidence-backed memory.

function getAiProviderConfig(env) {
  const provider = String(env.AI_PROVIDER || "groq").trim().toLowerCase();