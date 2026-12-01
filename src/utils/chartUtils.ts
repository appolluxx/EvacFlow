export const SCENARIO_LABELS: Record<string, string> = {
  BASELINE: 'Baseline',
  ZONING: 'Zoning',
  STAGGERED: 'Staggered',
};

export function formatScenarioLabel(scenario: string): string {
  return SCENARIO_LABELS[scenario] ?? scenario;
}

export function computeReadableTimeTicks(maxTime: number): number[] {
  if (maxTime <= 0) return [0];
  const rawStep = maxTime / 5;
  const niceSteps = [5, 10, 15, 20, 30, 45, 60, 90, 120, 150, 200, 300];
  const step = niceSteps.find((s) => s >= rawStep) ?? Math.ceil(rawStep / 100) * 100;
  const ticks: number[] = [];
  for (let t = 0; t <= maxTime; t += step) {
    ticks.push(t);
  }
  const roundedMax = Math.round(maxTime);
  if (ticks[ticks.length - 1] < roundedMax && roundedMax - ticks[ticks.length - 1] >= step * 0.45) {
    ticks.push(roundedMax);
  }
  return ticks;
}
