// Bounded output budgets for the central JSON orchestrator.
// One retry gets a measured increase; output is never unbounded.
export function getAiJsonTokenBudget(attempt = 0) {
  return attempt <= 0 ? 4096 : 6144;
}
