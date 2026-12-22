const WEIGHTS = Object.freeze({
  relevance: 20,
  specificity: 20,
  reasoning: 25,
  technical_accuracy: 25,
  consistency: 10
});

const QUESTION_TYPES = new Set([
  "context", "responsibility", "practical_experience",
  "technical_knowledge", "diagnosis_reasoning", "results", "other"
]);

function validDimension(value) {
  return Number.isInteger(value) && value >= 0 && value <= 4 ? value : null;
}

export function normalizeAnswerAssessment(questionType, raw, status = "assessed") {
  if (!QUESTION_TYPES.has(questionType)) {
    throw new TypeError("The orchestrator must return a valid question_type.");
  }
  const type = questionType;
  const dimensions = {
    relevance: validDimension(raw?.relevance),
    specificity: validDimension(raw?.specificity),
    reasoning: validDimension(raw?.reasoning),
    technical_accuracy: validDimension(raw?.technical_accuracy),
    consistency: validDimension(raw?.consistency)
  };

  // Background and responsibility answers are not technical demonstrations.
  // Never let missing technical detail or reasoning lower their answer score.
  if (type === "context" || type === "responsibility") {
    dimensions.reasoning = null;
    dimensions.technical_accuracy = null;
  }

  if (status === "not_assessed") {
    for (const key of Object.keys(dimensions)) dimensions[key] = null;
  }

  const applicableWeight = Object.entries(dimensions).reduce(
    (sum, [key, value]) => sum + (value === null ? 0 : WEIGHTS[key]), 0
  );
  const weightedPoints = Object.entries(dimensions).reduce(
    (sum, [key, value]) => sum + (value === null ? 0 : value * WEIGHTS[key]), 0
  );
  // A clarification is not a completed assessment. Do not expose a misleading
  // provisional percentage based on only the dimensions the model happened to fill.
  const score = status === "assessed" && applicableWeight > 0
    ? Math.round((weightedPoints / (applicableWeight * 4)) * 100)
    : null;

  return {
    question_type: type,
    dimensions,
    applicable_weight: applicableWeight,
    weighted_points: weightedPoints,
    score
  };
}
