import { SAVE_KEY, readProgress, type Progress } from "./core.ts";
import { INVENTORY_KEY } from "./items.ts";
import { JOURNEY_KEY } from "./journey.ts";
import { NATURE_KEY, WORLD_CLOCK_KEY, legacyClockKey } from "./nature-save.ts";
import { PLAYTIME_KEY, ACTIVE_PLAYTIME_KEY } from "./playtime.ts";
import { TOWN_TALKED_KEY } from "./town-data.ts";

const backupKey = SAVE_KEY + "-backup";
const damagedKey = SAVE_KEY + "-damaged";
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function isRecord(raw: string | null): raw is string {
  if (raw === null) return false;
  try {
    const value = JSON.parse(raw);
    return value !== null && typeof value === "object" && !Array.isArray(value);
  } catch { return false; }
}

/** Null means no adventure. Undefined means an unreadable record with no usable backup. */
export function storedProgress(storage: Pick<Storage, "getItem">): string | null | undefined {
  const current = storage.getItem(SAVE_KEY);
  if (current === null || isRecord(current)) return current;
  const backup = storage.getItem(backupKey);
  return isRecord(backup) ? backup : undefined;
}

export function writeProgress(storage: Store, value: string, reset = false) {
  const current = storage.getItem(SAVE_KEY);
  if (reset) {
    storage.removeItem(backupKey);
    storage.removeItem(damagedKey);
  } else if (current !== null && !isRecord(current)) {
    // Keep the original before replacing it, including partial text from versions without a backup.
    try { storage.setItem(damagedKey, current); }
    catch (error) {
      // With a good backup, replacing a large damaged record can itself free the needed space.
      if (!isRecord(storage.getItem(backupKey))) throw error;
    }
  }
  try { storage.setItem(SAVE_KEY, value); }
  catch (error) {
    // The optional duplicate must not consume the space required for the main record.
    if (!(error instanceof DOMException && error.name === "QuotaExceededError") || !isRecord(current)) throw error;
    const previousBackup = storage.getItem(backupKey);
    if (previousBackup === null) throw error;
    storage.removeItem(backupKey);
    try { storage.setItem(SAVE_KEY, value); }
    catch (retryError) {
      try { storage.setItem(backupKey, previousBackup); } catch { /* Keep the intact main record. */ }
      throw retryError;
    }
  }
  try {
    if (storage.getItem(SAVE_KEY) === value) storage.setItem(backupKey, value);
  } catch { /* The main record was saved. */ }
}

/** The generation change is the commit point. A crash after it can resume the remaining erases. */
export function resetStoredProgress(storage: Store, next: Progress) {
  const { generation, muted, sound, bgm, bassSound, volume } = next;
  const marker = JSON.stringify({ generation, resetPending: generation, muted, sound, bgm, bassSound, volume });
  storage.setItem(SAVE_KEY, marker);
  finishStoredReset(storage, marker);
}

export function finishStoredReset(storage: Store, raw: string | null) {
  if (!raw?.includes('"resetPending"')) return;
  let pending;
  try { pending = JSON.parse(raw); } catch { return; }
  if (typeof pending?.generation !== "string" || !pending.generation || pending.resetPending !== pending.generation) return;
  const { generation, muted, sound, bgm, bassSound, volume } = readProgress(raw);
  for (const key of [JOURNEY_KEY, INVENTORY_KEY, NATURE_KEY, TOWN_TALKED_KEY,
    WORLD_CLOCK_KEY, legacyClockKey, PLAYTIME_KEY, ACTIVE_PLAYTIME_KEY]) {
    if (storage.getItem(SAVE_KEY) !== raw) return;
    storage.removeItem(key);
  }
  if (storage.getItem(SAVE_KEY) === raw) {
    writeProgress(storage, JSON.stringify({ ...readProgress(null), generation, muted, sound, bgm, bassSound, volume }), true);
  }
}
