export const courageDiscoveries = [
  "courage-hollyhock", "courage-birds", "courage-theater", "courage-sluice", "courage-apple-run",
] as const;
export type CourageDiscoveryId = typeof courageDiscoveries[number];
export type CourageDiscoveryState = Partial<Record<CourageDiscoveryId, number>>;

export const courageStampNames: Readonly<Record<CourageDiscoveryId, string>> = {
  "courage-hollyhock": "蜀葵花结",
  "courage-birds": "枝头双雀",
  "courage-theater": "幕上花开",
  "courage-sluice": "鸢尾饮水",
  "courage-apple-run": "木苹果到站",
};

const finalStep: Record<CourageDiscoveryId, number> = {
  "courage-hollyhock": 2, "courage-birds": 2, "courage-theater": 1,
  "courage-sluice": 3, "courage-apple-run": 2,
};

export function isCourageDiscovery(id: string): id is CourageDiscoveryId {
  return (courageDiscoveries as readonly string[]).includes(id);
}

export function discoveryFinished(state: CourageDiscoveryState, id: CourageDiscoveryId) {
  return state[id] === finalStep[id];
}

export function finishedDiscoveries(state: CourageDiscoveryState) {
  return courageDiscoveries.filter(id => discoveryFinished(state, id));
}

export function readCourageDiscoveries(raw: unknown): CourageDiscoveryState {
  const state: CourageDiscoveryState = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return state;
  for (const id of courageDiscoveries) {
    const stage = (raw as Record<string, unknown>)[id];
    if (typeof stage === "number" && Number.isInteger(stage) && stage > 0 && stage <= finalStep[id]) state[id] = stage;
  }
  return state;
}

export function advanceCourageDiscovery(state: CourageDiscoveryState, id: CourageDiscoveryId, stage: number) {
  if (stage <= (state[id] ?? 0) || stage > finalStep[id] || !Number.isInteger(stage)) return false;
  state[id] = stage;
  return true;
}

export function mergeCourageDiscoveries(into: CourageDiscoveryState, from: CourageDiscoveryState) {
  for (const id of courageDiscoveries) advanceCourageDiscovery(into, id, from[id] ?? 0);
}
